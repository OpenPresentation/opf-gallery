// Ported from app/api/layout-previews/[slug]/route.ts (D-59): `/api/layout-previews/<id>.html` (text/html) and
// `<id>.json`, prerendered. The Worker maps `/api/layout-previews/<id>` to the JSON file (as the route handler did; its
// `?format=` switch never applied to a force-static route) and answers an unknown id with the JSON 404 listing the ids
// (cloudflare/worker.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { layoutPreviewIndex, getLayoutPreview } from "@openpresentation/gallery/previews";
import { API_HEADERS } from "@/cloudflare/route-headers";

export const prerender = true;

interface PreviewItem {
  id: string;
  html: string;
  bytes: number;
}

const items: PreviewItem[] = layoutPreviewIndex.records.map((record) => ({
  id: record.id,
  html: getLayoutPreview(record.id) ?? "",
  bytes: record.bytes,
}));

const previewBySlug = new Map(items.map((item) => [item.id, item] as const));

export const getStaticPaths = (() =>
  items.flatMap((item) => [{ params: { slug: `${item.id}.html` } }, { params: { slug: `${item.id}.json` } }])) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const param = params.slug ?? "";
  const extension = param.endsWith(".html") ? "html" : "json";
  const item = previewBySlug.get(param.replace(/\.(html|json)$/, ""));
  if (!item) return new Response(null, { status: 404 });
  if (extension === "html") {
    return new Response(item.html, { headers: { ...API_HEADERS, "Content-Type": "text/html; charset=utf-8" } });
  }
  return Response.json(item, { headers: API_HEADERS });
};
