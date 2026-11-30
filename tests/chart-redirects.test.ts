import { describe, expect, it } from "vitest";
import charts from "@/data/charts.json";
import { chartRedirects, removedChartSlugs } from "@/lib/chart-redirects";

// FF-22: the gallery lists one chart per native OPF chart type; removed
// chart slugs redirect to the replacement that remains.
describe("chart catalog reduced to the native OPF chart types", () => {
  const live = new Set(charts.items.map((chart) => chart.id));

  it("lists each chart type once and never a mixed-series composition", () => {
    const types = charts.items.map((chart) => chart.type);
    expect(new Set(types).size).toBe(types.length);
    expect(types).not.toContain("SERIES_OF_MIXED_TYPES");
  });

  it("redirects every removed slug to a live chart and never shadows a live chart", () => {
    for (const [slug, replacement] of Object.entries(removedChartSlugs)) {
      expect(live.has(slug), slug).toBe(false);
      expect(live.has(replacement), `${slug} -> ${replacement}`).toBe(true);
    }
  });

  it("builds a page redirect and a registry redirect for each removed slug", () => {
    const redirects = chartRedirects();
    expect(redirects).toHaveLength(Object.keys(removedChartSlugs).length * 2);
    expect(redirects).toContainEqual({ source: "/charts/bullet-column", destination: "/charts/column", permanent: true });
    expect(redirects).toContainEqual({
      source: "/registry/charts/united-kindom.json",
      destination: "/registry/charts/world.json",
      permanent: true,
    });
  });

  it("keeps every chart category populated", () => {
    for (const category of charts.categories) {
      expect(charts.items.some((chart) => chart.group === category.name), category.slug).toBe(true);
    }
  });
});
