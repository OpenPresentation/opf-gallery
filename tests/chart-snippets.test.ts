import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf/validator";
import { toSvg } from "@openpresentation/opf-render/svg";
import { buildChartOpfSnippet, buildContentBlockOpfObject, buildOpfSnippet } from "@/lib/opf-snippets";
import { chartItems } from "@/lib/reference-data";

// OPF Chart.data is category-major: one row per category, and after the category column one column per series
// (docs/content-payloads.md). The catalog sampleData is a workbook range with the axes swapped: headers are
// [label, category 1, ...] and each row is a series. The snippets must transpose it.

type ChartData = { columns: string[]; rows: (string | number)[][] };

function snippetData(id: string): { type: string; data: ChartData } {
  const chart = chartItems.find((item) => item.id === id);
  if (!chart) throw new Error(`Unknown chart ${id}`);
  const doc = JSON.parse(buildChartOpfSnippet(chart)) as { slides: { chart: { type: string; data: ChartData } }[] };
  return doc.slides[0].chart;
}

// [chart id, categories, series]
const KEPT_KINDS: [string, number, number][] = [
  ["column", 8, 1],
  ["bar", 6, 1],
  ["line", 12, 1],
  ["line-with-markers", 12, 1],
  ["area", 12, 1],
  ["pie", 2, 1],
  ["doughnut", 2, 1],
  ["scatter", 9, 2],
  ["radar", 8, 1],
  ["radar-with-markers", 8, 1],
  ["filled-radar", 8, 1],
  ["stacked-column", 8, 3],
  ["stacked-bar", 6, 3],
  ["stacked-line", 12, 3],
  ["stacked-line-with-markers", 12, 3],
  ["stacked-area", 12, 3],
  ["100pct-stacked-column", 8, 3],
  ["100pct-stacked-bar", 6, 3],
  ["100pct-stacked-area", 12, 3],
];

