import { SITE_NAME } from "../lib/gallery-site.mjs";
// Response headers and not-found bodies of the prerendered endpoints.
//
// The JSON and text endpoints (src/pages/api, src/pages/registry, llms.txt, robots.txt, sitemap.xml) are written to files
// at build time, and a static file loses the headers its endpoint returned. The Worker puts them back from this table, so
// every endpoint answers with the headers the Next.js route handlers sent (Content-Type, Cache-Control, CORS, nosniff,
// Link). The endpoints import the same constants, so `astro dev` answers identically. Kept free of the catalog data:
// the two path tables are checked against lib/ by tests/worker-routing.test.ts.
import { SVG_CONTENT_SECURITY_POLICY } from "../lib/media";
import { OPF_CATALOG_KINDS, SITE_URL } from "../lib/opf-catalog.mjs";

export const API_HEADERS = {
  "Cache-Control": "public, max-age=3600",
  "X-Content-Type-Options": "nosniff",
} as const;

export const REGISTRY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  "Access-Control-Allow-Origin": "*",
  "X-Content-Type-Options": "nosniff",
} as const;

export const LLMS_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "public, max-age=120, s-maxage=120, stale-while-revalidate=86400",
  "X-Content-Type-Options": "nosniff",
} as const;

export const SEARCH_INDEX_HEADERS = {
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  "X-Content-Type-Options": "nosniff",
} as const;

export const FONT_REPLACEMENTS_HEADERS = {
  "Cache-Control": "public, max-age=3600",
  "Access-Control-Allow-Origin": "*",
  "X-Content-Type-Options": "nosniff",
} as const;

export const OPF_SPEC_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=3600",
} as const;

/** The picture libraries (public/libraries/): decks and other sites load them, and a library update may replace a file. */
export const LIBRARY_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "X-Content-Type-Options": "nosniff",
} as const;

/** The search over every picture (src/pages/api/pictures.ts), open to any site and agent. */
export const PICTURE_SEARCH_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  "X-Content-Type-Options": "nosniff",
} as const;

/** Next.js metadata routes (robots.ts, sitemap.ts) were served with these. */
export const METADATA_ROUTE_CACHE = "public, max-age=0, must-revalidate";

/** referenceDimensions (lib/reference-dimensions.ts): `/api/<slug>.json` -> the dimension's HTML page. */
export const API_DIMENSION_PAGES: Record<string, string> = {
  layouts: "/layouts",
  "color-schemes": "/colors",
  "font-schemes": "/font-schemes",
  backgrounds: "/backgrounds",
  narratives: "/narratives",
  charts: "/charts",
  themes: "/themes",
  audiences: "/audiences",
  tones: "/tones",
  purposes: "/purposes",
  languages: "/languages",
  socials: "/socials",
  "headers-footers": "/headers-footers",
  blocks: "/blocks",
  "image-treatments": "/image-treatments",
  diagrams: "/diagrams",
  icons: "/icons",
  shapes: "/shapes",
  photos: "/photos",
  graphics: "/graphics",
  motion: "/motion",
  maps: "/maps",
  flags: "/flags",
  logos: "/logos",
  illustrations: "/illustrations",
  stickers: "/stickers",
};

/** Registry categories (lib/registry.ts) -> the HTML page of their dimension. */
export const REGISTRY_CATEGORY_PAGES: Record<string, string> = {
  layouts: "/layouts",
  "color-schemes": "/colors",
  "font-schemes": "/font-schemes",
  backgrounds: "/backgrounds",
  narratives: "/narratives",
  charts: "/charts",
  themes: "/themes",
};

/** The Link header of /api/<dimension>.json: the HTML page, and the OPF catalog index when the dimension is a catalog kind. */
export function apiDimensionLink(dimensionSlug: string, pagePath: string): string {
  const kind = OPF_CATALOG_KINDS.find((entry) => entry.dataFile === dimensionSlug);
  const links = [`<${SITE_URL}${pagePath}>; rel="canonical"`];
  if (kind) links.push(`<${SITE_URL}/${kind.kind}/index.json>; rel="alternate"; type="application/json"; title="OPF catalog index"`);
  return links.join(", ");
}

