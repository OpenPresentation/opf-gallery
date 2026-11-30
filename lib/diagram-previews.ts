// Real diagram previews (build time, committed): each gallery diagram's OPF snippet, the same document its page shows and
// the editor opens (buildDiagramOpfSnippet), rendered with the pinned @openpresentation/opf-render into a static SVG under
// public/diagram-previews/<slug>.svg, cropped to the diagram at 16:9. scripts/build-diagram-previews.mjs writes them and
// their manifest; tests/diagram-previews.test.ts and `pnpm verify:diagram-previews` fail when a diagram has no preview or
// a preview is stale against the snippet, the renderer version or this cropping.
//
// The look is the gallery's default: the snippet names no theme, so the slide takes the default catalog's design, as the
// chart previews do. The deck styles the diagram (node fills tinted from the first accent, series from the chart palette,
// labels in the font scheme's body font); nothing here picks a color.
//
// Fonts: the SVGs are shown as <img>, which loads no external resource, so no font is requested from anywhere (no CDN,
// no font file). Core lays the diagram out with the renderer's bundled Intos faces (the Aptos preview), so line breaks and
// node sizes are the deck's; the labels name the family and the viewer's sans-serif draws them.

import { createHash } from "node:crypto";
import { ensureIcons } from "@openpresentation/opf";
import { createRequire } from "node:module";
import { resolvePresentation, toSvg } from "@openpresentation/opf-render/svg";
import { loadFonts } from "@openpresentation/opf-render/fonts-node";
import { siteCatalogs } from "@/lib/gallery-catalog";
import { buildDiagramOpfSnippet } from "@/lib/opf-snippets";
import type { DiagramItem } from "@/lib/reference-data";

export const DIAGRAM_PREVIEW_CONTRACT = "opf-gallery-diagram-previews/v1";
export const DIAGRAM_PREVIEW_DIRECTORY = "public/diagram-previews";
export const DIAGRAM_PREVIEW_MANIFEST = `${DIAGRAM_PREVIEW_DIRECTORY}/manifest.json`;
/** Clearance around the diagram, in slide units (the slide is 1280 x 720). */
export const DIAGRAM_PREVIEW_PADDING = 32;

export interface DiagramPreviewManifest {
  contract: typeof DIAGRAM_PREVIEW_CONTRACT;
  renderer: { name: "@openpresentation/opf-render"; version: string };
  padding: number;
  /** Per diagram: sha256 of the OPF snippet and of the SVG, the explicit source syntax, shared renderer family drawn, and the renderer diagnostics (code to count). */
  diagrams: Record<string, { opf: string; svg: string; syntax: DiagramItem["syntax"]; type: string; diagnostics: Record<string, number> }>;
}

export interface DiagramBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

const fixed = (value: number) => String(Math.round(value * 1000) / 1000);
const num = (attributes: string, name: string) => {
  const match = new RegExp(`(?:^|\\s)${name}="(-?[\\d.]+)"`).exec(attributes);
  if (!match) throw new Error(`diagram preview: no ${name} on ${attributes.slice(0, 80)}`);
  return Number(match[1]);
};

/**
 * Crops a rendered diagram slide to the diagram's painted box (from the composition) at 16:9: the title text before the
 * diagram is removed (the card and the page already name the diagram), the slide background rectangle grows to the crop
 * window, and only the diagram group stays. Throws when the slide does not have the expected structure, so a renderer
 * change cannot silently break the crop.
 */
