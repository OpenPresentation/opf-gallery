// Ported from app/registry.json/route.ts (D-59).
import { REGISTRY_HEADERS, buildRegistryIndex } from "@/lib/registry";

export const prerender = true;

export const GET = (): Response => Response.json(buildRegistryIndex(), { headers: REGISTRY_HEADERS });