const JSON_TYPE = { "Content-Type": "application/json" };

/** Headers for a prerendered endpoint file, by request path; undefined for every other path. */
export function prerenderedHeaders(pathname: string): Record<string, string> | undefined {
  if (pathname === "/llms.txt") return { ...LLMS_HEADERS };
  if (pathname === "/robots.txt") return { "Content-Type": "text/plain", "Cache-Control": METADATA_ROUTE_CACHE };
  if (pathname === "/sitemap.xml") return { "Content-Type": "application/xml", "Cache-Control": METADATA_ROUTE_CACHE };
  if (pathname === "/registry.json") return { ...REGISTRY_HEADERS };
  if (pathname.startsWith("/libraries/")) {
    if (pathname === "/libraries/search.txt") return { ...LIBRARY_HEADERS, "Content-Type": "text/plain; charset=utf-8" };
    if (pathname.endsWith(".webp")) return { ...LIBRARY_HEADERS, "Content-Type": "image/webp" };
    return pathname.endsWith(".svg") ? { ...LIBRARY_HEADERS, "Content-Type": "image/svg+xml", "Content-Security-Policy": SVG_CONTENT_SECURITY_POLICY } : { ...JSON_TYPE, ...LIBRARY_HEADERS };
  }
  const registry = /^\/registry\/([^/]+)\/([^/]+)\.json$/.exec(pathname);
  if (registry && REGISTRY_CATEGORY_PAGES[registry[1]]) {
    return { ...REGISTRY_HEADERS, Link: `<${SITE_URL}${REGISTRY_CATEGORY_PAGES[registry[1]]}/${registry[2]}>; rel="canonical"` };
  }
  const preview = /^\/api\/layout-previews\/[^/]+\.(html|json)$/.exec(pathname);
  if (preview) {
    return { ...API_HEADERS, "Content-Type": preview[1] === "html" ? "text/html; charset=utf-8" : "application/json" };
  }
  switch (pathname) {
    case "/api/layout-previews.json":
      return { ...JSON_TYPE, ...API_HEADERS };
    case "/api/font-replacements.json":
      return { ...JSON_TYPE, ...FONT_REPLACEMENTS_HEADERS };
    case "/api/opf-spec.json":
      return { ...JSON_TYPE, ...OPF_SPEC_HEADERS };
    case "/api/search-index.json":
      return { ...JSON_TYPE, ...SEARCH_INDEX_HEADERS };
    case "/api/pagination.json":
    case "/api/composition.json":
    case "/api/layout-examples.json":
      return { ...JSON_TYPE };
  }
  const dimension = /^\/api\/([^/]+)\.json$/.exec(pathname);
  if (dimension && API_DIMENSION_PAGES[dimension[1]]) {
    return { ...JSON_TYPE, ...API_HEADERS, Link: apiDimensionLink(dimension[1], API_DIMENSION_PAGES[dimension[1]]) };
  }
  return undefined;
}

/**
 * The Cache-Control of every not-found answer, as live (opf.gallery) sends it: no cache may keep a 404, since an id
 * that does not exist yet may exist after the next deploy.
 */
export const NOT_FOUND_CACHE_CONTROL = "private, no-cache, no-store, max-age=0, must-revalidate";

