// Shared server-side discovery: presentation pages include package catalog kinds and engine vocabulary.
// Keep this separate from reference-data, which client components import without catalog loaders.
import { catalogDimensions, OPF_SCHEMA_URL } from "@/lib/reference-data";
import { stockGraphics, stockPhotos } from "@/lib/stock-items";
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
  {
    slug: "photos", name: "Photos",
    description: "Free stock photos for slides, CC0 or public domain, with alt text, focal points and the space they leave for a title. File keys are served under /media/.",
    pagePath: "/photos", apiPath: "/api/photos.json",
    opfSchemaName: "image", opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/ImagePayload`,
    category: "photos", items: stockPhotos,
  },
  {
    slug: "graphics", name: "Graphics",
    description: "Free SVG designs and slide backgrounds (CC0). In `svg`, a color is a token such as {accent1}: replace it with that color of the deck's color scheme.",
    pagePath: "/graphics", apiPath: "/api/graphics.json",
    opfSchemaName: "image", opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/ImagePayload`,
    category: "graphics", items: stockGraphics,
  },
] as const;

export type ReferenceDimension = (typeof referenceDimensions)[number];

export function getReferenceDimensionByEndpoint(endpoint: string) {
  if (!endpoint.endsWith(".json")) return undefined;
  return referenceDimensions.find((dimension) => dimension.slug === endpoint.slice(0, -5));
}
