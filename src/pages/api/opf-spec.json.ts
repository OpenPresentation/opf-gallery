// Ported from app/api/opf-spec.json/route.ts (D-59).
import reference from "@/data/opf-spec.json";
import { OPF_SPEC_HEADERS } from "@/cloudflare/route-headers";

export const prerender = true;

export const GET = (): Response => Response.json(reference, { headers: OPF_SPEC_HEADERS });
