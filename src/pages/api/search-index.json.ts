// Ported from app/api/search-index.json/route.ts (D-59).
import { buildSearchIndex } from "@/lib/search-index";
import { SEARCH_INDEX_HEADERS } from "@/cloudflare/route-headers";

export const prerender = true;

export const GET = (): Response => Response.json(buildSearchIndex(), { headers: SEARCH_INDEX_HEADERS });
