// Server-only catalog API payloads. Items that document a full OPF example
// (content blocks, image treatments) get their snippet here rather than in
// lib/reference-data.ts, which client components import.
import { imageTreatmentApiItems } from "@/lib/image-treatment-snippets";
import { buildContentBlockOpfObject } from "@/lib/opf-snippets";
import { buildCatalogEnvelope, contentBlockItems } from "@/lib/reference-data";

import type { ReferenceDimension } from "@/lib/reference-dimensions";
import { shapeCategories, shapeItems } from "@/lib/shapes";

export function buildCatalogApiBody(dimension: ReferenceDimension) {
  const envelope = buildCatalogEnvelope(dimension);
  if (dimension.slug === "blocks") {
    return { ...envelope, items: contentBlockItems.map((item) => ({ ...item, opfSnippet: buildContentBlockOpfObject(item) })) };
  }
  if (dimension.slug === "image-treatments") return { ...envelope, items: imageTreatmentApiItems() };
  if (dimension.slug === "shapes") return {
    ...envelope,
    count: shapeItems.length,
    categories: shapeCategories.map(({ id, title, shapes }) => ({ id, title, shapes: shapes.map((shape) => shape.name) })),
    items: shapeItems.map((shape) => ({
      id: shape.name, name: shape.name, category: shape.category, keywords: shape.keywords,
      aspectRatio: shape.aspect, adjust: shape.adjust, page: `${envelope.routes.web}/${shape.name}`,
    })),
  };
  return envelope;
}
