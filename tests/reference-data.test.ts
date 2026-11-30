import { describe, expect, it } from "vitest";
import {
  buildCatalogEnvelope,
  catalogDimensions,
  getCatalogItemRouteSlug,
} from "@/lib/reference-data";

describe("catalog dimensions", () => {
  it("exposes sixteen dimensions", () => {
    expect(catalogDimensions.length).toBe(16);
  });

  for (const dimension of catalogDimensions) {
    describe(dimension.slug, () => {
      it("has items", () => {
        expect(dimension.items.length).toBeGreaterThan(0);
      });

      it("has unique route slugs", () => {
        const slugs = dimension.items.map((item) =>
          getCatalogItemRouteSlug(item as { slug?: string; id?: string })
        );
        const duplicates = slugs.filter((slug, index) => slugs.indexOf(slug) !== index);
        expect(duplicates).toEqual([]);
      });

      it("has routable page and API paths", () => {
        expect(dimension.pagePath).toMatch(/^\/[a-z-]+$/);
        expect(dimension.apiPath).toMatch(/^\/api\/[a-z-]+\.json$/);
      });

      it("builds a catalog envelope with the shared contract fields", () => {
        const envelope = buildCatalogEnvelope(dimension);
        expect(envelope.version).toBe("1.0");
        expect(envelope.dimension).toBe(dimension.slug);
        expect(envelope.items.length).toBe(dimension.items.length);
        expect(envelope.routes.web).toContain(dimension.pagePath);
        expect(envelope.routes.api).toContain(dimension.apiPath);
        expect(envelope.opfSchema.name).toBeTruthy();
        expect(envelope.opfSchema.url).toMatch(/^https:\/\//);
      });
    });
  }
});
