import { readFileSync } from "node:fs";
import { apiContext } from "./helpers/astro";
import { describe, expect, it } from "vitest";
import { GET } from "@/src/pages/api/[dimension]";
import { diagramItems } from "@/lib/reference-data";
import { diagramPayload, diagramSyntaxLabel, diagramSourceHint, diagramFenceHint } from "@/lib/diagram-content";
import { buildSearchIndex } from "@/lib/search-index";

const legacyIds = ["flowchart", "sequence", "state", "entity-relationship", "mindmap", "timeline", "user-journey", "gantt", "pie", "quadrant", "sankey", "kanban", "ishikawa", "architecture"];
const additions = ["dot-pipeline", "dot-states", "plantuml-sequence", "plantuml-activity"];

describe("diagram source content", () => {
  it("preserves all fourteen stable IDs and adds four independently identified samples", () => {
    expect(diagramItems.map((item) => item.id)).toEqual([...legacyIds, ...additions]);
    expect(new Set(diagramItems.map((item) => item.id)).size).toBe(18);
    expect(diagramItems.filter((item) => item.syntax === "mermaid").map((item) => item.id)).toEqual(legacyIds);
    expect(new Set(diagramItems.map((item) => item.syntax))).toEqual(new Set(["mermaid", "dot", "plantuml"]));
  });

  it.each(diagramItems)("$id carries explicit syntax, unchanged source and meaningful alt", (item) => {
    expect(diagramPayload(item)).toEqual({ source: item.source, syntax: item.syntax, alt: item.alt });
    expect(diagramPayload({ ...item, name: "A different title", family: "another-label" } as typeof item)).toEqual(diagramPayload(item));
    expect(item.description.length).toBeGreaterThan(30);
    expect(item.alt.length).toBeGreaterThan(20);
    expect(diagramSyntaxLabel(item.syntax)).toBeTruthy();
    expect(diagramFenceHint(item.syntax)).toContain(`A ${item.syntax} fence`);
    if (item.syntax === "mermaid") expect(item.source.split(/\s/)[0]).toBe(item.family);
    if (item.syntax === "dot") { expect(item.source).toMatch(/^digraph /); expect(diagramSourceHint(item)).toContain("bounded DOT subset"); }
    if (item.syntax === "plantuml") { expect(item.source).toMatch(/^@startuml\n[\s\S]*\n@enduml$/); expect(diagramSourceHint(item)).toContain("does not run PlantUML"); }
  });

  it("allows different samples and languages to share the flowchart renderer", () => {
    const flowcharts = diagramItems.filter((item) => additions.includes(item.id) && item.family === "flowchart");
    expect(flowcharts.map((item) => item.id)).toEqual(["dot-pipeline", "dot-states", "plantuml-activity"]);
    expect(new Set(flowcharts.map((item) => item.syntax)).size).toBe(2);
  });

  it("keeps the how-to DOT JSON and PlantUML fence tied to the canonical gallery samples", () => {
    const article = readFileSync("content/how-to/add-a-diagram-to-a-slide.md", "utf8");
    const documents = [...article.matchAll(/^```json\r?\n([\s\S]*?)^```/gm)].map((match) => JSON.parse(match[1]));
    const dot = documents.find((document) => document.slides?.[0]?.diagram?.syntax === "dot");
    const pipeline = diagramItems.find((item) => item.id === "dot-pipeline")!;
    expect(dot.slides[0].diagram).toEqual(diagramPayload(pipeline));
    expect(article).toContain("```plantuml alt=");
    expect(article).toContain(diagramItems.find((item) => item.id === "plantuml-activity")!.source);
    expect(article).toContain("bounded DOT and PlantUML subsets");
    expect(article).toContain("SVG picture with a PNG fallback");
  });

  it("exposes source syntax through the existing API envelope and shared discovery", async () => {
    const response = await GET(apiContext("https://opf.gallery/api/diagrams.json", { dimension: "diagrams.json" }));
    const body = await response.json();
    expect(body).toMatchObject({ version: "1.0", dimension: "diagrams" });
    expect(body.items.map((item: { id: string; syntax: string }) => [item.id, item.syntax])).toEqual(diagramItems.map((item) => [item.id, item.syntax]));
    const hrefs = new Set(buildSearchIndex().records.map((record) => record.href));
    for (const id of additions) expect(hrefs.has(`/diagrams/${id}`)).toBe(true);
  });
});
