import { describe, expect, it } from "vitest";
import { apiContext } from "./helpers/astro";
import { validate } from "@openpresentation/opf";
import { PRESET_SHAPES } from "@openpresentation/opf/shape-geometry";
import { GET as getCatalogApi } from "@/src/pages/api/[dimension]";
import { siteCatalogs } from "@/lib/gallery-catalog";
import { getShape, shapeCategories, shapeItems, shapeLabel, shapeOpfDocument } from "@/lib/shapes";

// C6: the shape browser shows every preset core draws, from core's own catalog and geometry.
describe("shape browser", () => {
  it("lists all 187 presets once, in PowerPoint's groups, each with a drawing", () => {
    expect(shapeItems.map((shape) => shape.name).sort()).toEqual([...PRESET_SHAPES].sort());
    expect(shapeCategories.flatMap((category) => category.shapes).length).toBe(PRESET_SHAPES.length);
    for (const shape of shapeItems) {
      expect(shape.svg, shape.name).toMatch(/^<svg [^>]*viewBox="-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+"/);
      expect(shape.svg, shape.name).not.toMatch(/<script|href=/);
      expect(shape.aspect, shape.name).toBeGreaterThan(0);
    }
    expect(getShape("chevron")?.adjust.map((adjust) => adjust.name)).toEqual(["adj"]);
    expect(shapeLabel("rightArrow")).toBe("Right arrow");
    expect(shapeLabel("flowChartDecision")).toBe("Flow chart decision");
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
    expect(body.count).toBe(PRESET_SHAPES.length);
    expect(body.items).toHaveLength(PRESET_SHAPES.length);
    expect(body.items.find((item: { name: string }) => item.name === "rightArrow").page).toBe("https://opf.gallery/shapes/rightArrow");
  });
});