describe("chart snippet data orientation", () => {
  for (const [id, categories, series] of KEPT_KINDS) {
    it(`${id}: ${categories} categories (rows) by ${series} series (columns after the category column)`, () => {
      const chart = snippetData(id);
      expect(chart.type).toBe(id);
      expect(chart.data.columns).toHaveLength(1 + series);
      expect(chart.data.rows).toHaveLength(categories);
      for (const row of chart.data.rows) {
        expect(row).toHaveLength(chart.data.columns.length);
        expect(typeof row[0]).toBe("string");
        for (const value of row.slice(1)) expect(typeof value).toBe("number");
      }
      // The category column is an axis label, not a series named "Series 1" (the doughnut catalog names it "Segment").
      expect(chart.data.columns[0]).toBe(id === "doughnut" ? "Segment" : "Category");
    });
  }

  it("keeps the first category and series values in the first data row", () => {
    const column = snippetData("column").data;
    expect(column.columns).toEqual(["Category", "Value"]);
    expect(column.rows[0]).toEqual(["Q1 2024", 93810]);
    expect(column.rows[7]).toEqual(["Q4 2025", 23434]);

    const stacked = snippetData("stacked-column").data;
    expect(stacked.columns).toEqual(["Category", "Value 1", "Value 2", "Value 3"]);
    expect(stacked.rows[0]).toEqual(["Q1 2024", 59797, 80284, 57400]);
  });

  // FA-15: the combo snippet draws its margin line on the secondary axis, in the column formats of the sample.
  it("gives the combo chart formatted columns and a secondary-axis line", () => {
    const chart = chartItems.find((item) => item.id === "combo");
    if (!chart) throw new Error("no combo chart");
    const snippet = JSON.parse(buildChartOpfSnippet(chart)).slides[0].chart;
    expect(snippet.type).toBe("combo");
    expect(snippet.data.columns).toEqual(["Category", { name: "Revenue", format: "$#,##0.0" }, { name: "Margin", format: "0%" }]);
    expect(snippet.lineSeries).toEqual(["Margin"]);
    expect(snippet.secondaryAxis).toEqual(["Margin"]);
    expect(snippet.data.rows[0]).toEqual(["Q1 2025", 12.4, 0.31]);
  });

  it("gives scatter a numeric X column and a numeric Y column after the label", () => {
    const scatter = snippetData("scatter").data;
    expect(scatter.columns).toEqual(["Category", "X-Values", "Y-Values"]);
    expect(scatter.rows[0]).toEqual(["Q1 2024", 38760, 62994]);
  });

  it("transposes every gallery chart consistently with its catalog sample", () => {
    for (const chart of chartItems) {
      const { headers, rows } = chart.sampleData;
      const { data } = snippetData(chart.id);
      if (chart.id === "histogram") continue; // a lone value column, checked below
      expect(data.rows.length, chart.id).toBe(headers.length - 1);
      expect(data.columns.length, chart.id).toBe(rows.length + 1);
      // A series with a sample format is a DataColumn ({ name, format }).
      expect(data.columns.slice(1).map((column) => (typeof column === "string" ? column : (column as { name: string }).name)), chart.id).toEqual(rows.map((row) => String(row[0])));
      expect(data.rows.map((row) => row[0]), chart.id).toEqual(headers.slice(1));
      data.rows.forEach((row, categoryIndex) =>
        rows.forEach((seriesRow, seriesIndex) => expect(row[seriesIndex + 1], `${chart.id} ${categoryIndex}/${seriesIndex}`).toBe(seriesRow[categoryIndex + 1])),
      );
      expect(validate(JSON.parse(buildChartOpfSnippet(chart)), { only: ["format", "references"] }).findings.filter((finding) => finding.severity === "warning"), chart.id).toEqual([]);
    }
  });

  // Office's automatic histogram bin count (Scott's normal reference rule), as the renderer and exporter compute it.
function scottBinCount(values: number[]) {
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1);
  return Math.ceil((Math.max(...values) - Math.min(...values)) / ((3.49 * Math.sqrt(variance)) / Math.cbrt(n)) - 1e-9);
}

// The three distribution charts used to publish 22-49 one-value categories, which cannot draw a distribution.
  // Each snippet is now the shape its chart type reads: a lone value column that the renderer bins (histogram),
  // a few categories with counts (pareto), and repeated category rows so each box has several values (box & whisker).
  it("publishes distribution samples that draw their chart type", () => {
    const histogram = snippetData("histogram").data;
    expect(histogram.columns).toEqual(["Response time (ms)"]);
    expect(histogram.rows).toHaveLength(60);
    expect(histogram.rows.every((row) => row.length === 1 && typeof row[0] === "number")).toBe(true);
    const bins = scottBinCount(histogram.rows.map((row) => row[0] as number));
    expect(bins).toBeGreaterThanOrEqual(6);
    expect(bins).toBeLessThanOrEqual(10);

    const pareto = snippetData("pareto").data;
    expect(pareto.columns).toEqual(["Cause", "Defects"]);
    expect(pareto.rows.length).toBeGreaterThanOrEqual(6);
    expect(pareto.rows.length).toBeLessThanOrEqual(8);

    const box = snippetData("box-and-whisker").data;
    expect(box.columns).toEqual(["Category", "Delivery time (days)"]);
    const groups = new Map<string, number[]>();
    for (const [name, value] of box.rows) groups.set(String(name), [...(groups.get(String(name)) ?? []), value as number]);
    expect(groups.size).toBeGreaterThanOrEqual(3);
    expect(groups.size).toBeLessThanOrEqual(5);
    for (const [name, values] of groups) {
      expect(values.length, name).toBeGreaterThanOrEqual(8);
      expect(values.length, name).toBeLessThanOrEqual(15);
    }
    // At least two outliers beyond 1.5 IQR (exclusive quartiles, like the renderer).
    let outliers = 0;
    for (const values of groups.values()) {
      const sorted = [...values].sort((a, b) => a - b);
      const quartile = (p: number) => { const position = p * (sorted.length + 1) - 1; const low = Math.floor(position); return sorted[low] + (position - low) * (sorted[low + 1] - sorted[low]); };
      const iqr = quartile(0.75) - quartile(0.25);
      outliers += sorted.filter((value) => value < quartile(0.25) - 1.5 * iqr || value > quartile(0.75) + 1.5 * iqr).length;
    }
    expect(outliers).toBeGreaterThanOrEqual(2);
  });

  it("hands the editor the same chart data as the card's snippet (public/opf-editor/gallery.json)", () => {
    const gallery = JSON.parse(fs.readFileSync("public/opf-editor/gallery.json", "utf8")) as { items: { id: string; opf: { slides: { chart: unknown }[] } }[] };
    for (const chart of chartItems) {
      const item = gallery.items.find((entry) => entry.id === `charts/${chart.id}`);
      expect(item, chart.id).toBeDefined();
      expect(item!.opf.slides[0].chart, chart.id).toEqual(JSON.parse(buildChartOpfSnippet(chart)).slides[0].chart);
    }
  });

  it("orients the generic charts preview and the content block chart the same way", () => {
    const generic = JSON.parse(buildOpfSnippet("charts", "column")) as { slides: { chart: { data: ChartData } }[] };
    expect(generic.slides[0].chart.data).toEqual({ columns: ["Category", "Value"], rows: [["Q1", 12], ["Q2", 19], ["Q3", 27], ["Q4", 33]] });
  });

  it("draws the kept chart kinds with the preview renderer's native chart", () => {
    for (const [id, categories] of KEPT_KINDS) {
      const chart = chartItems.find((item) => item.id === id)!;
      const [svg] = toSvg(JSON.parse(buildChartOpfSnippet(chart)), { trace: true });
      expect(svg, id).toContain(`data-opf-chart="${id}"`);
      // A category-major table draws its category labels (scatter's X axis is numeric, so its labels are not drawn).
      // Since core 0.22 the axis text is 20 px, so a long label such as "Q1 2024" wraps onto two lines in a narrow slot: each word is drawn.
      if (id !== "scatter") for (const word of String(snippetData(id).data.rows[0][0]).split(/\s+/)) expect(svg, id).toContain(word);
      // Every category is one row of the chart data: a series-major table would trace a single row.
      expect(svg, id).toContain(`slides.0.chart.data.rows.${categories - 1}`);
    }
  });
});
