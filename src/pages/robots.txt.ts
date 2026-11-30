// Was app/robots.ts (D-59). Same text (lib/sitemap.ts).
import { renderRobots } from "@/lib/sitemap";
import { METADATA_ROUTE_CACHE } from "@/cloudflare/route-headers";

export const prerender = true;

export const GET = (): Response =>
  new Response(renderRobots(), { headers: { "Content-Type": "text/plain", "Cache-Control": METADATA_ROUTE_CACHE } });