/** The JSON 404 bodies the route handlers returned for an unknown endpoint, preview or registry descriptor. */
export function endpointNotFound(pathname: string): Response | undefined {
  // Rendered by the Worker on request (src/pages/api/og.ts, pictures.ts).
  if (pathname === "/api/og" || pathname === "/api/pictures") return undefined;
  const preview = /^\/api\/layout-previews\/([^/]+)$/.exec(pathname);
  if (preview) return undefined; // answered by the Worker with the list of preview ids (see worker.ts).
  const dimension = /^\/api\/([^/]+)$/.exec(pathname);
  if (dimension) {
    return Response.json(
      {
        error: "not_found",
        message: `No ${SITE_NAME} catalog API endpoint exists for /api/${dimension[1]}.`,
        available: Object.keys(API_DIMENSION_PAGES).map((slug) => `/api/${slug}.json`),
      },
      { status: 404, headers: { ...API_HEADERS, "Cache-Control": NOT_FOUND_CACHE_CONTROL } },
    );
  }
  const registry = /^\/registry\/([^/]+)\/([^/]+)$/.exec(pathname);
  if (registry) {
    return Response.json(
      {
        error: "not_found",
        message: `No ${SITE_NAME} registry descriptor exists for /registry/${registry[1]}/${registry[2]}.`,
        available_categories: Object.keys(REGISTRY_CATEGORY_PAGES),
      },
      { status: 404, headers: { ...REGISTRY_HEADERS, "Cache-Control": NOT_FOUND_CACHE_CONTROL } },
    );
  }
  return undefined;
}

/**
 * The 404 of an unknown layout preview id lists the ids (app/api/layout-previews/[slug]/route.ts). `previewIds` reads
 * them from the prerendered /api/layout-previews.json.
 */
export async function layoutPreviewNotFound(pathname: string, previewIds: () => Promise<string[]>): Promise<Response | undefined> {
  const match = /^\/api\/layout-previews\/([^/]+?)(?:\.(?:html|json))?$/.exec(pathname);
  if (!match) return undefined;
  return Response.json(
    { error: "not_found", message: `No layout preview exists for slug "${match[1]}".`, available: await previewIds() },
    { status: 404, headers: { "Cache-Control": NOT_FOUND_CACHE_CONTROL, "X-Content-Type-Options": "nosniff" } },
  );
}

const HTML_CHARSET = "text/html; charset=utf-8";

/**
 * A response with `headers` set over its own. Every HTML response names the UTF-8 charset, as live does: the deployed
 * Workers asset service answers a .html file with a bare `text/html` (local `wrangler dev` adds the charset), and Astro
 * renders pages with a bare `text/html` too. A response without a type is application/octet-stream, as Next.js
 * answered files of unknown type (the editor font LICENSE_FONT files).
 */
export function withResponseHeaders(response: Response, headers: Record<string, string>, status?: number): Response {
  const out = new Response(response.body, { status: status ?? response.status, statusText: response.statusText, headers: response.headers });
  for (const [key, value] of Object.entries(headers)) out.headers.set(key, value);
  const type = out.headers.get("content-type");
  if (type !== null && /^\s*text\/html\s*$/i.test(type)) out.headers.set("Content-Type", HTML_CHARSET);
  if (!out.headers.has("content-type") && out.body) out.headers.set("Content-Type", "application/octet-stream");
  return out;
}

export const NOT_FOUND_PAGE = "/404.html";

function hasExtension(pathname: string): boolean {
  return /\.[A-Za-z0-9]+$/.test(pathname.slice(pathname.lastIndexOf("/") + 1));
}

/** The prerendered file a GET or HEAD for this path is served from, in the order to try. */
export function assetCandidates(url: URL): string[] {
  const { pathname } = url;
  if (pathname === "/") return ["/index.html"];
  if (pathname === "/404" || pathname === NOT_FOUND_PAGE || pathname === "/index.html") return [];
  // app/api/layout-previews/[slug]/route.ts: `<id>` is JSON. Its `?format=` switch never took effect in Next.js (a
  // force-static route handler sees no query string), so the query is ignored here too.
  const preview = /^\/api\/layout-previews\/([^/]+?)(?:\.(html|json))?$/.exec(pathname);
  if (preview) {
    const extension = preview[2] ?? "json";
    return [`/api/layout-previews/${preview[1]}.${extension}`];
  }
  if (hasExtension(pathname)) return [pathname];
  return [`${pathname}.html`];
}
