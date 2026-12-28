import { galleryBrand as site } from "./gallery-site.mjs";
// The gallery's icon sets (LH-159): set metadata for the /icons pages, read from the installed @openpresentation/gallery.
// The icons themselves (SVG path data) are not imported into pages: the browser fetches /icon-sets/<id>.json
// (scripts/prepare-icon-sets.mjs) when a visitor opens a set or searches, and build-time code loads a set through
// the site's `galleryIconSets()` loaders (lib/gallery-catalog.ts), the ones an OPF host registers.
import { embedIcons, ensureIcons } from "@openpresentation/opf";
import { iconSets, type IconSetSummary } from "@/lib/browser-reference-data";
export { iconSets, iconSetsDescription, totalIconCount, type IconSetSummary } from "@/lib/browser-reference-data";
import { galleryIconSetLoaders, siteCatalogs } from "@/lib/gallery-catalog";
import { galleryOpfDocument } from "@/lib/opf-snippets";
import type { IconPath } from "@/lib/icon-path";

export interface IconSetRecord {
  name: string;
  summary: string;
  version: string;
  package: string;
  homepage: string;
  license: string;
  copyright: string;
  licenseText: string;
  viewBox: readonly [number, number, number, number];
  style: "stroke" | "fill";
  strokeWidth?: number;
  strokeLinecap?: string;
  strokeLinejoin?: string;
  icons: Readonly<Record<string, IconPath>>;
  keywords?: Readonly<Record<string, readonly string[]>>;
}

export function getIconSet(id: string): IconSetSummary | undefined {
  return iconSets.find((set) => set.id === id);
}

/**
 * A set's full record, every icon and its search keywords (build time only, in Node: pages pass the few icons they draw to the
 * client, never the whole set). Since OPF 0.34 a loader reads the set's index alone, then the icons it is asked for (all of them:
 * the whole-set file) and, with `keywords`, the search keywords.
 */
export async function loadIconSet(id: string): Promise<IconSetRecord | undefined> {
  const load = galleryIconSetLoaders[id];
  if (!load) return undefined;
  const { names } = await load();
  const { names: _names, errors, ...record } = await load({ icons: names, keywords: true });
  if (errors && Object.keys(errors).length > 0) throw new Error(`Icon set ${id}: ${Object.values(errors)[0]}`);
  return record as unknown as IconSetRecord;
}

/** The reference a deck writes in an `icon` field. */
export const iconReference = (set: string, name: string) => `${set}:${name}`;

/** An inline SVG for one icon, drawn the way the set draws (stroke or fill), in the current text color. */
export function iconSvgAttributes(record: Pick<IconSetRecord, "viewBox" | "style" | "strokeWidth" | "strokeLinecap" | "strokeLinejoin">) {
  const stroke = record.style === "stroke";
  return {
    viewBox: record.viewBox.join(" "),
    fill: stroke ? "none" : "currentColor",
    stroke: stroke ? "currentColor" : "none",
    strokeWidth: stroke ? (record.strokeWidth ?? 2) : undefined,
    strokeLinecap: (stroke ? (record.strokeLinecap ?? "round") : undefined) as "round" | "butt" | "square" | undefined,
    strokeLinejoin: (stroke ? (record.strokeLinejoin ?? "round") : undefined) as "round" | "bevel" | "miter" | undefined,
  };
}

/**
 * A small portable deck that uses three icons of a set: the gallery's usual snippet (core `embed`), with the icons it draws
 * copied into `catalogs.default.iconSets` by core `embedIcons`, so it renders anywhere without the icon sets registered.
 */
export async function iconSampleDocument(set: IconSetSummary, names: readonly [string, string, string]) {
  const [first, second, third] = names.map((name) => iconReference(set.id, name));
  const document = galleryOpfDocument({
    name: `${site.name} — icons/${set.id}`,
    description: `Three ${set.name} icons on list entries.`,
    slideLayout: "list",
    slide: {
      title: "What is new in this release",
      list: [
        { text: "Faster launch", description: "Open a deck in a second.", icon: first },
        { text: "Shared insights", description: "One view for the whole team.", icon: second },
        { text: "Safer by default", description: "Every change is reviewed.", icon: third },
      ],
    },
  });
  const catalogs = [...siteCatalogs];
  await ensureIcons(document, { catalogs });
  return embedIcons(document, { catalogs }).document as Record<string, unknown>;
}
