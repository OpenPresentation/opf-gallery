// Shared server-side discovery: presentation pages include package catalog kinds and engine vocabulary.
// Keep this separate from reference-data, which client components import without catalog loaders.
import { catalogDimensions, OPF_SCHEMA_URL } from "@/lib/reference-data";
import { iconSets, iconSetsDescription, shapeReferenceItems } from "@/lib/browser-reference-data";

export const referenceDimensions = [
  ...catalogDimensions,
  {
    slug: "icons", name: "Icons", description: iconSetsDescription,
    pagePath: "/icons", apiPath: "/api/icons.json",
    opfSchemaName: "icon", opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/IconReference`,
    category: "icons",
    items: iconSets.map((set) => ({ ...set, description: set.summary, tags: [set.id, set.license] })),
  },
  {
    slug: "shapes", name: "Shapes",
    description: "PowerPoint's preset shapes as OPF shape blocks, with default frames and adjust values from the engine.",
    pagePath: "/shapes", apiPath: "/api/shapes.json",
    opfSchemaName: "shape", opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/ShapePreset`,
    category: "shapes", items: shapeReferenceItems,
  },
] as const;

export type ReferenceDimension = (typeof referenceDimensions)[number];

export function getReferenceDimensionByEndpoint(endpoint: string) {
  if (!endpoint.endsWith(".json")) return undefined;
  return referenceDimensions.find((dimension) => dimension.slug === endpoint.slice(0, -5));
}
