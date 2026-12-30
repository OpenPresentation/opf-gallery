// What a picture's own page needs, read from the site's files when the page is asked for: 35,000 pages would pass the limit of a
// Worker's static assets.
import { iconSets } from "@/lib/browser-reference-data";
import { iconFile, readIcon, type IconSetAbout } from "@/lib/icon-file";
import type { IconPath } from "@/lib/icon-path";
import { librariesOf, libraryIndexPath, pictureGalleries, picturePath, pictureUrl, type LibraryPicture, type PictureLibrary } from "@/lib/libraries";
import { readSiteFile } from "@/lib/site-files";

export interface PicturePage {
  gallery: { slug: string; name: string; noun: string }; library: PictureLibrary; picture: LibraryPicture;
  /** The file as the page loads it, and its address in a deck, both without the site's origin. */
  file: string; address: string;
  versions: { id: string; view?: string }[]; related: (LibraryPicture & { file: string })[];
  icon?: { about: IconSetAbout; path: IconPath };
}

export async function readPicturePage(gallerySlug: string, libraryId: string, id: string, origin: string): Promise<PicturePage | undefined> {
  if (gallerySlug === "icons") return readIconPage(libraryId, id, origin);
  const gallery = pictureGalleries.find(({ slug }) => slug === gallerySlug);
  const library = gallery && librariesOf(gallery).find((item) => item.id === libraryId);
  const text = library && (await readSiteFile(libraryIndexPath(libraryId), origin));
  if (!gallery || !library || !text) return undefined;
  const { items } = JSON.parse(text) as { items: LibraryPicture[] };
  const at = items.findIndex((item) => item.id === id);
  const picture = items[at];
  if (!picture) return undefined;
  const base = picture.of ?? picture.id;
  const near = [...items.slice(at + 1), ...items.slice(0, at)].filter((item) => !item.of && item.id !== base && item.group === picture.group).slice(0, 6);
  return {
    gallery, library, picture, file: pictureUrl(libraryId, picture), address: picturePath(libraryId, id),
    versions: items.filter((item) => item.id === base || item.of === base).map(({ id: version, view }) => ({ id: version, view })),
    related: near.map((item) => ({ ...item, file: pictureUrl(libraryId, item) })),
  };
}

async function readIconPage(setId: string, name: string, origin: string): Promise<PicturePage | undefined> {
  const set = iconSets.find(({ id }) => id === setId);
  const text = set && (await readSiteFile(set.file, origin));
  const icon = text ? readIcon(text, name) : undefined;
  if (!set || !icon) return undefined;
  const words = name.replace(/[-_]/g, " ");
  const { about } = icon;
  const file = `/icon-sets/${setId}/${name}.svg`;
  return {
    gallery: { slug: "icons", name: "Icons", noun: "icon" },
    library: { id: setId, name: set.name, count: set.iconCount, summary: set.summary, license: set.license, licenseUrl: about.homepage, author: about.copyright.split(";")[0]!.replace(/^Copyright \(c\) [\d-]*(present)? */i, "").trim() || set.name, source: about.homepage, version: set.version, recolor: "#000000" },
    picture: { id: name, name: words[0]!.toUpperCase() + words.slice(1), width: about.viewBox[2], height: about.viewBox[3], bytes: iconFile(icon).length, colors: "one" },
    file, address: file, versions: [], related: [], icon,
  };
}
