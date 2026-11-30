// CF-02: the Accept: application/json catalog negotiation of the Worker (see worker.ts). Kept free of the
// Astro bundle so tests/cloudflare-negotiation.test.ts can run it without a Workers build.
import {
  CATALOG_ID_PATTERN,
  CATALOG_KIND_PATTERN,
  JSON_ACCEPT_PATTERN,
  OPF_CATALOG_CACHE_CONTROL,
  OPF_CATALOG_CORS_HEADERS,
} from "../lib/opf-catalog-routes.ts";

const acceptsJson = new RegExp(`^(?:${JSON_ACCEPT_PATTERN})$`);
const catalogPath = new RegExp(`^/(${CATALOG_KIND_PATTERN})(?:/(${CATALOG_ID_PATTERN}))?$`);

/**
 * @param {Request} request
 * @param {{ ASSETS: { fetch(request: Request): Promise<Response> } }} env
 * @returns {Promise<Response | undefined>} the catalog JSON, or undefined when the request is not (or cannot be) negotiated.
 */
export async function negotiateCatalogJson(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return undefined;

  const accept = request.headers.get("accept");
  if (!accept || !acceptsJson.test(accept)) return undefined;

  const url = new URL(request.url);
  const match = catalogPath.exec(url.pathname);
  if (!match) return undefined;

  const [, kind, id] = match;
  const assetUrl = new URL(`/${kind}/${id ?? "index"}.json`, url);
  const response = await env.ASSETS.fetch(new Request(assetUrl, request));

  // A missing record falls through to the rest of the Worker, which answers the normal 404 page.
  if (response.status !== 200 && response.status !== 304) return undefined;

  const headers = new Headers(response.headers);
  for (const { key, value } of OPF_CATALOG_CORS_HEADERS) headers.set(key, value);
  // The catalog cache policy of the .json files, as live sends it on the negotiated JSON; the header rule of the .json
  // path does not match the negotiated path, and the asset layer's own default must not leak through.
  headers.set("Cache-Control", OPF_CATALOG_CACHE_CONTROL);
  headers.append("Vary", "Accept");

  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

