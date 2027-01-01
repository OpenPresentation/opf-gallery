import { describe, expect, it } from "vitest";
import { applyRedirects, collectHeaders, compileSource, indexRedirects } from "@/cloudflare/next-rules";
import { getRegistryHit, recordRegistryHit } from "@/cloudflare/registry-hits";
import {
  API_DIMENSION_PAGES,
  REGISTRY_CATEGORY_PAGES,
  REGISTRY_HEADERS as WORKER_REGISTRY_HEADERS,
  assetCandidates,
  NOT_FOUND_CACHE_CONTROL,
  endpointNotFound,
  layoutPreviewNotFound,
  prerenderedHeaders,
  withResponseHeaders,
} from "@/cloudflare/route-headers";
import { apiRedirect, configHeaders, configRedirectIndex, configRedirects, pageRedirectIndex } from "@/cloudflare/site-rules";
import { removedChartSlugs } from "@/lib/chart-redirects";
import { removedLayoutSlugs } from "@/lib/layout-redirects";
import { referenceDimensions } from "@/lib/reference-dimensions";
import { REGISTRY_HEADERS, buildRegistryDescriptor, getRegistryCategoryConfigs, getRegistryStaticParams } from "@/lib/registry";

// The Worker (cloudflare/worker.ts) replaces the Next.js router: these pin that its rules equal what next.config.ts,
// the pages and the route handlers did.
const url = (path: string) => new URL(path, "https://opf.gallery");
const headers = (accept?: string) => new Headers(accept ? { accept } : {});
const JSON_ACCEPT = "application/json";

describe("worker path tables", () => {
  it("lists every catalog dimension with its page, in catalog order", () => {
    expect(Object.entries(API_DIMENSION_PAGES)).toEqual(referenceDimensions.map((d) => [d.slug, d.pagePath]));
    for (const d of referenceDimensions) expect(d.apiPath).toBe(`/api/${d.slug}.json`);
  });

  it("lists every registry category, and its descriptor's canonical is that page", () => {
    expect(Object.keys(REGISTRY_CATEGORY_PAGES)).toEqual(getRegistryCategoryConfigs().map((c) => c.category));
    for (const { category, slug } of getRegistryStaticParams()) {
      const descriptor = buildRegistryDescriptor(category, `${slug}.json`)!;
      expect(prerenderedHeaders(`/registry/${category}/${slug}.json`)!.Link).toBe(`<${descriptor.web_url}>; rel="canonical"`);
    }
  });

  it("serves the registry headers the route handler set", () => {
    expect(WORKER_REGISTRY_HEADERS).toEqual(REGISTRY_HEADERS);
  });
});

