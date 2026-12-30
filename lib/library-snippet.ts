// The portable OPF document of a library picture (build time only: imports the catalogs). The page puts the picture in.
import { galleryBrand as site } from "./gallery-site.mjs";
import { galleryOpfDocument } from "@/lib/opf-snippets";

export const PICTURE_SOURCE = "https://PICTURE.svg";
export const PICTURE_NAME = "PICTURE NAME";

export const pictureSnippet = (gallery: string): string => JSON.stringify(galleryOpfDocument({
  name: `${site.name} — ${gallery}/${PICTURE_NAME}`,
  slideLayout: "image",
  slide: { title: PICTURE_NAME, blocks: [{ image: { src: PICTURE_SOURCE, alt: PICTURE_NAME, fit: "contain" } }] },
}), null, 2);
