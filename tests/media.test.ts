import { describe, expect, it } from "vitest";
import { IMMUTABLE_CACHE_CONTROL, MUTABLE_CACHE_CONTROL, SVG_CONTENT_SECURITY_POLICY, mediaKeyFromPathname, serveMedia } from "../lib/media";

function memoryAssets(files: Record<string, { body: string; contentType?: string; etag?: string }>) {
  const calls: string[] = [];
  const assets = { async fetch(request: Request) {
    const key = mediaKeyFromPathname(new URL(request.url).pathname)!;
    calls.push(request.method + " " + key);
    const file = files[key];
    if (!file) return new Response(null, { status: 404 });
    return new Response(request.method === "HEAD" ? null : file.body, {
      headers: { "content-type": file.contentType ?? "application/octet-stream", "etag": file.etag ?? `"etag-${key}"`, "content-length": String(file.body.length) },
    });
  }};
  return { assets, calls };
}

const HASHED = "chart-previews/column.7db7b4c44249.svg";
const HASHED_PNG = "chart-previews/column.731217d464e9.png";
const files = {
  [HASHED]: { body: "<svg xmlns='http://www.w3.org/2000/svg'/>", contentType: "image/svg+xml" },
  [HASHED_PNG]: { body: "PNGDATA", contentType: "image/png" },
  "misc/readme.txt": { body: "plain", contentType: "text/plain" },
  "misc/untyped.svg": { body: "<svg/>" },
};
const request = (path: string, init?: RequestInit) => new Request(`https://opf.gallery${path}`, init);

describe("serveMedia", () => {
  it("streams a content-addressed object with its stored type and immutable caching", async () => {
    const { assets } = memoryAssets(files);
    const response = await serveMedia(request(`/media/${HASHED_PNG}`), assets);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("PNGDATA");
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("content-length")).toBe("7");
    expect(response.headers.get("cache-control")).toBe(IMMUTABLE_CACHE_CONTROL);
    expect(IMMUTABLE_CACHE_CONTROL).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("etag")).toBe(`"etag-${HASHED_PNG}"`);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("content-security-policy")).toBeNull();
  });

  it("serves SVG inert: restrictive CSP and nosniff", async () => {
    const { assets } = memoryAssets(files);
    for (const key of [HASHED, "misc/untyped.svg"]) {
      const response = await serveMedia(request(`/media/${key}`), assets);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/svg+xml");
      expect(response.headers.get("content-security-policy")).toBe("default-src 'none'; style-src 'unsafe-inline'");
      expect(SVG_CONTENT_SECURITY_POLICY).toBe("default-src 'none'; style-src 'unsafe-inline'");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    }
  });

  it("does not claim immutability for keys that are not content-addressed", async () => {
    const { assets } = memoryAssets(files);
    const response = await serveMedia(request("/media/misc/readme.txt"), assets);
    expect(response.headers.get("cache-control")).toBe(MUTABLE_CACHE_CONTROL);
    expect(response.headers.get("cache-control")).not.toContain("immutable");
    expect(response.headers.get("content-type")).toBe("text/plain");
  });

  it("answers If-None-Match with 304 and no body", async () => {
    const { assets, calls } = memoryAssets(files);
    const etag = `"etag-${HASHED_PNG}"`;
    for (const header of [etag, `W/${etag}`, `"other", ${etag}`, "*"]) {
      calls.length = 0;
      const response = await serveMedia(request(`/media/${HASHED_PNG}`, { headers: { "if-none-match": header } }), assets);
      expect(response.status).toBe(304);
      expect(await response.text()).toBe("");
      expect(response.headers.get("etag")).toBe(etag);
      expect(response.headers.get("cache-control")).toBe(IMMUTABLE_CACHE_CONTROL);
      expect(calls).toEqual([`GET ${HASHED_PNG}`]);
    }
    const stale = await serveMedia(request(`/media/${HASHED_PNG}`, { headers: { "if-none-match": '"old"' } }), assets);
    expect(stale.status).toBe(200);
    expect(await stale.text()).toBe("PNGDATA");
  });

  it("supports HEAD with the GET headers and no body", async () => {
    const { assets, calls } = memoryAssets(files);
    const response = await serveMedia(request(`/media/${HASHED}`, { method: "HEAD" }), assets);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("");
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    expect(response.headers.get("content-length")).toBe(String(new TextEncoder().encode(files[HASHED].body).byteLength));
    expect(response.headers.get("etag")).toBe(`"etag-${HASHED}"`);
    expect(response.headers.get("content-security-policy")).toBe(SVG_CONTENT_SECURITY_POLICY);
    expect(calls).toEqual([`HEAD ${HASHED}`]);
  });

  it("answers 404 for missing keys, listings and unsafe keys, and 405 for other methods", async () => {
    const { assets, calls } = memoryAssets(files);
    for (const path of ["/media/chart-previews/nope.svg", "/media/", "/media", "/media/chart-previews/", "/media/chart-previews", "/media/../etc/passwd", "/media/a/../b", "/media/%2e%2e/x", "/media/a%5Cb", "/media/a//b", "/media/%00", "/media/%E0%A4%A"]) {
      const response = await serveMedia(request(path), assets);
      expect(response.status, path).toBe(404);
      expect(response.headers.get("content-type")).toContain("text/plain");
    }
    // Only well-formed keys reach the assets; every unsafe path was rejected before any read. (URL parsing already
    // resolved /media/a/../b to /media/b, a plain key.)
    expect(calls).toEqual(["GET chart-previews/nope.svg", "GET chart-previews", "GET b"]);
    expect((await serveMedia(request(`/media/${HASHED}`, { method: "POST" }), assets)).status).toBe(405);
    expect((await serveMedia(request(`/media/${HASHED}`, { method: "DELETE" }), assets)).headers.get("allow")).toBe("GET, HEAD");
  });

  it("decodes percent-encoded keys once", async () => {
    const { assets } = memoryAssets({ "a b/c.png": { body: "x", contentType: "image/png" } });
    expect((await serveMedia(request("/media/a%20b/c.png"), assets)).status).toBe(200);
    expect(mediaKeyFromPathname("/media/chart-previews/column.731217d464e9.png")).toBe("chart-previews/column.731217d464e9.png");
    expect(mediaKeyFromPathname("/other/x")).toBeNull();
  });
});
