// Was app/sitemap.ts (D-59). Same entries, same XML (lib/sitemap.ts).
import { renderSitemap } from "@/lib/sitemap";
import { METADATA_ROUTE_CACHE } from "@/cloudflare/route-headers";

export const prerender = true;

export const GET = (): Response =>
  new Response(renderSitemap(), { headers: { "Content-Type": "application/xml", "Cache-Control": METADATA_ROUTE_CACHE } });