describe("prerendered file resolution", () => {
  it("maps page paths to their .html file and keeps files as they are", () => {
    expect(assetCandidates(url("/"))).toEqual(["/index.html"]);
    expect(assetCandidates(url("/layouts"))).toEqual(["/layouts.html"]);
    expect(assetCandidates(url("/layouts/cover"))).toEqual(["/layouts/cover.html"]);
    expect(assetCandidates(url("/layouts/cover.json"))).toEqual(["/layouts/cover.json"]);
    expect(assetCandidates(url("/opf-editor/index.html"))).toEqual(["/opf-editor/index.html"]);
  });

  it("answers /api/layout-previews/<id> with the JSON file and ignores ?format, as the force-static handler did", () => {
    expect(assetCandidates(url("/api/layout-previews/cover"))).toEqual(["/api/layout-previews/cover.json"]);
    expect(assetCandidates(url("/api/layout-previews/cover.json?format=html"))).toEqual(["/api/layout-previews/cover.json"]);
    expect(assetCandidates(url("/api/layout-previews/cover.html"))).toEqual(["/api/layout-previews/cover.html"]);
  });

  it("puts back the endpoint headers on the prerendered files", () => {
    expect(prerenderedHeaders("/api/layouts.json")).toMatchObject({
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      Link: '<https://opf.gallery/layouts>; rel="canonical", <https://opf.gallery/layouts/index.json>; rel="alternate"; type="application/json"; title="OPF catalog index"',
    });
    expect(prerenderedHeaders("/llms.txt")).toMatchObject({ "Cache-Control": "public, max-age=120, s-maxage=120, stale-while-revalidate=86400" });
    expect(prerenderedHeaders("/api/opf-spec.json")).toMatchObject({ "Access-Control-Allow-Origin": "*" });
    expect(prerenderedHeaders("/api/layout-previews/cover.html")!["Content-Type"]).toBe("text/html; charset=utf-8");
    expect(prerenderedHeaders("/layouts/cover")).toBeUndefined();
  });

  it("answers unknown endpoints with the route handlers' JSON 404s", async () => {
    const api = endpointNotFound("/api/nope.json")!;
    expect(api.status).toBe(404);
    expect((await api.json()).available).toEqual(referenceDimensions.map((d) => d.apiPath));
    const registry = endpointNotFound("/registry/layouts/nope.json")!;
    expect((await registry.json()).available_categories).toEqual(getRegistryCategoryConfigs().map((c) => c.category));
    expect(endpointNotFound("/api/og")).toBeUndefined();
  });

  // Live (opf.gallery, OpenNext) never lets a shared cache keep a 404: an id that does not exist yet may exist after
  // the next deploy.
  it("never lets a cache keep a not-found answer, as live does", async () => {
    expect(NOT_FOUND_CACHE_CONTROL).toBe("private, no-cache, no-store, max-age=0, must-revalidate");
    for (const path of ["/api/nope.json", "/api/nope", "/registry/layouts/nope.json", "/registry/nope/x.json"])
      expect(endpointNotFound(path)!.headers.get("cache-control"), path).toBe(NOT_FOUND_CACHE_CONTROL);
    for (const path of ["/api/layout-previews/nope", "/api/layout-previews/nope.json", "/api/layout-previews/nope.html"]) {
      const response = (await layoutPreviewNotFound(path, async () => ["cover", "title-slide"]))!;
      expect(response.status, path).toBe(404);
      expect(response.headers.get("cache-control"), path).toBe(NOT_FOUND_CACHE_CONTROL);
      expect(response.headers.get("x-content-type-options"), path).toBe("nosniff");
      expect((await response.json()).available).toEqual(["cover", "title-slide"]);
    }
    expect(await layoutPreviewNotFound("/api/layouts.json", async () => [])).toBeUndefined();
  });
});

