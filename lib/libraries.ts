// The picture libraries of /maps, /flags, /logos, /illustrations and /stickers. Client-safe: only the library records;
// the pictures are listed in /libraries/<library>/index.json (scripts/prepare-libraries.mjs).
import data from "@/data/libraries.json";

export interface PictureLibrary {
  id: string; name: string; count: number; summary: string;
  license: string; licenseUrl: string; author: string; source: string; version: string;
  /** The one color of every picture in the library, which the page can replace. */
  recolor?: string;
  /** The line we ask people to add, for our own pictures. */
  credit?: string;
  trademarks?: boolean;
  /** The pictures' file type, when they are not SVG drawings. */
  format?: "webp";
  /** The files lie in the public picture store (docs/picture-store.md). The Worker passes them on at /libraries/<library>/<id>.svg. */
  store?: boolean;
  /** Pictures with pale and dark parts, shown on a gray tile. */
  grayTile?: boolean;
  note?: string;
}
export interface PictureGallery { slug: string; name: string; noun: string; description: string; intro: string; libraries: string[] }
export interface LibraryPicture { id: string; name: string; group?: string; tags?: string[]; width: number; height: number; bytes: number;
  /** The file's own address in the public picture store, when it is not beside the list. */
  src?: string;
  /** One color (shades of it count as one) or many. */
  colors?: "one" | "many";
  /** The day it joined a library that was already open. */
  added?: string;
  /** A map as the country `view` sees it: another version of the picture `of`. */
  of?: string; view?: string }

export const pictureLibraries = data.libraries as PictureLibrary[];
export const pictureGalleries = data.galleries as PictureGallery[];
/** Brands whose owners ask not to be in open logo libraries, with their own logo pages. */
export const officialLogos = data.officialLogos;

export const librariesOf = (gallery: PictureGallery) => gallery.libraries.map((id) => pictureLibraries.find((library) => library.id === id)!);
export const libraryIndexPath = (library: string) => `/libraries/${library}/index.json`;
const formats = new Map(pictureLibraries.map(({ id, format }) => [id, format ?? "svg"]));
export const picturePath = (library: string, id: string) => `/libraries/${library}/${id}.${formats.get(library)}`;
/** Where a page loads a picture from: the store, or the site. */
export const pictureUrl = (library: string, { id, src }: Pick<LibraryPicture, "id" | "src">) => src ?? picturePath(library, id);
export const picturePage = (gallery: string, library: string, id: string) => `/${gallery}/${library}/${id}`;
