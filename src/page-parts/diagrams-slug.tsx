import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { DiagramPreview } from "@/components/diagram-preview";
import { getDiagramLayouts } from "@/lib/diagram-layouts";
import { buildOgImageMetadata } from "@/lib/og";
import { buildDiagramMarkdownSnippet, buildDiagramOpfSnippet } from "@/lib/opf-snippets";
import { diagramSyntaxLabel, diagramSourceHint, diagramFenceHint } from "@/lib/diagram-content";
import { SITE_URL, diagramItems, getDiagramBySlug, type DiagramItem } from "@/lib/reference-data";

export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
export function buildDiagramJsonLd(diagram: DiagramItem) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: diagram.name,
    description: diagram.description,
    termCode: diagram.id,
    url: `${SITE_URL}/diagrams/${diagram.id}`,
    image: `${SITE_URL}/diagram-previews/${diagram.id}.svg`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Diagrams`,
      url: `${SITE_URL}/diagrams`,
    },
    additionalProperty: [
      { "@type": "PropertyValue", name: "Source syntax", value: diagram.syntax },
      { "@type": "PropertyValue", name: "Diagram family", value: diagram.family },
      { "@type": "PropertyValue", name: "OPF content kind", value: "diagram" },
    ],
  };
}
