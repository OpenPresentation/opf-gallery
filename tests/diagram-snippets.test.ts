import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import { fromMarkdown } from "@openpresentation/opf/markdown";
import { diagramItems } from "@/lib/reference-data";
import { buildDiagramMarkdownSnippet, buildDiagramOpfSnippet } from "@/lib/opf-snippets";

// These are real runtime gates for the installed packages. They deliberately require the genuine language-capable release;
// the published033 install rejects the four DOT/PlantUML cases. Do not skip, mock validation or relabel that as acceptance.
describe("diagram snippet runtime", () => {
  it.each(diagramItems)("$id validates and round trips its selected source syntax", (item) => {
    const document = JSON.parse(buildDiagramOpfSnippet(item));
    expect(validate(document).findings.filter((finding) => finding.severity === "error"), item.id).toEqual([]);
    expect(document.slides[0].diagram).toEqual({ source: item.source, syntax: item.syntax, alt: item.alt });
    const markdown = buildDiagramMarkdownSnippet(item);
    expect(markdown).toContain("```" + item.syntax + " alt=");
    const parsed = fromMarkdown(markdown);
    expect(parsed.valid, item.id).toBe(true);
    const payload = parsed.presentation?.slides?.[0]?.diagram as { source?: string; syntax?: string; alt?: string };
    expect(payload.source).toBe(item.source);
    expect(payload.alt).toBe(item.alt);
    expect(payload.syntax ?? "mermaid").toBe(item.syntax);
  });
});
