// Shared server-side discovery: presentation pages include package catalog kinds and engine vocabulary.
// Keep this separate from reference-data, which client components import without catalog loaders.
import { catalogDimensions, getCatalogItemRouteSlug, OPF_SCHEMA_URL } from "@/lib/reference-data";
import { graphicPath, stockGraphics, stockPhotos, type StockGraphic } from "@/lib/stock-items";
import { librariesOf, libraryIndexPath, pictureGalleries } from "@/lib/libraries";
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
    description: "Free SVG designs and slide backgrounds (CC0). `svg` is drawn for light slides and `darkSvg` for dark ones. In both, a color is a token such as {accent1}: replace it with that color of the deck's color scheme. The first shape of a background holds the slide's background color. An item of kind `background` has its page under /backgrounds.",
    pagePath: "/graphics", apiPath: "/api/graphics.json",
    opfSchemaName: "image", opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/ImagePayload`,
    category: "graphics", items: stockGraphics,
  },
  ...pictureGalleries.map((gallery) => ({
    slug: gallery.slug as "maps" | "flags" | "logos" | "illustrations" | "stickers", name: gallery.name,
    description: `${gallery.description} Each item is a library: \`file\` lists its pictures, and a picture is served at /libraries/<library>/<id>.svg.`,
    pagePath: `/${gallery.slug}`, apiPath: `/api/${gallery.slug}.json`,
    opfSchemaName: "image", opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/ImagePayload`,
    category: gallery.slug,
    items: librariesOf(gallery).map((library) => ({ ...library, description: library.summary, file: libraryIndexPath(library.id), tags: [gallery.noun, library.author] })),
  })),
] as const;

export type ReferenceDimension = (typeof referenceDimensions)[number];

/** The page of an item: under its dimension's page, except the ready-made backgrounds of `graphics`. */
export function getReferenceItemPath(dimension: ReferenceDimension, item: { id?: string; slug?: string }): string {
  return dimension.slug === "graphics" ? graphicPath(item as StockGraphic) : `${dimension.pagePath}/${getCatalogItemRouteSlug(item)}`;
}

export function getReferenceDimensionByEndpoint(endpoint: string) {
  if (!endpoint.endsWith(".json")) return undefined;
  return referenceDimensions.find((dimension) => dimension.slug === endpoint.slice(0, -5));
}