describe("response headers of everything the Worker serves", () => {
  // The deployed Workers asset service answers a .html file with a bare `text/html` (local `wrangler dev` adds the
  // charset, so local runs never showed it); live sends `text/html; charset=utf-8` on every page.
  it("names the UTF-8 charset on every HTML response, prerendered, rendered or 404", () => {
    const html = (type: string) => new Response("<p>x</p>", { headers: { "content-type": type } });
    expect(withResponseHeaders(html("text/html"), {}).headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(withResponseHeaders(html("TEXT/HTML "), {}).headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(withResponseHeaders(html("text/html"), { "Cache-Control": "x" }, 404).headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(withResponseHeaders(html("text/html"), {}, 404).status).toBe(404);
    expect(withResponseHeaders(html("text/html; charset=utf-8"), {}).headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(withResponseHeaders(html("text/html;charset=iso-8859-1"), {}).headers.get("content-type")).toBe("text/html;charset=iso-8859-1");
    expect(withResponseHeaders(html("application/json"), {}).headers.get("content-type")).toBe("application/json");
    expect(withResponseHeaders(html("text/plain"), {}).headers.get("content-type")).toBe("text/plain");
    expect(withResponseHeaders(html("text/html"), { "Content-Type": "application/json" }).headers.get("content-type")).toBe("application/json");
    const untyped = new Response("x");
    untyped.headers.delete("content-type");
    expect(withResponseHeaders(untyped, {}).headers.get("content-type")).toBe("application/octet-stream");
  });
});

describe("next.config.ts redirects", () => {
  it("compiles Next.js source patterns", () => {
    expect(compileSource("/:kind(layouts|themes)/:id([a-z0-9-]+).json").regex.test("/layouts/cover.json")).toBe(true);
    expect(compileSource("/:kind(layouts|themes)/:id([a-z0-9-]+).json").regex.test("/layouts/coverxjson")).toBe(false);
  });

  it("redirects every removed chart and layout slug, permanently", () => {
    for (const [slug, replacement] of Object.entries(removedChartSlugs)) {
      const response = applyRedirects(configRedirectIndex, url(`/charts/${slug}?a=1`), headers())!;
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(`/charts/${replacement}?a=1`);
    }
    for (const [slug, replacement] of Object.entries(removedLayoutSlugs)) {
      expect(applyRedirects(configRedirectIndex, url(`/layouts/${slug}`), headers())!.headers.get("location")).toBe(
        replacement ? `/layouts/${replacement}` : "/layouts",
      );
      // Agents asking for JSON get the catalog's 404, not the redirect.
      expect(applyRedirects(configRedirectIndex, url(`/layouts/${slug}`), headers(JSON_ACCEPT))).toBeUndefined();
    }
    expect(configRedirects.length).toBeGreaterThan(100);
  });

  it("sends browsers from retired catalog ids to their replacement, not agents", () => {
    expect(applyRedirects(configRedirectIndex, url("/themes/dark"), headers())!.status).toBe(308);
    expect(applyRedirects(configRedirectIndex, url("/themes/dark"), headers(JSON_ACCEPT))).toBeUndefined();
    const audience = applyRedirects(configRedirectIndex, url("/audiences/executives"), headers())!;
    expect([audience.status, audience.headers.get("location")]).toEqual([307, "/audiences/executive"]);
    expect(applyRedirects(configRedirectIndex, url("/chart-types/column"), headers())!.headers.get("location")).toBe("/charts/column");
    expect(applyRedirects(configRedirectIndex, url("/opf-editor"), headers())!.headers.get("location")).toBe("/opf-editor/index.html");
  });

  it("sends the field reference to openpresentation.org, with the searched words", () => {
    const reference = applyRedirects(configRedirectIndex, url("/spec?q=footer"), headers())!;
    expect([reference.status, reference.headers.get("location")]).toEqual([308, "https://www.openpresentation.org/spec/objects?q=footer"]);
  });

  it("keeps the redirects the pages and route handlers performed", () => {
    const scheme = applyRedirects(pageRedirectIndex, url("/color-schemes/boost"), headers())!;
    expect([scheme.status, scheme.headers.get("location")]).toEqual([307, "/colors/boost"]);
    expect(applyRedirects(pageRedirectIndex, url("/typography"), headers())!.headers.get("location")).toBe("/font-schemes");
    expect(applyRedirects(pageRedirectIndex, url("/social-platforms/x"), headers())!.status).toBe(308);
    const api = apiRedirect("/api/colors.json")!;
    expect([api.status, api.headers.get("location")]).toEqual([308, "/api/color-schemes.json"]);
  });
});

describe("next.config.ts headers", () => {
  it("applies the catalog CORS, cache and canonical headers", () => {
    const record = collectHeaders(configHeaders, "/layouts/cover.json", headers());
    expect(record).toMatchObject({
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      Link: '<https://opf.gallery/layouts/cover>; rel="canonical"',
    });
    expect(collectHeaders(configHeaders, "/layouts/index.json", headers()).Link).toBe('<https://opf.gallery/layouts>; rel="canonical"');
    expect(collectHeaders(configHeaders, "/layouts/cover", headers(JSON_ACCEPT)).Vary).toBe("Accept");
    expect(collectHeaders(configHeaders, "/opf-editor/fonts/intos/Intos-Regular.ttf", headers())["Cache-Control"]).toBe(
      "public, max-age=604800, stale-while-revalidate=86400",
    );
  });

  it("indexes exact sources apart from patterns", () => {
    const index = indexRedirects([{ source: "/a", destination: "/b", permanent: true }, { source: "/c/:id", destination: "/d/:id", permanent: false }]);
    expect(index.exact.has("/a")).toBe(true);
    expect(index.patterns).toHaveLength(1);
  });
});

describe("registry hits (was proxy.ts)", () => {
  it("records GETs of the registry, the JSON API and llms.txt", () => {
    expect(getRegistryHit("/registry.json", "GET")).toEqual({ path: "/registry.json", dimension: null });
    expect(getRegistryHit("/api/layouts.json", "GET")).toEqual({ path: "/api/layouts.json", dimension: "layouts" });
    expect(getRegistryHit("/registry/charts/column.json", "GET")).toEqual({ path: "/registry/charts/column.json", dimension: "charts" });
    expect(getRegistryHit("/layouts", "GET")).toBeUndefined();
    expect(getRegistryHit("/llms.txt", "HEAD")).toBeUndefined();
  });

  it("writes one data point and never throws", () => {
    const points: unknown[] = [];
    const request = new Request("https://opf.gallery/api/layouts.json", { headers: { referer: "https://example.com/x" } });
    recordRegistryHit(request, { writeDataPoint: (point) => points.push(point) });
    expect(points).toEqual([{ blobs: ["/api/layouts.json", expect.any(String), "example.com", "layouts"], indexes: ["layouts"] }]);
    expect(() => recordRegistryHit(request, { writeDataPoint: () => { throw new Error("down"); } })).not.toThrow();
  });
});
