import { REGION_KINDS, layoutEntries, type LayoutRegion } from "@openpresentation/opf/composition";
import type { Layout } from "@openpresentation/opf/types";

/**
 * The view model of a layout record's region list: regions in reading order, nested by splits,
 * with each entry's share of the space and the rules each region carries.
 * Pure and serializable, so a server page can compute it and a client component can draw it.
 */

export type RegionDirection = "row" | "column";
export type RegionAnchor = NonNullable<Layout["anchor"]>;

/** Where a body region's anchor on one axis is written. */
export type AnchorSource = "own" | "split" | "layout" | "default";

type Entry = Layout["regions"][number];

interface RegionSize {
  size: number | "auto";
  /** Whether `size` was written in the record. */
  sizeWritten: boolean;
  /** Share among the numeric siblings after gaps and auto entries, or null for `auto`. */
  share: number | null;
  afterAuto: boolean;
}

export interface RegionLeaf extends RegionSize {
  type: "region";
  /** Position in reading order, depth first, from 1. */
  order: number;
  name: string;
  heading: boolean;
  /** The written anchor, inherited one axis at a time for body regions only. */
  anchor?: RegionAnchor;
  anchorSource?: Record<keyof RegionAnchor, AnchorSource>;
  /** The engine's body-region rules; absent for a heading region. */
  rules?: LayoutRegion;
  /** Whether the region takes every content kind. */
  acceptsAny?: boolean;
}

export interface RegionSplit extends RegionSize {
  type: "split";
  direction: RegionDirection;
  /** The split's own anchor, when it sets one. */
  anchor?: RegionAnchor;
  children: RegionNode[];
}

export type RegionNode = RegionLeaf | RegionSplit;

export interface RegionTree {
  direction: RegionDirection;
  /** The record's own anchor, when it sets one. */
  anchor?: RegionAnchor;
  children: RegionNode[];
  /** Whether the record has a `title` region; without one a slide with headings gets an implicit `auto` row on top. */
  hasTitle: boolean;
  /** Number of regions, including headings. */
  regionCount: number;
}

type Inherited = Pick<Required<RegionLeaf>, "anchor" | "anchorSource">;

function inheritAnchor(
  inherited: Inherited,
  anchor: RegionAnchor | undefined,
  source: AnchorSource,
): Inherited {
  if (!anchor) return inherited;
  return {
    anchor: { ...inherited.anchor, ...anchor },
    anchorSource: {
      x: anchor.x === undefined ? inherited.anchorSource.x : source,
      y: anchor.y === undefined ? inherited.anchorSource.y : source,
    },
  };
}

function isSplit(entry: Entry): entry is Extract<Entry, { direction: RegionDirection }> {
  return "direction" in entry;
}

export function regionTree(layout: Pick<Layout, "direction" | "anchor" | "regions">): RegionTree {
  const rulesByName = new Map(layoutEntries(layout).map(({ name, region }) => [name, region]));
  let order = 0;
  let hasTitle = false;

  function walk(entries: readonly Entry[], direction: RegionDirection, inherited: Inherited): RegionNode[] {
    const resolved = entries.map((entry) => {
      const heading = !isSplit(entry) && (entry.name === "title" || entry.name === "subtitle");
      const size = entry.size ?? (heading && direction === "column" ? "auto" : 1);
      return { entry, heading, size };
    });
    const total = resolved.reduce((sum, { size }) => size === "auto" ? sum : sum + size, 0);
    const afterAuto = resolved.some(({ size }) => size === "auto");
    return resolved.map(({ entry, heading, size }): RegionNode => {
      const sizing = {
        size,
        sizeWritten: entry.size !== undefined,
        share: size === "auto" ? null : size / total,
        afterAuto,
      };
      if (isSplit(entry)) {
        return {
          ...sizing,
          type: "split",
          direction: entry.direction,
          anchor: entry.anchor,
          children: walk(entry.regions, entry.direction, inheritAnchor(inherited, entry.anchor, "split")),
        };
      }
      order += 1;
      if (entry.name === "title") hasTitle = true;
      const leaf = { ...sizing, type: "region" as const, order, name: entry.name, heading };
      if (heading) return { ...leaf, anchor: entry.anchor };
      const rules = rulesByName.get(entry.name);
      return {
        ...leaf,
        ...inheritAnchor(inherited, entry.anchor, "own"),
        rules,
        acceptsAny: REGION_KINDS.every((kind) => rules?.accepts.includes(kind)),
      };
    });
  }

  const direction = layout.direction ?? "column";
  const defaults: Inherited = { anchor: {}, anchorSource: { x: "default", y: "default" } };
  const children = walk(layout.regions, direction, inheritAnchor(defaults, layout.anchor, "layout"));
  return { direction, anchor: layout.anchor, children, hasTitle, regionCount: order };
}
