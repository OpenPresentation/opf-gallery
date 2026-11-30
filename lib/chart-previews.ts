// Real chart previews (build time, committed): each of the 27 gallery chart snippets, the same OPF the card's Playground
// and Editor open (buildChartOpfSnippet), rendered with the pinned @openpresentation/opf-render into a static SVG under
// public/chart-previews/<slug>.svg, cropped to the chart area at the card's 16:9. scripts/build-chart-previews.mjs
// writes them and their manifest; tests/chart-previews.test.ts and `pnpm verify:chart-previews` fail when a chart has no
// preview or a preview is stale against the snippet, the renderer version or this cropping.
//
// Fonts: the SVGs are shown as <img>, which loads no external resource, so no font is requested from anywhere (no CDN,
// no font file). Text is measured with the renderer's bundled Intos faces (the Aptos preview) and each label carries its
// measured width (textLength), so the browser's fallback sans-serif fills exactly the space the Intos text would.

import { createHash } from "node:crypto";
import { ensureIcons } from "@openpresentation/opf";
import { resolvePresentation, toSvg } from "@openpresentation/opf-render/svg";
import { createRequire } from "node:module";
import { loadFonts } from "@openpresentation/opf-render/fonts-node";
import { siteCatalogs } from "@/lib/gallery-catalog";
import { buildChartOpfSnippet } from "@/lib/opf-snippets";
import type { ChartItem } from "@/lib/reference-data";

export const CHART_PREVIEW_CONTRACT = "opf-gallery-chart-previews/v1";
export const CHART_PREVIEW_DIRECTORY = "public/chart-previews";
export const CHART_PREVIEW_MANIFEST = `${CHART_PREVIEW_DIRECTORY}/manifest.json`;
/** Clearance around the chart area, in slide units (the slide is 1280 x 720). */
export const CHART_PREVIEW_PADDING = 24;

export interface ChartPreviewManifest {
  contract: typeof CHART_PREVIEW_CONTRACT;
  renderer: { name: "@openpresentation/opf-render"; version: string };
  padding: number;
  /** Per chart: sha256 of the OPF snippet and of the SVG, and the renderer diagnostics (code to count) the snippet raises. */
  charts: Record<string, { opf: string; svg: string; diagnostics: Record<string, number> }>;
}

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

const num = (attributes: string, name: string) => {
  const match = new RegExp(`(?:^|\\s)${name}="(-?[\\d.]+)"`).exec(attributes);
  if (!match) throw new Error(`chart preview: no ${name} on ${attributes.slice(0, 80)}`);
  return Number(match[1]);
};
const fixed = (value: number) => String(Math.round(value * 1000) / 1000);

/** A box in slide units. */
export interface ChartBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Crops a rendered chart slide to its chart area (the composition's box for the chart) at 16:9: the title and subtitle
 * text before the chart are removed (the card and the page already name the chart), and the slide background rectangle
 * grows to the crop window. Throws when the slide does not have the expected structure, so a renderer change cannot
 * silently break the crop.
 */
export function cropChartSvg(svg: string, box: ChartBox, padding = CHART_PREVIEW_PADDING): string {
  const root = /^<svg ([^>]*)>\n/.exec(svg);
  if (!root) throw new Error("chart preview: no svg root");
  const viewBox = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(root[1]);
  if (!viewBox) throw new Error("chart preview: no viewBox");
  const [slideW, slideH] = [Number(viewBox[1]), Number(viewBox[2])];
  const body = svg.slice(root[0].length);
  const background = /^<rect ([^>]*)\/>\n/.exec(body);
  if (!background || num(background[1], "width") !== slideW || num(background[1], "height") !== slideH) {
    throw new Error("chart preview: the first element is not the full-slide background rectangle");
  }
  const rest = body.slice(background[0].length);
  // The slide's title and subtitle are single text groups; the chart is the group after them.
  const before = /^(?:<g><text [^>]*>[^<]*<\/text><\/g>\n)*/.exec(rest)![0];
  if (!/^<g>/.test(rest.slice(before.length))) throw new Error("chart preview: no chart group after the slide title");
  if (box.x < 0 || box.y < 0 || box.x + box.width > slideW || box.y + box.height > slideH) {
    throw new Error("chart preview: the chart box is outside the slide");
  }
  const [fx, fy, fw, fh] = [box.x, box.y, box.width, box.height];
  const width = fw + 2 * padding;
  const height = (width * 9) / 16;
  if (height < fh + 2 * padding) throw new Error("chart preview: the chart area is wider than 16:9 allows");
  const x = fx - padding;
  const y = fy + fh / 2 - height / 2;
  const window = `${fixed(x)} ${fixed(y)} ${fixed(width)} ${fixed(height)}`;
  const head = root[1].replace(/viewBox="[^"]*"/, `viewBox="${window}"`);
  const rect = background[0].replace(/ height="[^"]*"/, ` height="${fixed(height)}"`).replace(/ width="[^"]*"/, ` width="${fixed(width)}"`)
    .replace(/ x="[^"]*"/, ` x="${fixed(x)}"`).replace(/ y="[^"]*"/, ` y="${fixed(y)}"`);
  return `<svg ${head}>\n${rect}${rest.slice(before.length)}`;
}

let fonts: Awaited<ReturnType<typeof loadFonts>> | undefined;

/** The renderer's bundled fonts, prepared once: only used to measure text. */
export async function chartPreviewFonts() {
  if (!fonts) fonts = await loadFonts({ pack: "office" });
  return fonts;
}

export interface RenderedChartPreview {
  /** The OPF document text the card opens (buildChartOpfSnippet). */
  opf: string;
  /** The cropped preview SVG, newline terminated. */
  svg: string;
  diagnostics: { code: string; message?: string }[];
}

export async function renderChartPreview(chart: ChartItem): Promise<RenderedChartPreview> {
  const opf = buildChartOpfSnippet(chart);
  const diagnostics: RenderedChartPreview["diagnostics"] = [];
  // Only the measurement goes in: the handle's faces would be embedded in each SVG as @font-face data, and these SVGs are shown as <img>.
  // The snippet embeds its records; the site still registers its own catalog explicitly, as every host should.
  const document = JSON.parse(opf);
  const options = {
    catalogs: [...siteCatalogs],
    fonts: { textMeasurement: (await chartPreviewFonts()).textMeasurement },
  };
  await ensureIcons(document, { catalogs: options.catalogs });
  const [slide] = toSvg(document, {
    ...options,
    onDiagnostic: (diagnostic) => diagnostics.push({ code: diagnostic.code, message: diagnostic.message }),
  });
  // The chart area is the composition's box for the chart (the renderer no longer draws a frame rectangle around it).
  const items = (resolvePresentation(document, options).slides[0]?.geometry?.items ?? []) as unknown as { type?: string; box?: ChartBox }[];
  const box = items.find((item) => item.type === "chart")?.box;
  if (!box) throw new Error(`chart preview ${chart.id}: the composition has no chart`);
  return { opf, svg: `${cropChartSvg(slide, box)}\n`, diagnostics };
}

export function chartPreviewFile(id: string) {
  return `${CHART_PREVIEW_DIRECTORY}/${id}.svg`;
}

export const RENDERER_VERSION: string = (createRequire(import.meta.url)("@openpresentation/opf-render/package.json") as { version: string }).version;
