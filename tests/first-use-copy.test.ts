import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChartSeriesColors } from "@/components/chart-series-colors";
import { FurnitureZoneGeometry } from "@/components/furniture-zone-geometry";
import { GET as getLlmsTxt } from "@/src/pages/llms.txt";

// First-use copy: chart series colors, footer zones, table text and the tag describe core 0.21 and 0.22 behavior,
// which the site's pinned core (0.25) includes, so none of it carries a "pins an earlier core" caveat.
describe("first-use copy", () => {
  it("documents chart.colors and highlight", () => {
    const html = renderToStaticMarkup(createElement(ChartSeriesColors));
    expect(html).toContain("chart.colors");
    expect(html).toContain("highlight");
    expect(html).toContain("accent6");
    expect(html).not.toMatch(/no per-series color field/i);
    expect(html).not.toMatch(/pins (an earlier )?core/);
  });

  it("describes footer zones on the content inset", () => {
    const html = renderToStaticMarkup(createElement(FurnitureZoneGeometry));
    expect(html).toContain("content inset");
    expect(html).toContain("opf/furniture-wraps");
    expect(html).not.toMatch(/pins (an earlier )?core/);
  });

  it("llms.txt describes chart.colors, table text and the tag", async () => {
    const text = await getLlmsTxt().text();
    expect(text).toContain("`chart.colors`");
    expect(text).not.toMatch(/no per-series color field/i);
    expect(text).toContain("`design.title.align`");
    expect(text).toContain("`bold`");
    expect(text).not.toMatch(/pins (an earlier )?core/);
  });
});
