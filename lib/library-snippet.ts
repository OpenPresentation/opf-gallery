// The portable OPF document of a library picture (server only: imports the catalogs). The page puts the picture in.
import { galleryBrand as site } from "./gallery-site.mjs";
import { galleryOpfDocument } from "@/lib/opf-snippets";
import type { IconSetAbout } from "@/lib/icon-file";
import type { IconPath } from "@/lib/icon-path";

export const PICTURE_SOURCE = "https://PICTURE.svg";
export const PICTURE_NAME = "PICTURE NAME";

export const pictureSnippet = (gallery: string): string => JSON.stringify(galleryOpfDocument({
  name: `${site.name} — ${gallery}/${PICTURE_NAME}`,
  slideLayout: "image",
  slide: { title: PICTURE_NAME, blocks: [{ image: { src: PICTURE_SOURCE, alt: PICTURE_NAME, fit: "contain" } }] },
}), null, 2);

/** The same deck with the picture's name written in. */
export const namedPictureSnippet = (gallery: string, name: string): string => pictureSnippet(gallery).replaceAll(PICTURE_NAME, () => JSON.stringify(name).slice(1, -1));

/** A slide with one icon, which the deck carries with its set's license, so it draws where the set is not installed. */
export function iconSnippet(set: string, { id, name }: { id: string; name: string }, { about, path }: { about: IconSetAbout; path: IconPath }): string {
  const deck = galleryOpfDocument({
    name: `${site.name} — icons/${set}/${id}`,
    slideLayout: "list",
    slide: { title: name, list: [{ text: "Your first point", icon: `${set}:${id}` }, { text: "Your second point" }] },
  }) as { catalogs?: { default?: Record<string, unknown> } };
  const { id: _id, ...record } = about;
  deck.catalogs = { ...deck.catalogs, default: { ...deck.catalogs?.default, iconSets: { [set]: { ...record, icons: { [id]: path } } } } };
  return JSON.stringify(deck, null, 2);
}
