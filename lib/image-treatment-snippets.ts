import { galleryBrand as site } from "./gallery-site.mjs";
// Server-side builders for image-treatment snippets. Kept out of
// lib/opf-snippets.ts so the embedded sample image never reaches client chunks
// (client components import opf-snippets for link helpers).
import imageTreatmentSample from "@/data/image-treatment-sample.json";
import { GALLERY_PREVIEW_SLIDE_ID, galleryOpfDocument, type SnippetShape } from "@/lib/opf-snippets";
import { SITE_URL, imageTreatmentItems } from "@/lib/reference-data";

export interface ImageTreatmentSnippetInput {
  slug: string;
  name: string;
  description: string;
  bestFitContentType?: string;
}

export interface ImageTreatmentSnippetOptions {
  /**
   * "inline" (default) embeds the sample images as data URIs so the snippet is
   * self-contained. "url" references the published copies under /samples/,
   * which keeps catalog API payloads small.
   */
  assets?: "inline" | "url";
}

const SAMPLE_URL: Record<"hero" | "cutout", string> = {
  hero: `${SITE_URL}/samples/image-treatment-hero.png`,
  cutout: `${SITE_URL}/samples/image-treatment-cutout.png`,
};

export function buildImageTreatmentOpfObject(
  item: ImageTreatmentSnippetInput,
  options: ImageTreatmentSnippetOptions = {},
): SnippetShape {
  const recipe = IMAGE_TREATMENT_RECIPES[item.slug];
  if (!recipe) throw new Error(`No OPF recipe for image treatment "${item.slug}"`);
  const slide = recipe.slide(item);
  const used = JSON.stringify(slide);
  const assets: Record<string, unknown> = {};
  for (const id of ["hero", "cutout"] as const) {
    if (used.includes(`asset:${id}`)) {
      const { src, alt, mediaType } = imageTreatmentSample[id];
      assets[id] = { src: options.assets === "url" ? SAMPLE_URL[id] : src, alt, mediaType };
    }
  }

  return galleryOpfDocument({
    name: `${site.name} — image-treatments/${item.slug}`,
    description: item.description,
    slides: [{ id: GALLERY_PREVIEW_SLIDE_ID, ...slide }],
    extras: {
      assets,
      keywords: [`gallery:image-treatments/${item.slug}`],
    },
  });
}

/** Catalog API items: each carries its OPF snippet with URL-referenced sample images. */
export function imageTreatmentApiItems() {
  return imageTreatmentItems.map((item) => ({
    ...item,
    opfSnippet: buildImageTreatmentOpfObject(item, { assets: "url" }),
  }));
}

export function buildImageTreatmentOpfSnippet(item: ImageTreatmentSnippetInput): string {
  return JSON.stringify(buildImageTreatmentOpfObject(item), null, 2);
}

interface ImageTreatmentRecipe {
  slide: (item: ImageTreatmentSnippetInput) => Record<string, unknown>;
}

const HERO = "asset:hero";
const CUTOUT = "asset:cutout";
const headed = (item: ImageTreatmentSnippetInput) => ({ title: item.name, subtitle: item.description });

/**
 * Each gallery image treatment as an OPF image background or image block, the same structures as OPF core's
 * docs/fixtures/image-treatments.opf.json: a full-slide photo is the slide's `design.background` (an image with fit,
 * recolor and overlay); every other picture is an image block with `fit`, the frame treatments (`shape`, `adjust`,
 * `stroke`, `aspectRatio`, `opacity`, `recolor`, `overlay`) and, to bleed to an edge, `placement`. The two treatments
 * OPF draws only approximately use the closest frame it expresses.
 */
export const IMAGE_TREATMENT_RECIPES: Record<string, ImageTreatmentRecipe> = {
  "full-bleed": {
    slide: (item) => ({ ...headed(item), design: { background: { image: { src: HERO, overlay: { color: "dark1", opacity: 0.2 } } } } }),
  },
  "text-overlay": {
    slide: (item) => ({ ...headed(item), design: { background: { image: { src: HERO, overlay: { color: "dark1", opacity: 0.55 } } } } }),
  },
  "side-by-side": {
    slide: (item) => ({ ...headed(item), blocks: [{ image: { src: HERO, fit: "cover", placement: { edge: "start", size: 0.46 } } }] }),
  },
  "caption-overlay": {
    slide: (item) => ({ ...headed(item), blocks: [{ image: { src: HERO, fit: "cover", overlay: { color: "dark1", opacity: 0.75, edge: "bottom", size: 0.25 } } }] }),
  },
  "masked-shape": {
    slide: (item) => ({ ...headed(item), blocks: [{ image: { src: HERO, fit: "cover", aspectRatio: 1.1547, shape: "hexagon", placement: { edge: "end", inset: 57.6 } } }] }),
  },
  "circular-crop": {
    slide: (item) => ({ ...headed(item), blocks: [{ image: { src: HERO, fit: "cover", shape: "ellipse", placement: { edge: "start", size: 0.4, inset: 57.6 } } }] }),
  },
  "rounded-card": {
    slide: (item) => ({ ...headed(item), blocks: [{ image: { src: HERO, fit: "cover", shape: { name: "roundedRectangle", adjust: { adj: 0.05 } }, stroke: { color: "accent5", width: 1 } } }] }),
  },
  duotone: {
    slide: (item) => ({ ...headed(item), design: { background: { image: { src: HERO, recolor: { dark: "accent1", light: "light1" } } } } }),
  },
  "background-blur": {
    slide: (item) => ({ ...headed(item), design: { surface: "card", background: { image: { src: HERO, overlay: { color: "light1", opacity: 0.4 } } } } }),
  },
  "image-strip": {
    slide: (item) => ({ ...headed(item), blocks: [{ image: { src: HERO, fit: "cover", placement: { edge: "bottom", size: 0.3 } } }] }),
  },
  "collage-grid": {
    slide: (item) => ({
      title: item.name,
      design: { image: { fit: "cover" } },
      composition: { mode: "grid", columns: 2 },
      blocks: [{ image: HERO }, { image: HERO }, { image: HERO }, { image: HERO }],
    }),
  },
  "device-frame": {
    slide: (item) => ({
      ...headed(item),
      blocks: [{ image: { src: HERO, fit: "cover", aspectRatio: 0.5, shape: { name: "roundedRectangle", adjust: { adj: 0.12 } }, stroke: { color: "dark1", width: 12 }, placement: { edge: "end", inset: 57.6 } } }],
    }),
  },
  "cutout-subject": {
    slide: (item) => ({ ...headed(item), blocks: [{ image: { src: CUTOUT, fit: "contain", placement: { edge: "end" } } }] }),
  },
  watermark: {
    slide: (item) => ({ ...headed(item), blocks: [{ image: { src: HERO, fit: "contain", opacity: 0.1, recolor: "grayscale" } }] }),
  },
  "cinematic-crop": {
    slide: (item) => ({ ...headed(item), design: { background: "dark1" }, blocks: [{ image: { src: HERO, fit: "cover", aspectRatio: 2.39 } }] }),
  },
};
