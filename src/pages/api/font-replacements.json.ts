// Ported from app/api/font-replacements.json/route.ts (D-59).
import { buildFontReplacementsEnvelope } from "@/lib/font-replacements";
import { FONT_REPLACEMENTS_HEADERS } from "@/cloudflare/route-headers";

export const prerender = true;

export const GET = (): Response => Response.json(buildFontReplacementsEnvelope(), { headers: FONT_REPLACEMENTS_HEADERS });
