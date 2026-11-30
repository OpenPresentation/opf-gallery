// Ported from app/api/layout-previews.json/route.ts (D-59).
import { layoutPreviewIndex, getLayoutPreview } from "@openpresentation/gallery/previews";
import { API_HEADERS } from "@/cloudflare/route-headers";

export const prerender = true;

const envelope = {
  category: "layout-previews",
  description: layoutPreviewIndex.description,
  version: layoutPreviewIndex.version,
  source: {
    name: "https://github.com/OpenPresentation/opf/tree/main/packages/gallery",
    package: "@openpresentation/gallery",
    subpath: "previews",
    path: "previews/layouts",
    schema: layoutPreviewIndex.$schema,
  },
  count: layoutPreviewIndex.records.length,
  items: layoutPreviewIndex.records.map((record) => ({
    id: record.id,
    html: getLayoutPreview(record.id) ?? "",
    bytes: record.bytes,
  })),
};

export const GET = (): Response => Response.json(envelope, { headers: API_HEADERS });
