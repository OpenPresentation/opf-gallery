import { describe, expect, it } from "vitest";
import { redirectWwwToApex } from "../cloudflare/apex-redirect.mjs";
import { negotiateCatalogJson } from "../cloudflare/negotiate.mjs";
import { OPF_CATALOG_CACHE_CONTROL, opfCatalogRewrites } from "../lib/opf-catalog-routes";

// CF-02: on Workers the Accept: application/json catalog rewrites run in cloudflare/negotiate.mjs instead of the
// next.config.ts rewrites. These tests pin that the two agree.
function env(files: Record<string, string>) {
  const requested: string[] = [];
  return {
    requested,
    ASSETS: {
      async fetch(request: Request) {
        const path = new URL(request.url).pathname;
        requested.push(path);
        return path in files
          ? new Response(files[path], { status: 200, headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } })
          : new Response("not found", { status: 404 });
      },
    },
  };
}

const get = (path: string, accept?: string, method = "GET") =>
  new Request(`https://example.test${path}`, { method, headers: accept ? { accept } : {} });

describe("Workers catalog content negotiation", () => {
  // Live (opf.gallery) answers the negotiated JSON with the catalog cache policy of the .json files; the asset
  // service's own default (public, max-age=0, must-revalidate) must not leak through.
  it("sends the catalog cache policy and Vary: Accept whatever the asset layer sent", async () => {
    const e = {
      ASSETS: {
        async fetch() {
          return new Response("{}", { status: 200, headers: { "content-type": "application/json", "cache-control": "public, max-age=0, must-revalidate" } });
        },
      },
    };
    for (const path of ["/layouts", "/layouts/cover", "/themes/minimal", "/chart-types"]) {
      const response = (await negotiateCatalogJson(get(path, "application/json"), e))!;
      expect(response.headers.get("cache-control"), path).toBe(OPF_CATALOG_CACHE_CONTROL);
      expect(response.headers.get("vary"), path).toBe("Accept");
    }
    expect(OPF_CATALOG_CACHE_CONTROL).toBe("public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");
  });

  it("answers /<kind> and /<kind>/<id> with the JSON record plus CORS and Vary headers", async () => {
    const files = { "/layouts/index.json": "[]", "/layouts/title-slide.json": "{}" };
    const e = env(files);

    const index = await negotiateCatalogJson(get("/layouts", "application/json"), e);
    expect(index?.status).toBe(200);
    expect(await index?.text()).toBe("[]");
    expect(index?.headers.get("access-control-allow-origin")).toBe("*");
    expect(index?.headers.get("x-content-type-options")).toBe("nosniff");
    expect(index?.headers.get("vary")).toBe("Accept");
    expect(index?.headers.get("cache-control")).toBe("public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");

    const record = await negotiateCatalogJson(get("/layouts/title-slide", "text/html, application/json;q=0.9"), e);
    expect(await record?.text()).toBe("{}");
    expect(e.requested).toEqual(["/layouts/index.json", "/layouts/title-slide.json"]);
  });

  it("leaves browsers, other methods, other paths and unknown records to the Next server", async () => {
    const e = env({ "/layouts/index.json": "[]" });

    expect(await negotiateCatalogJson(get("/layouts", "text/html"), e)).toBeUndefined();
    expect(await negotiateCatalogJson(get("/layouts"), e)).toBeUndefined();
    expect(await negotiateCatalogJson(get("/layouts", "application/json", "POST"), e)).toBeUndefined();
    expect(await negotiateCatalogJson(get("/docs", "application/json"), e)).toBeUndefined();
    expect(await negotiateCatalogJson(get("/layouts/a/b", "application/json"), e)).toBeUndefined();
    expect(await negotiateCatalogJson(get("/layouts/Title_Slide", "application/json"), e)).toBeUndefined();
    expect(await negotiateCatalogJson(get("/layouts/does-not-exist", "application/json"), e)).toBeUndefined();
    expect(e.requested).toEqual(["/layouts/does-not-exist.json"]);
  });

  it("covers the same paths as the next.config.ts rewrites", () => {
    // Two rewrites (the kind index and one record), each with the same Accept condition the Workers path checks.
    const rewrites = opfCatalogRewrites();
    expect(rewrites.map((rewrite) => rewrite.destination)).toEqual(["/:kind/index.json", "/:kind/:id.json"]);
    expect(rewrites.every((rewrite) => rewrite.has[0].key === "accept")).toBe(true);
  });
});

describe("Workers apex redirect", () => {
  it("sends www.opf.gallery to opf.gallery with a 308, keeping path and query", () => {
    for (const [from, to] of [
      ["https://www.opf.gallery/", "https://opf.gallery/"],
      ["https://www.opf.gallery/layouts/title-slide?x=1&y=2", "https://opf.gallery/layouts/title-slide?x=1&y=2"],
      ["http://www.opf.gallery/api/og?title=A%20B", "https://opf.gallery/api/og?title=A%20B"],
      ["https://WWW.OPF.GALLERY/editor#frag", "https://opf.gallery/editor"],
    ]) {
      const response = redirectWwwToApex(new Request(from));
      expect(response?.status, from).toBe(308);
      expect(response?.headers.get("location"), from).toBe(to);
    }
  });

  it("leaves a dedicated instance independent of the managed gallery alias", () => {
    expect(redirectWwwToApex(new Request("https://www.opf.gallery/docs"), "https://slides.example")).toBeUndefined();
  });

  it("serves the apex, workers.dev and local hosts normally", () => {
    for (const host of ["https://opf.gallery/", "https://opf-gallery.example.workers.dev/", "http://127.0.0.1:8787/", "https://notwww.opf.gallery/", "https://www.opf.gallery.evil.test/"]) {
      expect(redirectWwwToApex(new Request(host)), host).toBeUndefined();
    }
  });
});
