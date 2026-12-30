// An icon as a file of its own: /icon-sets/lucide/rocket.svg. The set files hold the paths, so the Worker draws it on request:
// 20,000 more files would pass the limit of a Worker's static assets.
import type { APIRoute } from "astro";
import { LIBRARY_HEADERS } from "@/cloudflare/route-headers";
import { iconFile, readIcon } from "@/lib/icon-file";
import { iconSets } from "@/lib/browser-reference-data";
import { SVG_CONTENT_SECURITY_POLICY } from "@/lib/media";
import { readSiteFile } from "@/lib/site-files";

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  const set = iconSets.find(({ id }) => id === params.set);
  const text = set && (await readSiteFile(set.file, url.origin));
  const icon = text ? readIcon(text, params.icon ?? "") : undefined;
  if (!icon) return new Response(null, { status: 404 });
  return new Response(iconFile(icon), { headers: { ...LIBRARY_HEADERS, "Content-Type": "image/svg+xml", "Content-Security-Policy": SVG_CONTENT_SECURITY_POLICY } });
};
