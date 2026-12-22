import fs from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  DIAGRAM_PREVIEW_DIRECTORY,
  DIAGRAM_PREVIEW_MANIFEST,
  RENDERER_VERSION,
  cropDiagramSvg,
  diagramPreviewFile,
  diagramPreviewFonts,
  renderDiagramPreview,
  sha256,
  type DiagramPreviewManifest,
} from "@/lib/diagram-previews";
import { getDiagramLayouts } from "@/lib/diagram-layouts";
import { buildDiagramOpfSnippet } from "@/lib/opf-snippets";
import { diagramItems } from "@/lib/reference-data";
import DiagramsPage from "@/src/pages/diagrams/index.astro";
import DiagramDetailPage from "@/src/pages/diagrams/[slug].astro";
import { renderAstro } from "./helpers/astro";


// The /diagrams cards and detail pages show real previews: each diagram's OPF snippet rendered by the pinned renderer into
// public/diagram-previews/<slug>.svg. These tests fail when a diagram has no preview, a preview is stale against the
// snippet, the renderer or the cropping, or a sample stops drawing.

const manifest = JSON.parse(fs.readFileSync(DIAGRAM_PREVIEW_MANIFEST, "utf8")) as DiagramPreviewManifest;
const read = (id: string) => fs.readFileSync(diagramPreviewFile(id), "utf8");

describe("diagram catalog", () => {
  it("lists the package layouts whose regions accept a diagram", () => {
    const layouts = getDiagramLayouts();
    expect(layouts.map((layout) => layout.slug).sort()).toEqual(
      ["chart", "chart-beside", "chart-under-title", "comparison", "hero", "image", "image-beside", "process", "three-column", "timeline", "two-column"],
    );
  });
});

describe("diagram previews", () => {
  // Preparing the bundled fonts for measurement takes a few seconds the first time.
  beforeAll(async () => { await diagramPreviewFonts(); }, 120_000);

  it("covers every diagram and nothing else", () => {
    expect(Object.keys(manifest.diagrams).sort()).toEqual(diagramItems.map((item) => item.id).sort());
    const files = fs.readdirSync(DIAGRAM_PREVIEW_DIRECTORY).filter((name) => name.endsWith(".svg")).map((name) => name.slice(0, -4));
    expect(files.sort()).toEqual(diagramItems.map((item) => item.id).sort());
  });

  it("was rendered by the pinned renderer", () => {
    expect(manifest.renderer).toEqual({ name: "@openpresentation/opf-render", version: RENDERER_VERSION });
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
    expect(RENDERER_VERSION).toBe((pkg.devDependencies ?? pkg.dependencies)["@openpresentation/opf-render"]);
  });

  it.each(diagramItems.map((item) => [item.id] as const))("%s matches its snippet, its file hash and a fresh render", async (id) => {
    const item = diagramItems.find((diagram) => diagram.id === id)!;
    const entry = manifest.diagrams[id];
    expect(entry.opf).toBe(sha256(buildDiagramOpfSnippet(item)));
    const committed = read(id);
    expect(entry.svg).toBe(sha256(committed));
    const fresh = await renderDiagramPreview(item);
    expect(fresh.svg).toBe(committed);
    expect(fresh.type).toBe(entry.type);
    expect(fresh.syntax).toBe(item.syntax);
    expect(entry.syntax).toBe(item.syntax);
    // No sample raises a renderer diagnostic: every diagram parses, draws and fits its region at the readable size.
    expect(fresh.diagnostics).toEqual([]);
    expect(entry.diagnostics).toEqual({});
  });

  it.each(diagramItems.map((item) => [item.id] as const))("%s is a self-contained 16:9 diagram drawing", (id) => {
    const svg = read(id);
    const [, , , width, height] = /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg)!.map(Number) as number[];
    expect(width / height).toBeCloseTo(16 / 9, 2);
    // The drawn diagram, named by its alt, and nothing of the slide's title.
    expect(svg).toMatch(/<g [^>]*data-opf-diagram="[^"]+"[^>]*role="img"/);
    expect(svg).toContain(`aria-label="${diagramItems.find((item) => item.id === id)!.alt.replace(/"/g, "&quot;")}"`);
    // No request of any kind: no image, font, style or script resource, and no link other than the namespace. A paint
    // server inside the drawing (a Sankey gradient) is referenced by fragment, url(#id), which requests nothing.
    expect(svg).not.toMatch(/<image|<script|<style|@font-face|url\((?!#)|href=|@import/);
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) expect(svg, id).toContain(`id="${id}"`);
    expect(svg.replace('xmlns="http://www.w3.org/2000/svg"', "")).not.toMatch(/https?:/);
    expect(svg.length).toBeGreaterThan(1000);
  });

  it("draws a different picture for every representative sample", () => {
    const hashes = diagramItems.map((item) => sha256(read(item.id)));
    expect(new Set(hashes).size).toBe(hashes.length);
    // Several source languages may legitimately use the same renderer family.
    for (const item of diagramItems) expect(manifest.diagrams[item.id].syntax).toBe(item.syntax);
  });

  it("cropDiagramSvg fails loudly when the slide structure changes", () => {
    const box = { x: 100, y: 100, width: 200, height: 100 };
    expect(() => cropDiagramSvg("<svg></svg>", box)).toThrow(/no svg root/);
    expect(() => cropDiagramSvg('<svg viewBox="0 0 1280 720">\n<rect height="720" width="1280" x="0" y="0"/>\n<g><text>hi</text></g>\n</svg>', box)).toThrow(/no diagram group/);
  });
});

describe("diagram pages", () => {
  it("index lists every diagram with its preview image and detail link", async () => {
    const markup = await renderAstro(DiagramsPage);
    for (const item of diagramItems) {
      expect(markup, item.id).toContain(`href="/diagrams/${item.id}"`);
      expect(markup, item.id).toContain(`src="/diagram-previews/${item.id}.svg"`);
    }
    expect(markup).toContain("application/ld+json");
  });

  it.each(diagramItems.map((item) => [item.id] as const))("%s detail page shows the preview, the Markdown fence and the OPF JSON", async (id) => {
    const markup = await renderAstro(DiagramDetailPage, { params: { slug: id } });
    expect(markup).toContain(`src="/diagram-previews/${id}.svg"`);
    expect(markup).toContain("```" + diagramItems.find((item) => item.id === id)!.syntax + " alt=");
    expect(markup).toContain("OPF Config");
    expect(markup).toContain(`/editor?config=${encodeURIComponent(`diagrams:${id}`)}`);
    expect(markup).toContain("&quot;diagram&quot;");
  });
});
