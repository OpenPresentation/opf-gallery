import { galleryBrand as site } from "./gallery-site.mjs";
/** Public base URL of the media route; data/*.json carries absolute URLs below it. */
export const MEDIA_BASE_URL = `${site.origin}/media/`;

const MAX_KEY_LENGTH = 512;

/** Keys that embed a content hash (`<name>.<12 hex>.<ext>`) never change, so they are cached as immutable. */
const CONTENT_ADDRESSED_KEY = /\.[0-9a-f]{12}\.[a-z0-9]+$/;

export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
/** Any other key may be replaced, so browsers and the CDN revalidate it within the hour. */
export const MUTABLE_CACHE_CONTROL = "public, max-age=3600, must-revalidate";

export const SVG_CONTENT_SECURITY_POLICY = "default-src 'none'; style-src 'unsafe-inline'";

/**
 * Validates and decodes the object key from a request path. Returns null for anything that is not a plain object key:
 * the empty key (directory listings are disabled), a trailing slash, dot segments, backslashes, control characters.
 */
export function mediaKeyFromPathname(pathname: string): string | null {
  if (!pathname.startsWith("/media/")) return null;
  let key: string;
  try {
    key = decodeURIComponent(pathname.slice("/media/".length));
  } catch {
    return null;
  }
  if (key === "" || key.length > MAX_KEY_LENGTH || key.endsWith("/") || key.includes("\\")) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(key)) return null;
  if (key.split("/").some((segment) => segment === "" || segment === "." || segment === "..")) return null;
  return key;
}

function etagMatches(header: string, etag: string): boolean {
  if (header.trim() === "*") return true;
  const weak = (value: string) => value.trim().replace(/^W\//, "");
  return header.split(",").some((candidate) => weak(candidate) === weak(etag));
}

function notFound(): Response {
  return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=60" } });
}

/** Serve the manifest-backed media files shipped in the Worker's static assets. */
export async function serveMedia(request: Request, assets: { fetch(request: Request): Promise<Response> }): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const key = mediaKeyFromPathname(new URL(request.url).pathname);
  if (!key) return notFound();
  const response = await assets.fetch(request);
  if (response.status === 404) return notFound();
  if (![200, 206, 304].includes(response.status)) return response;

  const headers = new Headers(response.headers);
  headers.set("Cache-Control", CONTENT_ADDRESSED_KEY.test(key) ? IMMUTABLE_CACHE_CONTROL : MUTABLE_CACHE_CONTROL);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Cross-Origin-Resource-Policy", "cross-origin");
  if (key.endsWith(".svg")) {
    headers.set("Content-Security-Policy", SVG_CONTENT_SECURITY_POLICY);
    headers.set("Content-Type", "image/svg+xml");
  }
  const tag = headers.get("etag");
  const conditional = request.headers.get("if-none-match");
  if (response.status === 304 || (conditional && tag && etagMatches(conditional, tag))) {
    if (response.body) await response.body.cancel();
    headers.delete("content-length");
    return new Response(null, { status: 304, headers });
  }
  return new Response(request.method === "HEAD" ? null : response.body, { status: response.status, headers });
}
