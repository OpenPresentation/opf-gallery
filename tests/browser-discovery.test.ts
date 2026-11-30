import { describe, expect, it } from "vitest";
import { catalogIndexes } from "@openpresentation/gallery";
import { SHAPE_CATALOG } from "@openpresentation/opf/shape-catalog";
import { GET } from "@/src/pages/api/[dimension]";
import { GET as getLlms } from "@/src/pages/llms.txt";
import sitemap from "@/lib/sitemap";
import { buildSearchIndex } from "@/lib/search-index";
import { getAllArticles } from "@/lib/articles";
import { apiContext } from "./helpers/astro";

async function api(slug: string) {
  const response = await GET(apiContext(`https://opf.gallery/api/${slug}.json`, { dimension: `${slug}.json` }));
  expect(response.status).toBe(200);
  return response.json();
}

describe("icon and shape discovery", () => {
  it("serves both new dimensions in the shared presentation envelope", async () => {
    for (const slug of ["icons", "shapes"]) {
      const body = await api(slug);
      expect(body).toMatchObject({ version: "1.0", dimension: slug, name: slug === "icons" ? "Icons" : "Shapes",
        routes: { web: `https://opf.gallery/${slug}`, api: `https://opf.gallery/api/${slug}.json` } });
      expect(body.opfSchema.url).toContain("https://openpresentation.org/schema/opf/v1#/$defs/");
      expect(body.items.length).toBeGreaterThan(0);
    }
    const icons = await api("icons");
    expect(icons.items.map((set: { id: string }) => set.id)).toEqual(catalogIndexes.iconSets.records.map((set) => set.id));
    for (const set of icons.items) {
      const published = catalogIndexes.iconSets.records.find((item) => item.id === set.id)!;
      expect(set.file).toBe(`/icon-sets/${published.file}`);
      expect(set.iconCount).toBe(published.icons);
      expect(set.license).toBe(published.license);
    }
  });

  it("keeps every shape identifier, search word and unbounded adjustment from the engine", async () => {
    const shapes = await api("shapes");
    expect(shapes.count).toBe(SHAPE_CATALOG.length);
    expect(shapes.items.map((item: { name: string }) => item.name)).toEqual(SHAPE_CATALOG.map((item) => item.name));
    expect(shapes.items.find((item: { name: string }) => item.name === "wedgeRectCallout").keywords).toContain("speech");
    expect(shapes.items.some((item: { adjust: { min: number | null; max: number | null }[] }) => item.adjust.some((adjust) => adjust.min === null || adjust.max === null))).toBe(true);
    expect(JSON.stringify(shapes)).not.toMatch(/Infinity|NaN|<svg/);
  });

  it("discovers the index and every detail page through search, sitemap and llms", async () => {
    const hrefs = ["/icons", "/shapes", ...catalogIndexes.iconSets.records.map((set) => `/icons/${set.id}`), ...SHAPE_CATALOG.map((shape) => `/shapes/${shape.name}`)];
    const index = buildSearchIndex();
    const searchHrefs = new Set(index.records.map((record) => record.href));
    const sitemapHrefs = new Set(sitemap().map((entry) => new URL(entry.url).pathname));
    const llms = await getLlms().text();
    for (const href of hrefs) { expect(searchHrefs.has(href), href).toBe(true); expect(sitemapHrefs.has(href), href).toBe(true); expect(llms, href).toContain(href); }
    expect(index.records.find((record) => record.href === "/shapes/wedgeRectCallout")?.keywords).toContain("speech");
    expect(getAllArticles().find((article) => article.slug === "use-icons-and-shapes-in-opf")).toBeDefined();
  });
});
