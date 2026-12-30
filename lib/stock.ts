// Portable OPF documents of the stock photos and graphics (build time only: imports the catalogs).
import { galleryBrand as site } from "./gallery-site.mjs";
import { MEDIA_BASE_URL } from "@/lib/media";
import { galleryOpfDocument } from "@/lib/opf-snippets";
import { stockGraphicsScheme, type StockGraphic, type StockPhoto } from "@/lib/stock-items";

export function getPhotoSnippet(photo: StockPhoto): string {
  return JSON.stringify(galleryOpfDocument({
    name: `${site.name} — photos/${photo.id}`,
    slideLayout: "image",
    slide: { title: photo.name, blocks: [{ image: { src: `${MEDIA_BASE_URL}${photo.files.jpeg.key}`, alt: photo.description } }] },
  }), null, 2);
}

/** The deck of a graphic. fillGraphicSnippet puts in the drawing, the color scheme and the background color the visitor picked. */
export function getGraphicSnippet(graphic: StockGraphic): string {
  const background = graphic.kind === "background";
  return JSON.stringify(galleryOpfDocument({
    name: `${site.name} — ${background ? "backgrounds" : "graphics"}/${graphic.id}`,
    extras: { assets: { [graphic.id]: { src: "", ...(background ? {} : { alt: graphic.description }) } } },
    design: { colorScheme: stockGraphicsScheme, variant: "light1", ...(background && graphic.height > graphic.width ? { dimensions: "9:16" } : {}) },
    slideLayout: background ? "text" : "image",
    slide: background
      ? { title: "Your title here", text: "The picture fills the slide behind the text.", design: { background: `asset:${graphic.id}` } }
      : { title: graphic.name, blocks: [{ image: { src: `asset:${graphic.id}`, alt: graphic.description } }] },
  }), null, 2);
}
