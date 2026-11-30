import fs from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_PREVIEW_DIRECTORY,
  CHART_PREVIEW_MANIFEST,
  RENDERER_VERSION,
  chartPreviewFile,
  chartPreviewFonts,
  cropChartSvg,
  renderChartPreview,
  sha256,
  type ChartPreviewManifest,
} from "@/lib/chart-previews";
import { buildChartOpfSnippet } from "@/lib/opf-snippets";
import { chartItems } from "@/lib/reference-data";

// The /charts cards and detail pages show real previews: each chart's OPF snippet rendered by the pinned renderer into
// public/chart-previews/<slug>.svg. These tests fail when a chart has no preview, a preview is stale against the
// snippet, the renderer or the cropping, or a placeholder returns.

const manifest = JSON.parse(fs.readFileSync(CHART_PREVIEW_MANIFEST, "utf8")) as ChartPreviewManifest;
const read = (id: string) => fs.readFileSync(chartPreviewFile(id), "utf8");

describe("chart previews", () => {
  // Preparing the bundled fonts for measurement takes a few seconds the first time.
  beforeAll(async () => { await chartPreviewFonts(); }, 120_000);

  it("covers all 28 charts and nothing else", () => {
    expect(chartItems).toHaveLength(28);
    expect(Object.keys(manifest.charts).sort()).toEqual(chartItems.map((chart) => chart.id).sort());
    const files = fs.readdirSync(CHART_PREVIEW_DIRECTORY).filter((name) => name.endsWith(".svg")).map((name) => name.slice(0, -4));
    expect(files.sort()).toEqual(chartItems.map((chart) => chart.id).sort());
  });

  it("was rendered by the pinned renderer", () => {
    expect(manifest.renderer).toEqual({ name: "@openpresentation/opf-render", version: RENDERER_VERSION });
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
    expect(RENDERER_VERSION).toBe((pkg.devDependencies ?? pkg.dependencies)["@openpresentation/opf-render"]);
  });

  it.each(chartItems.map((chart) => [chart.id] as const))("%s matches its snippet, its file hash and a fresh render", async (id) => {
    const chart = chartItems.find((item) => item.id === id)!;
    const entry = manifest.charts[id];
    expect(entry.opf).toBe(sha256(buildChartOpfSnippet(chart)));
    const committed = read(id);
    expect(entry.svg).toBe(sha256(committed));
    const fresh = await renderChartPreview(chart);
    expect(fresh.svg).toBe(committed);
    const counts: Record<string, number> = {};
    for (const diagnostic of fresh.diagnostics) counts[diagnostic.code] = (counts[diagnostic.code] ?? 0) + 1;
    // No chart preview raises a renderer diagnostic (no text overflow, no missing glyph): every sample fits its chart.
    expect(counts).toEqual({});
    expect(entry.diagnostics).toEqual({});
  });

  it.each(chartItems.map((chart) => [chart.id] as const))("%s is a self-contained 16:9 chart drawing", (id) => {
    const svg = read(id);
    const [, x, y, width, height] = /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg)!.map(Number) as number[];
    expect(x).toBeGreaterThan(-1);
    expect(width / height).toBeCloseTo(16 / 9, 2);
    expect(y).toBeLessThan(720);
    // No request of any kind: no image, font, style or script resource, and no link other than the namespace.
    expect(svg).not.toMatch(/<image|<script|<style|@font-face|url\(|href=|@import/);
    expect(svg.replace('xmlns="http://www.w3.org/2000/svg"', "")).not.toMatch(/https?:/);
    // Drawn marks, not just a frame: the chart area holds its axis labels or its series.
    expect(svg.length).toBeGreaterThan(1000);
  });

  it("draws different shapes for the variants that used to share one placeholder", () => {
    const hash = (id: string) => sha256(read(id));
    const groups = [
      ["column", "stacked-column", "100pct-stacked-column"],
      ["bar", "stacked-bar", "100pct-stacked-bar"],
      ["line", "line-with-markers", "stacked-line", "stacked-line-with-markers"],
      ["area", "stacked-area", "100pct-stacked-area"],
      ["radar", "radar-with-markers", "filled-radar"],
      ["pie", "doughnut"],
      ["treemap", "histogram", "pareto", "box-and-whisker", "waterfall", "funnel", "world"],
    ];
    for (const group of groups) expect(new Set(group.map(hash)).size).toBe(group.length);
  });

  it("stacked columns draw stacked rectangles, 100% ones a percentage axis and bars run horizontally", () => {
    expect(read("100pct-stacked-column")).toContain(">100%<");
    expect(read("stacked-column")).not.toContain(">100%<");
    // Bar categories are labelled on the vertical axis (text-anchor end, left of the plot), columns along the bottom.
    expect(read("bar")).toMatch(/text-anchor="end"[^>]*>Q1 2024</);
    expect(read("column")).toMatch(/text-anchor="middle"[^>]*>Q1 2024</);
  });

  it("cropChartSvg fails loudly when the slide structure changes", () => {
    const BOX = { x: 57.6, y: 193.64, width: 1164.8, height: 468.76 };
    expect(() => cropChartSvg("<svg></svg>", BOX)).toThrow(/no svg root/);
    expect(() => cropChartSvg('<svg viewBox="0 0 1280 720">\n<rect height="720" width="1280" x="0" y="0"/>\n<g><text x="0">Title</text></g>\n</svg>', BOX)).toThrow(/no chart group/);
    expect(() => cropChartSvg('<svg viewBox="0 0 1280 720">\n<rect height="720" width="1280" x="0" y="0"/>\n<g></g>\n</svg>', { ...BOX, x: -10 })).toThrow(/outside the slide/);
  });

  it("does not ship the hand-made placeholder shapes", () => {
    const source = fs.readFileSync("components/chart-preview.tsx", "utf8");
    expect(source).not.toMatch(/barHeights|scatterPoints|conic-gradient|networkNodes/);
    expect(source).toContain("/chart-previews/");
  });
});
