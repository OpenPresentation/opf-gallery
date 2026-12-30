// Presentation metadata from the installed packages. No icon paths, generated thumbnails or document helpers here.
import { catalogIndexes } from "@openpresentation/gallery";
import { SHAPE_CATALOG } from "@openpresentation/opf/shape-catalog";

export interface IconSetSummary {
  id: string;
  name: string;
  summary: string;
  license: string;
  version: string;
  iconCount: number;
  /** The record file the browser and agents read: every icon's path data and search keywords. */
  file: string;
}

type IndexEntry = { id: string; name?: string; summary?: string; license?: string; version?: string; icons?: number; file: string };
const index = (catalogIndexes as unknown as { iconSets?: { records: IndexEntry[]; description: string } }).iconSets;

/** The sets in the package index's order. */
export const iconSets: IconSetSummary[] = (index?.records ?? []).map((entry) => ({
  id: entry.id,
  name: entry.name ?? entry.id,
  summary: entry.summary ?? "",
  license: entry.license ?? "",
  version: entry.version ?? "",
  iconCount: entry.icons ?? 0,
  file: `/icon-sets/${entry.file}`,
}));

export const iconSetsDescription = index?.description ?? "";
export const totalIconCount = iconSets.reduce((sum, set) => sum + set.iconCount, 0);


/** OPF shape names are the routes; labels are presentation text. */
export function shapeLabel(name: string): string {
  const words = name.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const shapeReferenceItems = SHAPE_CATALOG.map((entry) => ({
  id: entry.name,
  name: entry.name,
  label: shapeLabel(entry.name),
  category: entry.category,
  description: `The ${entry.name} preset as an OPF shape block.`,
  tags: [...entry.keywords, ...(entry.preset === entry.name ? [] : [entry.preset])],
}));
