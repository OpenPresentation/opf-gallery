import { galleryBrand as site } from "./gallery-site.mjs";
// PowerPoint's 187 preset shapes as OPF draws them (shapes SH-01, SH-06): the shape browser at /shapes. Everything here is read
// from the installed @openpresentation/opf: the gallery groups and search words (`shape-catalog`), each preset's evaluated
// geometry and adjust values (`shape-geometry`) and its default frame proportions (`presetAspect`). Nothing is authored here.
import { presetAspect } from "@openpresentation/opf/composition";
import { SHAPE_CATALOG, SHAPE_CATEGORIES, shapeThumbnailSvg } from "@openpresentation/opf/shape-catalog";
import { PRESET_SHAPES, presetAdjustments, presetGeometry } from "@openpresentation/opf/shape-geometry";
import { galleryOpfDocument } from "@/lib/opf-snippets";
import { shapeLabel } from "@/lib/browser-reference-data";
export { shapeLabel } from "@/lib/browser-reference-data";

export interface ShapeAdjustInfo {
  name: string;
  default: number;
  min?: number | null;
  max?: number | null;
  unit: string;
}

export interface ShapeItem {
  /** The DrawingML preset name: the value of a shape block's `shape`. */
  name: string;
  category: string;
  categoryTitle: string;
  keywords: readonly string[];
  /** Width over height of the frame a shape block takes by default. */
  aspect: number;
  width: number;
  height: number;
  adjust: ShapeAdjustInfo[];
  /** A standalone SVG of the preset at its default frame, in the current text color. */
  svg: string;
}

const LONG_SIDE = 120;
const categoryTitles = new Map<string, string>(SHAPE_CATEGORIES.map((category) => [category.id, category.title]));

function frame(aspect: number) {
  return aspect >= 1 ? { width: LONG_SIDE, height: Math.round(LONG_SIDE / aspect) } : { width: Math.round(LONG_SIDE * aspect), height: LONG_SIDE };
}

export const shapeItems: ShapeItem[] = SHAPE_CATALOG.map((entry) => {
  const aspect = presetAspect(entry.name);
  const { width, height } = frame(aspect);
  const adjust = Object.entries(presetAdjustments(entry.name, width, height) as Record<string, { default: number; min?: number | null; max?: number | null; unit: string }>)
    .map(([name, value]) => ({ name, default: value.default, min: value.min, max: value.max, unit: value.unit }));
  return {
    name: entry.name,
    category: entry.category,
    categoryTitle: categoryTitles.get(entry.category) ?? entry.category,
    keywords: entry.keywords,
    aspect,
    width,
    height,
    adjust,
    svg: shapeThumbnailSvg(presetGeometry(entry.name, width, height), width, height),
  };
});

export const shapeCategories = SHAPE_CATEGORIES.map((category) => ({
  id: category.id,
  title: category.title,
  shapes: shapeItems.filter((shape) => shape.category === category.id),
}));

export const presetCount = PRESET_SHAPES.length;

export function getShape(name: string): ShapeItem | undefined {
  return shapeItems.find((shape) => shape.name === name);
}

/** A shape block as a deck writes it: the preset, with its name as text inside (a line takes no text). */
export function shapeBlock(shape: ShapeItem): Record<string, unknown> {
  const text = shape.category === "lines" ? undefined : shapeLabel(shape.name);
  return { shape: shape.name, ...(text ? { text } : {}) };
}

/** A portable one-slide deck with the shape block, through the gallery's usual snippet path (core `embed`). */
export function shapeOpfDocument(shape: ShapeItem): Record<string, unknown> {
  return galleryOpfDocument({
    name: `${site.name} — shapes/${shape.name}`,
    description: `The ${shape.name} preset as an OPF shape block.`,
    slides: [{ title: shapeLabel(shape.name), blocks: [shapeBlock(shape)] }],
  }) as Record<string, unknown>;
}
