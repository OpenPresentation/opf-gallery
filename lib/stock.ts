// Portable OPF documents of the stock photos and graphics (build time only: imports the catalogs).
import { galleryBrand as site } from "./gallery-site.mjs";
import { MEDIA_BASE_URL } from "@/lib/media";
import { galleryOpfDocument } from "@/lib/opf-snippets";
import type { StockGraphic, StockPhoto } from "@/lib/stock-items";

export function getPhotoSnippet(photo: StockPhoto): string {
  return JSON.stringify(galleryOpfDocument({
    name: `${site.name} — photos/${photo.id}`,
    slideLayout: "image",
    slide: { title: photo.name, blocks: [{ image: { src: `${MEDIA_BASE_URL}${photo.files.jpeg.key}`, alt: photo.description } }] },
  }), null, 2);
}

/** Stands for the drawing in a graphic's snippet; the page puts the drawing in, in the colors the visitor picked. */
export const GRAPHIC_SOURCE = "data:image/svg+xml;base64,GRAPHIC";

export function getGraphicSnippet(graphic: StockGraphic): string {
  const background = graphic.kind === "background";
  return JSON.stringify(galleryOpfDocument({
    name: `${site.name} — ${background ? "backgrounds" : "graphics"}/${graphic.id}`,
    extras: { assets: { [graphic.id]: { src: GRAPHIC_SOURCE, ...(background ? {} : { alt: graphic.description }) } } },
    slideLayout: background ? "text" : "image",
    slide: background
      ? { title: "Your title here", text: "The picture fills the slide behind the text.", design: { background: { type: "image", src: `asset:${graphic.id}`, appearance: graphic.appearance } } }
      : { title: graphic.name, blocks: [{ image: { src: `asset:${graphic.id}`, alt: graphic.description } }] },
  }), null, 2);
}
