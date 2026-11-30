import { REGION_KINDS, layoutRegion, type LayoutRegion } from "@openpresentation/opf/composition";
import type { Layout } from "@openpresentation/opf/types";

/**
 * The view model of a layout record's region list: the regions in reading order, nested by splits, with the share of the
 * parent's length each one takes and the rules each one carries (defaults and an inherited `anchor` applied).
 * Pure and serializable, so a server page can compute it and a client component can draw it.
 */

export type RegionDirection = "row" | "column";
export type RegionAnchorName = "top" | "middle" | "bottom";

/** Where a body region's `anchor` comes from. */
export type AnchorSource = "own" | "split" | "layout" | "default";

type Entry = Layout["regions"][number];

export interface RegionLeaf {
  type: "region";
  /** Position in reading order, depth first, from 1. */
  order: number;
  name: string;
  /** `title` and `subtitle` are heading regions: they take a size and no content rules. */
  heading: boolean;
  size: number | "auto";
  /** Whether `size` was written in the record (false: the default applies). */
  sizeWritten: boolean;
  /** The share of the parent's length among its numeric siblings, 0 to 1; null for `auto`. */
  share: number | null;
  /** Whether a sibling is `auto`: the numeric siblings then share the length that is left. */
  afterAuto: boolean;
  /** The body region's rules with every default applied; absent for a heading region. */
  rules?: LayoutRegion;
  /** Whether the region takes every content kind (`accepts` omitted or listing them all). */
  acceptsAny?: boolean;
  anchorSource?: AnchorSource;
}

export interface RegionSplit {
  type: "split";
  direction: RegionDirection;
  size: number | "auto";
  sizeWritten: boolean;
  share: number | null;
  afterAuto: boolean;
  /** The split's own `anchor`, when it sets one. */
  anchor?: RegionAnchorName;
  children: RegionNode[];
}

export type RegionNode = RegionLeaf | RegionSplit;

export interface RegionTree {
  direction: RegionDirection;
  /** The record's own `anchor`, when it sets one. */
  anchor?: RegionAnchorName;
  children: RegionNode[];
  /** Whether the record has a `title` region; without one a slide with headings gets an implicit `auto` row on top. */
  hasTitle: boolean;
  /** Number of regions (headings included), not counting splits. */
  regionCount: number;
}

type Inherited = { anchor?: RegionAnchorName; source: AnchorSource };

function isSplit(entry: Entry): entry is Extract<Entry, { direction: RegionDirection }> {
  return "direction" in entry && Array.isArray((entry as { regions?: unknown }).regions);
}

/** The compiled share of each entry among its numeric siblings. */
function shares(sizes: (number | "auto")[]): (number | null)[] {
  const total = sizes.reduce<number>((sum, size) => (size === "auto" ? sum : sum + size), 0);
  return sizes.map((size) => (size === "auto" || total <= 0 ? null : size / total));
}

export function regionTree(layout: Pick<Layout, "direction" | "anchor" | "regions">): RegionTree {
  let order = 0;
  let hasTitle = false;

  function walk(entries: readonly Entry[], direction: RegionDirection, inherited: Inherited): RegionNode[] {
    const resolved = entries.map((entry) => {
      const written = (entry as { size?: number | "auto" }).size;
      const heading = !isSplit(entry) && (entry.name === "title" || entry.name === "subtitle");
      // A heading region is `auto` in a column and 1 in a row; every other entry is 1.
      const fallback: number | "auto" = heading && direction === "column" ? "auto" : 1;
      return { entry, written: written !== undefined, size: written ?? fallback };
    });
    const parts = shares(resolved.map((item) => item.size));
    const afterAuto = resolved.some((item) => item.size === "auto");
    return resolved.map(({ entry, written, size }, index): RegionNode => {
      const share = parts[index];
      if (isSplit(entry)) {
        const own = entry.anchor;
        const next: Inherited = own ? { anchor: own, source: "split" } : inherited;
        return {
          type: "split",
          direction: entry.direction,
          size,
          sizeWritten: written,
          share,
          afterAuto,
          ...(own ? { anchor: own } : {}),
          children: walk(entry.regions, entry.direction, next),
        };
      }
      order += 1;
      if (entry.name === "title") hasTitle = true;
      const heading = entry.name === "title" || entry.name === "subtitle";
      if (heading) return { type: "region", order, name: entry.name, heading, size, sizeWritten: written, share, afterAuto };
      const rules = layoutRegion(entry.name, entry, inherited.anchor);
      const anchorSource: AnchorSource = (entry as { anchor?: string }).anchor ? "own" : inherited.anchor ? inherited.source : "default";
      const acceptsAny = REGION_KINDS.every((kind) => rules.accepts.includes(kind));
      return { type: "region", order, name: entry.name, heading, size, sizeWritten: written, share, afterAuto, rules, acceptsAny, anchorSource };
    });
  }

  const direction = layout.direction ?? "column";
  const children = walk(layout.regions, direction, layout.anchor ? { anchor: layout.anchor, source: "layout" } : { source: "default" });
  return { direction, ...(layout.anchor ? { anchor: layout.anchor } : {}), children, hasTitle, regionCount: order };
}
