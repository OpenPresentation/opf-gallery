// Cloudflare Workers entry for opf.gallery (D-59): a thin layer around Astro's handler (@astrojs/cloudflare).
//
// Almost every page and endpoint is prerendered to dist/client and served from the ASSETS binding; Astro renders only
// /editor and /api/og per request. Before Astro, in the order the Next.js site applied them, the Worker:
//
//   1. redirects www.opf.gallery to opf.gallery (308, path and query kept; apex-redirect.mjs);
//   2. serves /media/<key> from the same sealed static assets as the site (RR-20, lib/media.ts);
//   3. removes a trailing slash (308), as Next.js did;
//   4. applies the next.config.ts redirects (chart and layout slugs, retired catalog ids, /opf-editor; site-rules.ts);
//   5. records registry hits in the REGISTRY_HITS Analytics Engine dataset (was proxy.ts; registry-hits.ts) and counts downloads, copies and searches there (usage.ts);
//   6. answers Accept: application/json on /<kind> and /<kind>/<id> from the catalog files (negotiate.mjs);
//   7. answers the alias redirects the Next.js pages performed (/color-schemes, /typography, /social-platforms, /api);
//      and passes on the maps of the public picture store at /libraries/opf-maps/<id>.svg (map-store.ts);
//   8. serves the prerendered file for the path (/layouts/cover -> layouts/cover.html) with the headers its endpoint
//      or next.config.ts set (route-headers.ts, site-rules.ts);
//   9. hands everything else to Astro, and serves 404.html with status 404 when nothing matched.
import { handle } from "@astrojs/cloudflare/handler";
import { serveMedia } from "../lib/media";
import { redirectWwwToApex } from "./apex-redirect.mjs";
import { negotiateCatalogJson } from "./negotiate.mjs";
import { applyRedirects, collectHeaders } from "./next-rules";
import { serveStoredMap } from "./map-store";
import { recordRegistryHit, type AnalyticsEngineDataset } from "./registry-hits";
import { countPictureSearch, countUsage, USAGE_PATH } from "./usage";
import {
  assetCandidates,
  endpointNotFound,
  layoutPreviewNotFound,
  NOT_FOUND_PAGE,
  prerenderedHeaders,
  withResponseHeaders,
} from "./route-headers";
import { apiRedirect, configHeaders, configRedirectIndex, pageRedirectIndex } from "./site-rules";

export interface Env {
  ASSETS: { fetch(request: Request | string | URL): Promise<Response> };
  REGISTRY_HITS?: AnalyticsEngineDataset;
  WORKER_SELF_REFERENCE?: unknown;
}

async function fetchAsset(env: Env, request: Request, path: string): Promise<Response | undefined> {
  const response = await env.ASSETS.fetch(new Request(new URL(path, request.url), request));
  return response.status === 200 || response.status === 304 ? response : undefined;
}

async function notFoundPage(env: Env, request: Request, headers: Record<string, string>): Promise<Response> {
  const page = await env.ASSETS.fetch(new Request(new URL(NOT_FOUND_PAGE, request.url), { method: request.method }));
  if (page.status !== 200) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return withResponseHeaders(page, headers, 404);
}

/** The ids of the prerendered layout previews, for the 404 of an unknown one. */
async function layoutPreviewIds(env: Env, request: Request): Promise<string[]> {
  const index = await fetchAsset(env, new Request(request.url), "/api/layout-previews.json");
  return index ? ((await index.json()) as { items: { id: string }[] }).items.map((item) => item.id) : [];
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const redirect = redirectWwwToApex(request);
    if (redirect) return redirect;

    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname === USAGE_PATH) return countUsage(request, env.REGISTRY_HITS);
    if (pathname.startsWith("/media/")) return serveMedia(request, env.ASSETS);

    if (pathname.length > 1 && pathname.endsWith("/")) {
      const location = pathname.replace(/\/+$/, "") + url.search;
      return new Response(null, { status: 308, headers: { Location: location } });
    }

    // next.config.ts headers() applied to every response after this point, redirects included.
    const ruleHeaders = collectHeaders(configHeaders, pathname, request.headers);
    const finish = (response: Response, extra: Record<string, string> = {}, status?: number) =>
      withResponseHeaders(response, { ...extra, ...ruleHeaders }, status);

    // next.config.ts redirects() answered before headers() applied, so they carry none of them.
    const configured = applyRedirects(configRedirectIndex, url, request.headers);
    if (configured) return configured;

    recordRegistryHit(request, env.REGISTRY_HITS);

    const negotiated = await negotiateCatalogJson(request, env);
    if (negotiated) return finish(negotiated);

    const isRead = request.method === "GET" || request.method === "HEAD";
    if (isRead) {
      const map = await serveStoredMap(request, pathname);
      if (map) return finish(map, map.status < 400 ? prerenderedHeaders(pathname) : {});
      for (const candidate of assetCandidates(url)) {
        const asset = await fetchAsset(env, request, candidate);
        if (asset) return finish(asset, prerenderedHeaders(candidate) ?? {});
      }
    }

    // Routes the Next.js pages and route handlers answered with a redirect (files of the same path win, as there).
    const api = apiRedirect(pathname);
    if (api) return finish(api);
    const page = applyRedirects(pageRedirectIndex, new URL(pathname, url), request.headers);
    if (page) return finish(page);

    if (isRead) {
      const missing = endpointNotFound(pathname) ?? (await layoutPreviewNotFound(pathname, () => layoutPreviewIds(env, request)));
      if (missing) return finish(missing);
    }

    const response = await handle(request, env as never, ctx);
    if (response.status === 404 && isRead) return notFoundPage(env, request, ruleHeaders);
    if (pathname === "/api/pictures" && env.REGISTRY_HITS) ctx.waitUntil(countPictureSearch(request, response.clone(), env.REGISTRY_HITS));
    return finish(response);
  },
} satisfies ExportedHandler<Env>;
