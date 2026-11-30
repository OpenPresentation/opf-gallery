import type { DiagramItem, DiagramSyntax } from "@/lib/reference-data";

const LABELS: Record<DiagramSyntax, string> = { mermaid: "Mermaid", dot: "Graphviz DOT", plantuml: "PlantUML" };
export const diagramSyntaxLabel = (syntax: DiagramSyntax) => LABELS[syntax];

/** Source selection depends only on the document's explicit syntax, never its title or labels. */
export function diagramPayload(diagram: Pick<DiagramItem, "source" | "syntax" | "alt">) {
  return { source: diagram.source, syntax: diagram.syntax, alt: diagram.alt };
}

export function diagramSourceHint(diagram: Pick<DiagramItem, "syntax" | "family">): string {
  if (diagram.syntax === "dot") return "Write one graph or digraph. OPF reads a bounded DOT subset and adapts it to the shared layered flowchart renderer; it does not run Graphviz or reproduce its pixels.";
  if (diagram.syntax === "plantuml") return "Write one diagram from @startuml to @enduml. OPF reads selected PlantUML constructs and adapts them to the shared renderer; it does not run PlantUML, a JVM or preprocessing.";
  return `The first word of the source, ${diagram.family}, names the Mermaid family; the rest follows that family's syntax.`;
}

export const diagramFenceHint = (syntax: DiagramSyntax) => `A ${syntax} fence carries ${diagramSyntaxLabel(syntax)} source; alt is its text alternative.`;
