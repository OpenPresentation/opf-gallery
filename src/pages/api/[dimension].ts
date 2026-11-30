// Ported from app/api/[dimension]/route.ts (D-59): one presentation envelope per gallery dimension, prerendered to
// /api/<dimension>.json. The Worker serves the files with these headers, answers the renamed endpoints
// (/api/colors.json, /api/typography.json, /api/social-platforms.json) with their 308, and an unknown endpoint with the
// JSON 404 (cloudflare/route-headers.ts, cloudflare/site-rules.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { referenceDimensions, getReferenceDimensionByEndpoint } from "@/lib/reference-dimensions";
import { buildCatalogApiBody } from "@/lib/catalog-api";
import { buildFontSchemesApiBlock } from "@/lib/font-replacements";
import { API_HEADERS, apiDimensionLink } from "@/cloudflare/route-headers";

export const prerender = true;

export const getStaticPaths = (() =>
  referenceDimensions.map((dimension) => ({ params: { dimension: `${dimension.slug}.json` } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const dimension = getReferenceDimensionByEndpoint(params.dimension ?? "");
  if (!dimension) return new Response(null, { status: 404 });

  const body = buildCatalogApiBody(dimension);
  const headers = { ...API_HEADERS, Link: apiDimensionLink(dimension.slug, dimension.pagePath) };

  // Additive: the open replacement font per scheme role. Scheme records themselves are unchanged.
  if (dimension.slug === "font-schemes") {
    return Response.json(
      { ...body, fontReplacements: buildFontSchemesApiBlock([...dimension.items, ...dimension.legacyItems]) },
      { headers },
    );
  }

  return Response.json(body, { headers });
};
