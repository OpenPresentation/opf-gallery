import { describe, expect, it } from "vitest";
import { buildSearchIndex } from "@/lib/search-index";
import {
  catalogDimensions,
  getFontSchemeRouteSlug,
  legacyFontSchemes,
} from "@/lib/reference-data";
import { getAllArticles } from "@/lib/articles";

describe("search index", () => {
  const index = buildSearchIndex();

  it("covers every catalog item (including legacy), dimension, and article", () => {
    const catalogItemCount = catalogDimensions.reduce(
      (total, dimension) =>
        total +
        dimension.items.length +
        ("legacyItems" in dimension ? dimension.legacyItems.length : 0),
      0
    );
    const expectedMinimum =
      catalogItemCount + catalogDimensions.length + getAllArticles().length;

    expect(index.records.length).toBeGreaterThanOrEqual(expectedMinimum);
  });

  it("includes the legacy font scheme pages", () => {
    const hrefs = new Set(index.records.map((record) => record.href));
    for (const scheme of legacyFontSchemes) {
      expect(hrefs.has(`/font-schemes/${getFontSchemeRouteSlug(scheme)}`)).toBe(true);
    }
  });

  it("has a title, href, and group on every record", () => {
    for (const record of index.records) {
      expect(record.title).toBeTruthy();
      expect(record.href).toMatch(/^\//);
      expect(record.group).toBeTruthy();
    }
  });

  it("has no duplicate hrefs", () => {
    const hrefs = index.records.map((record) => record.href);
    const duplicates = hrefs.filter((href, index) => hrefs.indexOf(href) !== index);
    expect(duplicates).toEqual([]);
  });
});
