// The gallery's stock photos and graphics. Client-safe: no catalogs, no OPF document builders.
import graphicsData from "@/data/graphics.json";
import photosData from "@/data/photos.json";

export interface StockFile { key: string; bytes: number }
export interface StockPhoto {
  id: string; name: string; description: string; tags: string[];
  group: string; mood: string; uses: string[]; titleSpace: boolean;
  focal: Record<"landscape" | "portrait" | "square", { x: number; y: number }>;
  width: number; height: number;
  files: { jpeg: StockFile; avif: StockFile; thumbnail: StockFile };
  license: string; licenseBasis: string; evidence: string; checked: string;
  author: string; sourceTitle: string; sourceName: string; sourcePage: string; edits: string[];
}
export interface StockGraphic {
  id: string; name: string; kind: string; description: string; tags: string[];
  width: number; height: number; appearance?: "dark" | "light";
  license: string; file: StockFile;
  /** The drawing with color tokens ("{accent1}"); lib/artwork-colors.mjs puts the colors in. */
  svg: string;
}

export const stockPhotos = photosData.items as StockPhoto[];
export const stockGraphics = graphicsData.items as StockGraphic[];
/** The color scheme of the ready-made files under /media/graphics. */
export const stockGraphicsScheme = graphicsData.colorScheme;

export { graphicPath } from "@/lib/stock-credit.mjs";

export const mediaPath = (file: StockFile) => `/media/${file.key}`;
export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
export const focalPosition = ({ x, y }: { x: number; y: number }) => `${Math.round(x * 100)}% ${Math.round(y * 100)}%`;
export const photoLicenseLabel = (license: string) => (license === "public-domain" ? "Public domain (US government work)" : "CC0 1.0");

/** The library a photo belongs to, told by its license basis and source. */
export const photoLibraries = { unsplash: "Unsplash (CC0)", "us-government": "US Government", "open-collections": "Open collections" } as const;
export type PhotoLibrary = keyof typeof photoLibraries;
export function photoLibrary({ license, licenseBasis }: Pick<StockPhoto, "license" | "licenseBasis">): PhotoLibrary {
  if (license === "public-domain") return "us-government";
  return licenseBasis.includes("published on Unsplash") ? "unsplash" : "open-collections";
}

export const photoUseLabels: Record<string, string> = { "full-bleed": "Full slide", half: "Half slide", band: "Wide band", tile: "Small tile" };
export const graphicKindLabels: Record<string, string> = { corner: "Corners", divider: "Dividers", accent: "Accents", picture: "Pictures", arrow: "Arrows", frame: "Frames", background: "Backgrounds" };