export function cropDiagramSvg(svg: string, box: DiagramBox, padding = DIAGRAM_PREVIEW_PADDING): string {
  const root = /^<svg ([^>]*)>\n/.exec(svg);
  if (!root) throw new Error("diagram preview: no svg root");
  const viewBox = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(root[1]);
  if (!viewBox) throw new Error("diagram preview: no viewBox");
  const [slideW, slideH] = [Number(viewBox[1]), Number(viewBox[2])];
  const body = svg.slice(root[0].length);
  const background = /^<rect ([^>]*)\/>\n/.exec(body);
  if (!background || num(background[1], "width") !== slideW || num(background[1], "height") !== slideH) {
    throw new Error("diagram preview: the first element is not the full-slide background rectangle");
  }
  const rest = body.slice(background[0].length);
  const start = rest.indexOf("<g ");
  const group = /^<g [^>]*data-opf-diagram="[^"]+"[^>]*>/.exec(rest.slice(Math.max(0, start)));
  if (start < 0 || !group) throw new Error("diagram preview: no diagram group (data-opf-diagram)");
  const before = rest.slice(0, start);
  if (!/^(?:<g><text [^>]*>[^<]*<\/text><\/g>\n)*$/.test(before)) {
    throw new Error("diagram preview: unexpected content between the background and the diagram");
  }
  // The diagram group is one line, the last element of the slide.
  const [diagram, ...after] = rest.slice(start).split("\n");
  if (!diagram.endsWith("</g>") || after.join("\n").replace(/\n$/, "") !== "</svg>") {
    throw new Error("diagram preview: unexpected content after the diagram");
  }
  if (box.x < 0 || box.y < 0 || box.x + box.width > slideW || box.y + box.height > slideH) {
    throw new Error("diagram preview: the diagram box is outside the slide");
  }
  const width = Math.max(box.width + 2 * padding, ((box.height + 2 * padding) * 16) / 9);
  const height = (width * 9) / 16;
  const x = box.x + box.width / 2 - width / 2;
  const y = box.y + box.height / 2 - height / 2;
  const window = `${fixed(x)} ${fixed(y)} ${fixed(width)} ${fixed(height)}`;
  const head = root[1].replace(/viewBox="[^"]*"/, `viewBox="${window}"`);
  const rect = background[0].replace(/ height="[^"]*"/, ` height="${fixed(height)}"`).replace(/ width="[^"]*"/, ` width="${fixed(width)}"`)
    .replace(/ x="[^"]*"/, ` x="${fixed(x)}"`).replace(/ y="[^"]*"/, ` y="${fixed(y)}"`);
  return `<svg ${head}>\n${rect}${diagram}\n</svg>`;
}

let fonts: Awaited<ReturnType<typeof loadFonts>> | undefined;

/** The renderer's bundled fonts, prepared once: only used to measure text. */
export async function diagramPreviewFonts() {
  if (!fonts) fonts = await loadFonts({ pack: "office" });
  return fonts;
}

export interface RenderedDiagramPreview {
  /** The OPF document text the page shows (buildDiagramOpfSnippet). */
  opf: string;
  /** The cropped preview SVG, newline terminated. */
  svg: string;
  /** The shared renderer family core drew (`data-opf-diagram`), independent of source language. */
  type: string;
  syntax: DiagramItem["syntax"];
  diagnostics: { code: string; message?: string }[];
}

export async function renderDiagramPreview(diagram: DiagramItem): Promise<RenderedDiagramPreview> {
  const opf = buildDiagramOpfSnippet(diagram);
  const document = JSON.parse(opf);
  const diagnostics: RenderedDiagramPreview["diagnostics"] = [];
  // Only the measurement goes in: the handle's faces would be embedded in each SVG as @font-face data, and these SVGs are shown as <img>.
  // The snippet embeds its records; the site still registers its own catalog explicitly, as every host should.
  const options = {
    catalogs: [...siteCatalogs],
    fonts: { textMeasurement: (await diagramPreviewFonts()).textMeasurement },
    onDiagnostic: (diagnostic: { code: string; message?: string }) => diagnostics.push({ code: diagnostic.code, message: diagnostic.message }),
  };
  await ensureIcons(document, { catalogs: options.catalogs });
  const [slide] = toSvg(document, options);
  // The painted box is the composition's: core lays the diagram out for its region and centers it there.
  type ComposedDiagramItem = { diagram?: { box?: DiagramBox; type?: string; issue?: { message?: string } } };
  const items = (resolvePresentation(document, { ...options, onDiagnostic: undefined }).slides[0]?.geometry?.items ?? []) as unknown as ComposedDiagramItem[];
  const composed = items.find((item) => item.diagram);
  if (!composed?.diagram?.box || composed.diagram.issue) {
    throw new Error(`diagram preview ${diagram.id}: core did not draw the diagram${composed?.diagram?.issue ? ` (${composed.diagram.issue.message})` : ""}`);
  }
  const type = /data-opf-diagram="([^"]+)"/.exec(slide)?.[1];
  if (!type) throw new Error(`diagram preview ${diagram.id}: the slide has no drawn diagram`);
  return { opf, svg: `${cropDiagramSvg(slide, composed.diagram.box)}\n`, syntax: diagram.syntax, type, diagnostics };
}

export function diagramPreviewFile(id: string) {
  return `${DIAGRAM_PREVIEW_DIRECTORY}/${id}.svg`;
}

export const RENDERER_VERSION: string = (createRequire(import.meta.url)("@openpresentation/opf-render/package.json") as { version: string }).version;
