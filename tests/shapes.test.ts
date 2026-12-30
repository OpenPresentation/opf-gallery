import { describe, expect, it } from "vitest";
import { apiContext } from "./helpers/astro";
import { validate } from "@openpresentation/opf";
import { SHAPE_CATALOG } from "@openpresentation/opf/shape-catalog";
import shapeRedirectData from "@/data/shape-redirects.json";
import { configRedirects } from "@/cloudflare/site-rules";
import { GET as getCatalogApi } from "@/src/pages/api/[dimension]";
import { siteCatalogs } from "@/lib/gallery-catalog";
import { getShape, shapeCategories, shapeItems, shapeLabel, shapeOpfDocument } from "@/lib/shapes";

// C6: the shape browser shows every preset core draws, from core's own catalog and geometry.
describe("shape browser", () => {
  it("lists all 187 presets once, in PowerPoint's groups, each with a drawing", () => {
    expect(shapeItems.map((shape) => shape.name).sort()).toEqual(SHAPE_CATALOG.map((shape) => shape.name).sort());
    expect(shapeCategories.flatMap((category) => category.shapes).length).toBe(SHAPE_CATALOG.length);
    for (const shape of shapeItems) {
      expect(shape.svg, shape.name).toMatch(/^<svg [^>]*viewBox="-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+"/);
      expect(shape.svg, shape.name).not.toMatch(/<script|href=/);
      expect(shape.aspect, shape.name).toBeGreaterThan(0);
    }
    expect(getShape("chevron")?.adjust.map((adjust) => adjust.name)).toEqual(["adj"]);
    expect(shapeLabel("rightArrow")).toBe("Right arrow");
    expect(shapeLabel("flowChartDecision")).toBe("Flow chart decision");
  });

  it("redirects the page of every renamed shape", () => {
    expect(shapeRedirectData.redirects).toEqual(Object.fromEntries(SHAPE_CATALOG.filter((shape) => shape.preset !== shape.name).map((shape) => [shape.preset, shape.name])));
    expect(configRedirects).toContainEqual({ source: "/shapes/wedgeRectCallout", destination: "/shapes/rectangleCallout", permanent: true });
  });

  it("gives every preset a portable deck that validates with no errors or warnings", () => {
    for (const shape of shapeItems) {
      const report = validate(shapeOpfDocument(shape), { catalogs: [...siteCatalogs] });
      expect(report.findings.filter((finding) => finding.severity === "error" || finding.severity === "warning"), shape.name).toEqual([]);
    }
  });

  it("serves the same presets as JSON", async () => {
    const response = await getCatalogApi(apiContext("https://opf.gallery/api/shapes.json", { dimension: "shapes.json" }));
    const body = await response.json();
    expect(body.count).toBe(SHAPE_CATALOG.length);
    expect(body.items).toHaveLength(SHAPE_CATALOG.length);
    expect(body.items.find((item: { name: string }) => item.name === "rightArrow").page).toBe("https://opf.gallery/shapes/rightArrow");
  });
});
