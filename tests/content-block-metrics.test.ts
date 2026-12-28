import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf/validator";
import { buildContentBlockOpfObject, type ContentBlockSnippetInput } from "@/lib/opf-snippets";
import { contentBlockItems } from "@/lib/reference-data";

type Payload = Record<string, any>;
const flat = (payload: Payload): Payload[] => [payload, ...((payload.blocks ?? []) as Payload[]).flatMap(flat)];
const expected = {
  "market-opportunity": [
    { value: "$48B", label: "TAM" }, { value: "$6B", label: "SAM" }, { value: "$420M", label: "beachhead" },
  ],
  "kpi-dashboard": [
    { value: "+18%", label: "ARR" }, { value: "121%", label: "NRR" }, { value: "-9%", label: "CAC" }, { value: "74%", label: "GM" },
  ],
  "financial-snapshot": [
    { value: "+22%", label: "Revenue" }, { value: "68%", label: "Gross margin" }, { value: "$410K", label: "Burn" }, { value: "19 mo", label: "Runway" },
  ],
  "traction-metrics": [
    { value: "42K", label: "active users" }, { value: "88%", label: "retention" }, { value: "$1.2M", label: "ARR" }, { value: "3.4x", label: "usage" },
  ],
};
const item = (slug: string) => contentBlockItems.find(block => block.slug === slug)!;
const metrics = (slide: Payload) => flat(slide).filter(payload => payload.metric !== undefined).map(payload => payload.metric);

describe("content-block metric text", () => {
  for (const [slug, pairs] of Object.entries(expected)) {
    it(`preserves every ${slug} value and label in authored metric order`, () => {
      const doc = buildContentBlockOpfObject(item(slug)) as Payload;
      expect(metrics(doc.slides[0])).toEqual(pairs);
      item(slug).opf.slides[0].metrics!.forEach((source, index) => {
        const pair = pairs[index];
        expect([`${pair.label} ${pair.value}`, `${pair.value} ${pair.label}`]).toContain(source);
      });
    });
  }

  it("leaves whitespace, nonnumeric and ambiguous source strings exact", () => {
    const source = structuredClone(item("market-opportunity"));
    for (const metric of ["  Revenue +22%", "Revenue  +22%", "Revenue\t+22%", "Revenue\r\n+22%", "Revenue\u00a0+22%", "No numbers here", "98%", "Q3 growth", "2026 Revenue 68%", "Revenue +22% versus 20%", "Revenue 22 USD"]) {
      source.opf.slides[0].metrics = [metric];
      expect(metrics((buildContentBlockOpfObject(source) as Payload).slides[0]), JSON.stringify(metric)).toEqual([metric]);
    }
  });

  it("allocates a KPI row above the financial chart", () => {
    const slide = (buildContentBlockOpfObject(item("financial-snapshot")) as Payload).slides[0];
    expect(slide.composition).toEqual({ mode: "column", weights: [1, 2] });
    expect(slide.blocks[0].composition).toEqual({ mode: "row" });
    expect(slide.blocks[0].blocks.map((payload: Payload) => payload.metric)).toEqual(expected["financial-snapshot"]);
    expect(slide.blocks[1].chart).toEqual({ type: "line", data: { columns: ["Category", "Example"], rows: [["Current", 12], ["Next", 19], ["Target", 27]] } });
  });

  it("keeps bullets, KPI group, chart and table ordered with one weight per payload", () => {
    const source: ContentBlockSnippetInput = structuredClone(item("financial-snapshot"));
    source.opf.slides[0].bullets = ["Plan beats forecast", "Burn flat"];
    source.opf.slides[0].table = { headers: ["A", "B"], rows: [["1", "2"]] };
    const doc = buildContentBlockOpfObject(source) as Payload;
    expect(doc.slides[0].blocks.map((payload: Payload) => Object.keys(payload).find(key => key !== "composition"))).toEqual(["list", "blocks", "chart", "table"]);
    expect(doc.slides[0].composition).toEqual({ mode: "column", weights: [1, 1, 2, 1] });
    expect(doc.slides[0].blocks[0].list).toEqual(source.opf.slides[0].bullets);
    expect(doc.slides[0].blocks[3].table).toEqual({ columns: ["A", "B"], rows: [["1", "2"]] });
    expect(validate(doc, { only: ["format"] }).valid).toBe(true);
  });

  it("resolves content-block narratives offline without changing their selected IDs", () => {
    for (const source of contentBlockItems) {
      const doc = buildContentBlockOpfObject(source) as Payload;
      expect(doc.narrative, source.slug).toBe(source.references.narrativeSlug);
      expect(validate(doc, { only: ["format", "references", "policy"] }).findings.filter(d => d.path === "/narrative"), source.slug).toEqual([]);
    }
  });

  it("keeps catalog inputs, document metadata and repeat generation unchanged", () => {
    const snapshot = JSON.stringify(contentBlockItems);
    for (const source of contentBlockItems) {
      const doc = buildContentBlockOpfObject(source) as Payload;
      expect(validate(doc, { only: ["format"] }).findings.filter((finding) => finding.severity === "error"), source.slug).toEqual([]);
      expect(buildContentBlockOpfObject(source), source.slug).toEqual(doc);
      expect(doc.name).toBe(source.name); expect(doc.description).toBe(source.description);
      expect(doc.takeaway).toBe(source.opf.purpose); expect(doc.tone).toBe(source.tone);
      expect(doc.keywords).toEqual(["content-block", `gallery:blocks/${source.slug}`]);
      source.opf.slides.forEach((slide, index) => expect(metrics(doc.slides[index])).toHaveLength(slide.metrics?.length ?? 0));
    }
    expect(JSON.stringify(contentBlockItems)).toBe(snapshot);
  });
});
