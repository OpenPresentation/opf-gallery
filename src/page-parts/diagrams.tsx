// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { Workflow } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { DiagramPreview } from "@/components/diagram-preview";
import { SlideCard } from "@/components/slide-card";
import { getDiagramLayouts } from "@/lib/diagram-layouts";
import { diagramSyntaxLabel } from "@/lib/diagram-content";
import { SITE_URL, diagramBestPractices, diagramItems } from "@/lib/reference-data";

export const STYLING = [
  {
    title: "Node fills",
    body: "Tints of the first accent of the slide's color scheme, in the slide variant's order, mixed over the surface the diagram sits on: its card, else the slide background.",
  },
  {
    title: "Data series",
    body: "Pie slices, sections, branches and series take the chart series palette: the color scheme's accents in the variant's order, as the slide's charts do.",
  },
  {
    title: "Text",
    body: "Labels use the font scheme's body font, code-like labels its code font, and keep 4.5:1 contrast against their fill.",
  },
  {
    title: "Dark slides",
    body: "A dark background, a dark variant or a color map redraws the same source from the dark surface, with no change to the diagram.",
  },
];
