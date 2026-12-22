import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { gallery } from "@openpresentation/gallery";
import { layoutEntries } from "@openpresentation/opf/composition";
import { LayoutRegions } from "@/components/layout-regions";
import { regionTree, type RegionNode, type RegionLeaf, type RegionSplit } from "@/lib/region-tree";

const records = gallery.layouts as Record<string, Parameters<typeof regionTree>[0]>;

function leaves(nodes: RegionNode[]): RegionLeaf[] {
  return nodes.flatMap((node) => (node.type === "split" ? leaves(node.children) : [node]));
}
function groups(nodes: RegionNode[]): RegionNode[][] {
  return [nodes, ...nodes.flatMap((node) => (node.type === "split" ? groups(node.children) : []))];
}

describe("region list view model", () => {
  it("lists every package layout in the engine's reading order", () => {
    for (const [id, record] of Object.entries(records)) {
      const tree = regionTree(record);
      expect(leaves(tree.children).map((leaf) => leaf.name), id).toEqual(layoutEntries(record).map((entry) => entry.name));
      expect(leaves(tree.children).map((leaf) => leaf.order), id).toEqual(leaves(tree.children).map((_, index) => index + 1));
      expect(tree.regionCount, id).toBe(leaves(tree.children).length);
    }
  });

  it("gives the numeric siblings of every list shares that add up to one", () => {
    for (const [id, record] of Object.entries(records)) {
      for (const siblings of groups(regionTree(record).children)) {
        const numeric = siblings.filter((node) => node.size !== "auto");
        if (numeric.length) expect(numeric.reduce((sum, node) => sum + (node.share ?? 0), 0), id).toBeCloseTo(1, 9);
        for (const node of siblings) expect(node.share === null, `${id}/${node.type}`).toBe(node.size === "auto");
      }
    }
  });

  it("matches the engine's rules and inherited anchor for every body region", () => {
    for (const [id, record] of Object.entries(records)) {
      const byName = new Map(layoutEntries(record).map((entry) => [entry.name, entry]));
      for (const leaf of leaves(regionTree(record).children)) {
        const entry = byName.get(leaf.name)!;
        expect(leaf.heading, `${id}/${leaf.name}`).toBe(entry.heading);
        expect(leaf.rules, `${id}/${leaf.name}`).toEqual(entry.region);
      }
    }
  });

  it("nests a split in hero and keeps single-list layouts flat", () => {
    const flat = Object.entries(records)
      .filter(([, record]) => groups(regionTree(record).children).length === 1)
      .map(([id]) => id);
    expect(flat).toContain("metrics");
    expect(flat).toContain("cover");
    expect(flat).not.toContain("hero");
    expect(flat).not.toContain("comparison");
    // Gallery 0.32.0: the hero is a row, a column of title, lead and body beside a bleeding media region.
    const hero = regionTree(records.hero);
    expect(hero.direction).toBe("row");
    const split = hero.children[0] as RegionSplit;
    expect(split.type).toBe("split");
    expect(split.direction).toBe("column");
    expect(split.children.map((node) => (node as RegionLeaf).name)).toEqual(["title", "lead", "body"]);
    expect(hero.children.map((node) => node.size)).toEqual([3, 2]);
    expect(hero.children.map((node) => node.afterAuto)).toEqual([false, false]);
    expect(Math.round((hero.children[0].share ?? 0) * 100)).toBe(60);
  });

  it("reads an anchor written once on the layout as inherited, and a heading as taking none", () => {
    const quote = regionTree(records.quote);
    expect(quote.anchor).toEqual({ y: "middle" });
    const quotes = leaves(quote.children).find((leaf) => leaf.name === "body")!;
    expect(quotes.rules?.anchor).toBe("middle");
    expect(quotes.anchor).toEqual({ y: "middle" });
    expect(quotes.anchorSource).toEqual({ x: "default", y: "layout" });
    const title = leaves(quote.children).find((leaf) => leaf.name === "title")!;
    expect(title.rules).toBeUndefined();
    expect(title.anchor).toBeUndefined();
    expect(title.anchorSource).toBeUndefined();
  });

  it("applies the heading size defaults and the direction of a row layout", () => {
    const cover = regionTree(records.cover);
    expect(cover.direction).toBe("row");
    expect(cover.children.map((node) => node.size)).toEqual([1, 1]);
    expect(regionTree(records.metrics).children[0].size).toBe("auto");
    expect(regionTree({ regions: [{ name: "main" }] }).hasTitle).toBe(false);
    expect(regionTree(records.cover).hasTitle).toBe(true);
  });

  it("tells an anchor on a split from one on a region and from the default", () => {
    const tree = regionTree({
      anchor: { x: "end" },
      regions: [
        { name: "title", anchor: { y: "middle" } },
        {
          direction: "row",
          anchor: { y: "bottom" },
          regions: [{ name: "a" }, { name: "b", anchor: { y: "stretch" } }],
        },
        { name: "c" },
      ],
    });
    const byName = Object.fromEntries(leaves(tree.children).map((leaf) => [leaf.name, leaf]));
    expect(byName.title.anchor).toEqual({ y: "middle" });
    expect(byName.title.anchorSource).toBeUndefined();
    expect(byName.a.anchor).toEqual({ x: "end", y: "bottom" });
    expect(byName.a.anchorSource).toEqual({ x: "layout", y: "split" });
    expect(byName.b.anchor).toEqual({ x: "end", y: "stretch" });
    expect(byName.b.anchorSource).toEqual({ x: "layout", y: "own" });
    expect(byName.c.anchor).toEqual({ x: "end" });
    expect(byName.c.anchorSource).toEqual({ x: "layout", y: "default" });
    expect(byName.a.rules).toMatchObject({ anchorX: "end", anchor: "bottom" });
    expect(byName.a.acceptsAny).toBe(true);
  });
});

describe("layout region list component", () => {
  const html = (id: string) => renderToStaticMarkup(createElement(LayoutRegions, { tree: regionTree(records[id]) }));

  it("renders an ordered, named, nested list with sizes, rules and anchor source", () => {
    const page = html("hero");
    expect(page).toContain("Regions, in reading order");
    expect(page).toContain("Row, side by side, left to right");
    expect(page).toContain("Column, stacked, top to bottom");
    for (const name of ["title", "lead", "media", "body"]) expect(page).toContain(`>${name}</span>`);
    expect(page).toContain(">auto</span>");
    expect(page).toContain(">60%</span>");
    expect(page).toContain(">40%</span>");
    expect(page).toContain("size 2: 40% of the width");
    expect(page).toContain("default size 1: 100% of the space left after gaps and auto entries");
    expect(page).toContain("Accepts");
    expect(page).toContain("(default)");
    // The nested split is a list inside the list item.
    expect(page.match(/<ol/g)?.length).toBe(2);
    // The schematic is decorative: the list carries the content.
    expect(page).toContain('aria-hidden="true"');
  });

  it("shows an inherited anchor and a layout-wide anchor note", () => {
    const page = html("quote");
    expect(page).toContain("Anchor y");
    expect(page).toContain("middle");
    expect(page).toContain("(from layout)");
    expect(html("cover-top")).toContain("Vertical anchor: top.");
    expect(page).toContain("written once on the layout");
  });

  it("notes that a layout without a title region gets an implicit auto row", () => {
    const page = renderToStaticMarkup(createElement(LayoutRegions, { tree: regionTree({ regions: [{ name: "main" }] }) }));
    expect(page).toContain("implicit auto row on top");
    expect(page).toContain("every content kind");
  });
});
