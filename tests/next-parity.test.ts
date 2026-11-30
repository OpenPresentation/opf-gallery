import { describe, expect, it } from "vitest";
import { ALLOWED, PROBES, compareResponses, deepEqual, headMetadata, isAllowed, jsonLd, normalizeLink, normalizeLocation, visibleText } from "../scripts/verify-next-parity.mjs";

// The parity check of the Astro port (scripts/verify-next-parity.mjs, D-59). Its comparison rules are unit-tested here;
// the full comparison against a running Next.js build and a running Astro build runs when both are given:
//
//   PARITY_OLD_BASE=http://127.0.0.1:4410 PARITY_NEW_BASE=http://127.0.0.1:4322 pnpm test tests/next-parity.test.ts
//
// (or `pnpm verify:parity --old ... --new ...`, which also writes a report).
type Res = { status: number; headers: Record<string, string>; body: string; hash?: string };
const res = (body: string, headers: Record<string, string> = {}, status = 200): Res => ({ status, headers, body, hash: body });

describe("parity against the deployed sites", () => {
  const LIVE = "https://opf.gallery";
  const PREVIEW = "https://0123abcd-example-gallery.example-team.workers.dev";
  const headerDiffs = (oldHeaders: Record<string, string>, newHeaders: Record<string, string>, path = "/x", oldBase = LIVE, newBase = PREVIEW) =>
    compareResponses(path, res("{}", oldHeaders), res("{}", newHeaders), oldBase, newBase).filter((d: { kind: string }) => d.kind === "header");

  // Both sites send absolute canonical links to opf.gallery; the comparison used to strip only each side's own
  // origin, so the live links read as relative and the preview's (another host) as absolute: 251 false differences.
  it("compares Link targets absolute against absolute", () => {
    const link = '<https://opf.gallery/blocks>; rel="canonical"';
    expect(headerDiffs({ link }, { link })).toEqual([]);
    expect(headerDiffs({ link: '</blocks>; rel="canonical"' }, { link }, "/x", "http://127.0.0.1:4410", "http://127.0.0.1:4322")).toEqual([]);
    expect(headerDiffs({ link }, { link: `<${PREVIEW}/blocks>; rel="canonical"` })).toEqual([]);
    expect(headerDiffs({ link }, { link: '<https://opf.gallery/charts>; rel="canonical"' })).toHaveLength(1);
    expect(headerDiffs({ link }, { link: '<https://opf.gallery/blocks>; rel="alternate"' })).toHaveLength(1);
    expect(normalizeLink('</a>; rel="canonical", <https://elsewhere.example/b>; rel="alternate"', "http://127.0.0.1:4410")).toBe(
      '<https://opf.gallery/a>; rel="canonical", <https://elsewhere.example/b>; rel="alternate"',
    );
  });

  // Cloudflare adds `X-Robots-Tag: noindex` to every *.workers.dev Preview and version URL (not to custom domains).
  // A Preview may carry exactly that; on a custom domain (production) any noindex is a difference, never allowed.
  it("tolerates the platform noindex on a workers.dev Preview only, and reports it on a custom domain", () => {
    const robots = (newHeaders: Record<string, string>, newBase: string, oldHeaders: Record<string, string> = {}) =>
      headerDiffs(oldHeaders, newHeaders, "/", LIVE, newBase).filter((d: { header?: string }) => d.header === "x-robots-tag");
    expect(robots({ "x-robots-tag": "noindex" }, PREVIEW)).toEqual([]);
    expect(robots({ "x-robots-tag": "noindex, nofollow" }, PREVIEW)).toHaveLength(1);
    expect(robots({ "x-robots-tag": "nosnippet" }, PREVIEW)).toHaveLength(1);
    for (const host of [LIVE, "https://www.opf.gallery", "http://127.0.0.1:4322"]) {
      const diffs = robots({ "x-robots-tag": "noindex" }, host);
      expect(diffs, host).toHaveLength(1);
      expect(isAllowed(diffs[0]), host).toBeUndefined();
    }
    expect(robots({}, LIVE)).toEqual([]);
    expect(robots({ "x-robots-tag": "noindex" }, "https://opf-gallery.example-team.workers.dev")).toEqual([]);
    // A noindex on the live (custom-domain) side is never dropped: it is reported against a Preview.
    expect(robots({ "x-robots-tag": "noindex" }, PREVIEW, { "x-robots-tag": "noindex" })).toHaveLength(1);
  });

  it("allows the fixed registry cache policy and the typed LICENSE_FONT files, with reasons", () => {
    const registry = headerDiffs(
      { "cache-control": "s-maxage=19002, stale-while-revalidate=2592000" },
      { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
      "/registry/layouts/cover.json",
    );
    expect(registry).toHaveLength(1);
    expect(isAllowed(registry[0])).toBe("registry-cache-policy");
    expect(isAllowed({ ...registry[0], path: "/api/layouts.json" })).toBeUndefined();
    expect(isAllowed({ ...registry[0], new: "public, max-age=60" })).toBeUndefined();
    const license = { path: "/opf-editor/script-fonts/noto-sans/LICENSE_FONT", status: 200, kind: "header", header: "content-type", old: undefined, new: "application/octet-stream" };
    expect(isAllowed(license)).toBe("license-font-octet-stream");
    expect(isAllowed({ ...license, path: "/opf-editor/index.html" })).toBeUndefined();
    for (const id of ["registry-cache-policy", "license-font-octet-stream", "llms-cache-policy", "negotiated-link-canonical"])
      expect(ALLOWED.find((rule: { id: string }) => rule.id === id)?.reason).toBeTruthy();
    const llms = { path: "/llms.txt", status: 200, kind: "header", header: "cache-control", old: "s-maxage=1, stale-while-revalidate=2592000", new: "public, max-age=120, s-maxage=120, stale-while-revalidate=86400" };
    expect(isAllowed(llms)).toBe("llms-cache-policy");
    expect(isAllowed({ ...llms, new: "public, max-age=0, must-revalidate" })).toBeUndefined();
    const negotiated = { path: "/layouts/cover [Accept: application/json]", status: 200, kind: "header", header: "link", old: undefined, new: '<https://opf.gallery/layouts/cover>; rel="canonical"' };
    expect(isAllowed(negotiated)).toBe("negotiated-link-canonical");
    expect(isAllowed({ ...negotiated, path: "/layouts/cover" })).toBeUndefined();
    expect(isAllowed({ ...negotiated, old: '<https://opf.gallery/x>; rel="canonical"' })).toBeUndefined();
    expect(isAllowed({ ...negotiated, status: 404 })).toBeUndefined();
  });

  // The three differences the first deployed parity run found must stay unexpected if they come back.
  it("reports a lost HTML charset, a lost catalog cache policy and a cacheable 404", () => {
    const cases = [
      [{ "content-type": "text/html; charset=utf-8" }, { "content-type": "text/html" }, "/layouts/cover", 200],
      [
        { "content-type": "application/json", "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" },
        { "content-type": "application/json", "cache-control": "public, max-age=0, must-revalidate" },
        "/layouts/cover [Accept: application/json]",
        200,
      ],
      [
        { "content-type": "application/json", "cache-control": "private, no-cache, no-store, max-age=0, must-revalidate" },
        { "content-type": "application/json", "cache-control": "public, max-age=60" },
        "/api/not-an-endpoint.json",
        404,
      ],
    ] as const;
    for (const [oldHeaders, newHeaders, path, status] of cases) {
      const diffs = compareResponses(path, res("{}", { ...oldHeaders }, status), res("{}", { ...newHeaders }, status), LIVE, PREVIEW).filter(
        (d: { kind: string }) => d.kind === "header",
      );
      expect(diffs, path).toHaveLength(1);
      expect(isAllowed(diffs[0]), path).toBeUndefined();
    }
  });
});

describe("parity comparison rules", () => {
  it("reads head metadata the way Next.js wrote it and Astro writes it", () => {
    const next = '<head><meta charSet="utf-8"/><title>A | B</title><meta name="description" content="x &amp; y"/><link rel="canonical" href="https://opf.gallery/a"/><meta property="og:title" content="A"/></head>';
    const astro = '<head><meta charset="utf-8"><title>A | B</title><meta name="description" content="x &amp; y"><link rel="canonical" href="https://opf.gallery/a"><meta property="og:title" content="A"></head>';
    expect(headMetadata(next)).toEqual(["title=A | B", "description=x & y", "og:title=A", "link:canonical=https://opf.gallery/a"]);
    expect(headMetadata(astro)).toEqual(headMetadata(next));
  });

  it("reads a quoted attribute value that contains > (Astro does not escape it, Next.js did)", () => {
    const next = '<head><meta name="description" content="as lucide:&lt;name&gt;."/><meta property="og:title" content="A"/></head>';
    const astro = '<head><meta name="description" content="as lucide:<name>."><meta property="og:title" content="A"></head>';
    expect(headMetadata(astro)).toEqual(["description=as lucide:<name>.", "og:title=A"]);
    expect(headMetadata(astro)).toEqual(headMetadata(next));
  });

  it("allows only the doubled Location of next start, not a different target", () => {
    const allowed = (oldLocation: string, newLocation: string) =>
      isAllowed({ path: "/color-schemes/x", status: 307, kind: "location", old: oldLocation, new: newLocation });
    expect(allowed("/colors/x, /colors/x", "/colors/x")).toBe("duplicate-location");
    expect(allowed("/colors/x,%20/colors/x", "/colors/x")).toBe("duplicate-location");
    expect(allowed("/colors/y,%20/colors/y", "/colors/x")).toBeUndefined();
    expect(allowed("/colors/y, /colors/y", "/colors/x")).toBeUndefined();
  });

  it("compares visible text across entity spellings and hydration markers", () => {
    expect(visibleText("<body><p>&ldquo;a&rdquo;<!-- --> b</p><script>x()</script></body>")).toBe(visibleText("<body><p>“a” b</p></body>"));
  });

  it("parses JSON-LD blocks", () => {
    expect(jsonLd('<script type="application/ld+json">{"@type":"Thing"}</script>')).toEqual([{ "@type": "Thing" }]);
  });

  it("treats only last-digit float noise as equal when tolerant", () => {
    expect(deepEqual({ a: [91] }, { a: [90.99999999999999] })).toBe(false);
    expect(deepEqual({ a: [91] }, { a: [90.99999999999999] }, true)).toBe(true);
    expect(deepEqual({ a: [91] }, { a: [92] }, true)).toBe(false);
  });

  it("normalizes redirect targets to the site origin", () => {
    expect(normalizeLocation("http://127.0.0.1:4410/colors/boost", "http://127.0.0.1:4410")).toBe("/colors/boost");
    expect(normalizeLocation("https://opf.gallery/x", "http://127.0.0.1:4322")).toBe("https://opf.gallery/x");
  });

  it("reports status, header and body differences, and explains the allowed ones", () => {
    const old = res('{"a":1}', { "content-type": "application/json", "cache-control": "s-maxage=31536000", "x-content-type-options": "nosniff" });
    const same = res('{"a":1}', { "content-type": "application/json", "cache-control": "public, max-age=0, must-revalidate", "x-content-type-options": "nosniff" });
    const diffs = compareResponses("/api/pagination.json", old, same, "http://old", "http://new");
    expect(diffs).toHaveLength(1);
    expect(isAllowed(diffs[0])).toBe("default-cache-control");

    const lost = res('{"a":2}', { "content-type": "application/json" });
    const kinds = compareResponses("/api/x.json", old, lost, "http://old", "http://new").map((d: { kind: string; header?: string }) => d.header ?? d.kind);
    expect(kinds).toEqual(expect.arrayContaining(["x-content-type-options", "body"]));
  });

  it("gives every allowed difference a reason, and probes the behaviour that is not a file", () => {
    for (const rule of ALLOWED) expect(rule.reason.length, rule.id).toBeGreaterThan(40);
    const paths = PROBES.map((probe: { path: string }) => probe.path);
    for (const path of ["/layouts/", "/opf-editor", "/themes/dark", "/color-schemes/boost", "/api/colors.json", "/api/not-an-endpoint.json"]) {
      expect(paths).toContain(path);
    }
    expect(PROBES.some((probe: { accept?: string }) => probe.accept === "application/json")).toBe(true);
  });
});

const OLD = process.env.PARITY_OLD_BASE;
const NEW = process.env.PARITY_NEW_BASE;

describe.skipIf(!OLD || !NEW)("parity with the Next.js build", () => {
  it(
    "answers every route and probe as the Next.js build did, apart from the allowed differences",
    async () => {
      const { execFileSync } = await import("node:child_process");
      const args = ["scripts/verify-next-parity.mjs", "--old", OLD!, "--new", NEW!];
      if (process.env.PARITY_OLD_MANIFEST) args.push("--old-manifest", process.env.PARITY_OLD_MANIFEST);
      // Exits non-zero (and so throws) on any unexpected difference.
      const output = execFileSync(process.execPath, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
      expect(output).toContain("No unexpected differences.");
    },
    30 * 60 * 1000,
  );
});
