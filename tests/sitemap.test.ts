import { describe, expect, it } from "vitest";
import sitemap from "@/lib/sitemap";
import { catalogDimensions, getCatalogItemRouteSlug } from "@/lib/reference-data";

// Local equivalent of scripts/verify-sitemap-prod-counts.mjs: the same
// assertions, but against the generated sitemap instead of production.
describe("sitemap", () => {
  const entries = sitemap();
  const urls = entries.map((entry) => entry.url);
  const urlSet = new Set(urls);

  it("has no duplicate URLs", () => {
    const duplicates = urls.filter((url, index) => urls.indexOf(url) !== index);
    expect(duplicates).toEqual([]);
  });

  it("only contains URLs on the canonical host", () => {
    for (const url of urls) {
      expect(url).toMatch(/^https:\/\/opf\.gallery(\/|$)/);
    }
  });

  for (const dimension of catalogDimensions) {
    it(`covers every ${dimension.slug} detail page`, () => {
      expect(urlSet.has(`https://opf.gallery${dimension.pagePath}`)).toBe(true);

      for (const item of dimension.items) {
        const slug = getCatalogItemRouteSlug(item as { slug?: string; id?: string });
        expect(urlSet.has(`https://opf.gallery${dimension.pagePath}/${slug}`)).toBe(true);
      }
    });
  }

  it("omits redirect-only aliases and build-time modification dates", () => {
    expect(urls.filter((url) => /^\/(color-schemes|typography)(\/|$)/.test(new URL(url).pathname))).toEqual([]);
    for (const entry of entries.filter((entry) => !new URL(entry.url).pathname.startsWith("/how-to/"))) {
      expect(entry.lastModified).toBeUndefined();
    }
  });

  it("covers the docs pages", () => {
    expect(urlSet.has("https://opf.gallery/docs")).toBe(true);
    expect(urlSet.has("https://opf.gallery/docs/api")).toBe(true);
  });
});
