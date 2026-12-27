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
  /** Pictures with pale and dark parts, shown on a gray tile. */
  grayTile?: boolean;
  note?: string;
}
export interface PictureGallery { slug: string; name: string; noun: string; description: string; intro: string; libraries: string[] }
export interface LibraryPicture { id: string; name: string; group?: string; tags?: string[]; width: number; height: number; bytes: number;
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
export const libraryLicenseLabel = ({ license, credit }: PictureLibrary) => (license !== "CC0-1.0" ? `${license} (free, keep the notice)` : credit ? "CC0 (free)" : "CC0 (free, no credit needed)");
