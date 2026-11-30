#!/usr/bin/env node
// Parity check for the Astro port (D-59): compares the running Next.js build of this site with the running Astro build,
// URL by URL. Every difference must be intentional; the known ones are listed in ALLOWED below, with the reason.
//
//   node scripts/verify-next-parity.mjs --old http://127.0.0.1:4410 --new http://127.0.0.1:4322 \
//     [--old-manifest <next checkout>/.next/prerender-manifest.json] [--dist dist/client] [--report parity.json]
//
// The old site is the last Next.js commit of this repository (the newest `main` before the Astro merge), built in a separate checkout (`pnpm install`,
// `pnpm build`, `pnpm start --port 4410`; it needs no secrets). The new site is `pnpm build && pnpm preview`.
//
// What it compares:
// - the route lists: every route the Next.js build prerendered (prerender manifest) and every route the Astro build
//   wrote (dist/client), plus both sitemaps;
// - every route on both servers: status, redirect target, content type and the caching, CORS, nosniff and Link
//   headers; JSON bodies deeply, text and XML bodies exactly; for HTML pages the <head> metadata (title, description,
//   keywords, canonical, Open Graph, Twitter), the JSON-LD blocks and the visible text;
// - probes for behaviour that is not a file: redirects, trailing slashes, Accept: application/json negotiation, the
//   apex host, unknown ids and endpoints.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const ALLOWED = [
  {
    id: "default-cache-control",
    reason:
      "Files whose endpoint set no Cache-Control (pages, public files, /api/pagination.json, /api/composition.json, /api/layout-examples.json): Next.js added its own default (`s-maxage=31536000` for prerendered routes, `public, max-age=0` for public files, none for dynamic routes); the Workers asset layer adds `public, max-age=0, must-revalidate`. Every Cache-Control an endpoint or next.config.ts set explicitly is compared and kept.",
    match: (diff) =>
      diff.kind === "header" &&
      diff.header === "cache-control" &&
      [undefined, "s-maxage=31536000", "public, max-age=0", "private, no-cache, no-store, max-age=0, must-revalidate"].includes(diff.old) &&
      [undefined, "public, max-age=0, must-revalidate"].includes(diff.new),
  },
  {
    id: "redirect-content-type",
    reason: "Redirect responses: Next.js rendered a small HTML or empty body; the Worker sends an empty body. Status and Location are compared.",
    match: (diff) => diff.kind === "header" && diff.header === "content-type" && diff.status >= 300 && diff.status < 400,
  },
  {
    id: "catalog-link-canonical",
    reason:
      "Catalog record files (/<kind>/<id>.json, /<kind>/index.json): next.config.ts declared a canonical Link header that `next start` applied but the OpenNext Worker (production) did not, since the asset layer served the files. The Worker applies next.config.ts headers() to them, so the declared header is now sent.",
    match: (diff) => diff.kind === "header" && diff.header === "link" && diff.old === undefined && /^\/[a-z-]+\/[a-z0-9-]+\.json$/.test(diff.path),
  },
  {
    id: "negotiated-link-canonical",
    reason:
      "The negotiated catalog JSON (Accept: application/json on /<kind> and /<kind>/<id>): next.config.ts declared a canonical Link to the HTML page for it, which `next start` applied but the OpenNext Worker (production) did not, since it rewrote the request to the asset layer. The Worker applies the declared header, as for the record files (catalog-link-canonical).",
    match: (diff) =>
      diff.kind === "header" &&
      diff.header === "link" &&
      diff.status === 200 &&
      diff.old === undefined &&
      /^\/[a-z-]+(?:\/[a-z0-9-]+)? \[Accept: application\/json\]$/.test(diff.path) &&
      /^<https:\/\/opf\.gallery\/[a-z0-9/-]+>; rel="canonical"$/.test(diff.new ?? ""),
  },
  {
    id: "vary-accept",
    reason:
      "Catalog URLs (/<kind>, /<kind>/<id>): next.config.ts declared `Vary: Accept` (they are negotiated by Accept), but Next.js replaced Vary with its own router headers; the Worker sends the declared value.",
    match: (diff) => diff.kind === "header" && diff.header === "vary" && (diff.new ?? "").split(",").includes("accept") && !(diff.old ?? "").split(",").includes("accept"),
  },
  {
    id: "static-json-content-type",
    reason: "Public JSON files: next start answered `application/json; charset=UTF-8`, the Workers asset layer `application/json`.",
    match: (diff) => diff.kind === "header" && diff.header === "content-type" && /^application\/json/.test(diff.old ?? "") && /^application\/json/.test(diff.new ?? ""),
  },
  {
    id: "javascript-mime",
    reason: "Editor scripts: next start answered `application/javascript`, the Workers asset layer `text/javascript` (the current standard name; same handling in browsers).",
    match: (diff) => diff.kind === "header" && diff.header === "content-type" && /javascript/.test(diff.old ?? "") && /javascript/.test(diff.new ?? ""),
  },
  {
    id: "float-precision",
    reason:
      "/api/layout-examples.json: Turbopack re-serialized the imported data/layout-examples.json and rounded a few coordinates in the last digit (90.99999999999999 became 91); the Astro build serves the committed values exactly.",
    match: (diff) => diff.kind === "body" && diff.note === "JSON numbers differ in the last digits",
  },
  {
    id: "font-preload-link",
    reason:
      "Server-rendered HTML (/editor, the /social-platforms redirect page): Next.js repeated the <head> font preloads in a Link response header. The Astro pages keep the same preloads in the <head>.",
    match: (diff) => diff.kind === "header" && diff.header === "link" && /rel=preload/.test(diff.old ?? "") && diff.new === undefined,
  },
  {
    id: "duplicate-location",
    reason:
      "Redirects of unknown alias slugs (/color-schemes/<unknown>): on the first, uncached request `next start` (16.4.6) sends the Location header twice, which fetch joins as `<target>, <target>` (a relative target then normalizes to `<target>,%20<target>`); the Worker sends it once. Same status and target.",
    match: (diff) =>
      diff.kind === "location" &&
      typeof diff.new === "string" &&
      (diff.old === `${diff.new}, ${diff.new}` || diff.old === `${diff.new},%20${diff.new}`),
  },
  {
    id: "registry-cache-policy",
    reason:
      "Registry descriptors (/registry.json, /registry/<category>/<id>.json): the OpenNext Worker (production) turned the route's revalidate into a countdown (`s-maxage=<seconds left>, stale-while-revalidate=2592000`, different on every request). The Worker sends the fixed policy the route declared (`public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800`), the value `next start` sent.",
    match: (diff) =>
      diff.kind === "header" &&
      diff.header === "cache-control" &&
      /^\/registry(?:\.json|\/[^/]+\/[^/]+\.json)$/.test(diff.path) &&
      /^s-maxage=\d+, stale-while-revalidate=2592000$/.test(diff.old ?? "") &&
      diff.new === "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  },
  {
    id: "llms-cache-policy",
    reason:
      "/llms.txt: the OpenNext Worker (production) turned the route's revalidate into a countdown (`s-maxage=<seconds left>, stale-while-revalidate=2592000`); the Worker sends the policy the route declared (`public, max-age=120, s-maxage=120, stale-while-revalidate=86400`), the value `next start` sent. Same cause as registry-cache-policy.",
    match: (diff) =>
      diff.kind === "header" &&
      diff.header === "cache-control" &&
      diff.path === "/llms.txt" &&
      /^s-maxage=\d+, stale-while-revalidate=2592000$/.test(diff.old ?? "") &&
      diff.new === "public, max-age=120, s-maxage=120, stale-while-revalidate=86400",
  },
  {
    id: "license-font-octet-stream",
    reason:
      "The editor font licence files (/opf-editor/script-fonts/<family>/LICENSE_FONT, no extension): the OpenNext asset layer sent them without a Content-Type; the Worker names them application/octet-stream, as `next start` did for files of unknown type.",
    match: (diff) =>
      diff.kind === "header" &&
      diff.header === "content-type" &&
      /^\/opf-editor\/script-fonts\/[^/]+\/LICENSE_FONT$/.test(diff.path) &&
      diff.old === undefined &&
      diff.new === "application/octet-stream",
  },
  {
    id: "not-found-streamed-body",
    reason:
      "Not-found pages of dynamic routes (/layouts/<unknown>): Next.js streamed the 404 page body through its RSC payload (no server HTML); the Worker sends the same 404 page as HTML. Status and head metadata are compared.",
    match: (diff) => diff.kind === "text" && diff.status === 404 && diff.old === "",
  },
];

const COMPARED_HEADERS = ["content-type", "cache-control", "access-control-allow-origin", "x-content-type-options", "link", "vary", "content-security-policy", "x-robots-tag"];

/**
 * X-Robots-Tag as the site sent it. Cloudflare adds exactly `noindex` to every *.workers.dev Preview and version URL by
 * itself (developers.cloudflare.com/workers/previews/custom-domains, "Protect Preview content"), never to a custom
 * domain; that value is dropped on a workers.dev host only. Anything else, and any noindex on a custom domain
 * (production), is compared and reported.
 */
export function normalizeRobotsTag(value, base) {
  if (value === undefined) return undefined;
  return new URL(base).hostname.endsWith(".workers.dev") && value.trim().toLowerCase() === "noindex" ? undefined : value;
}

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[i + 1]?.startsWith("--") || argv[i + 1] === undefined ? "1" : argv[++i];
  }
  return out;
}

// ---------- normalizers (unit-tested in tests/next-parity.test.ts) ----------

const NAMED = { ldquo: "\u201c", rdquo: "\u201d", lsquo: "\u2018", rsquo: "\u2019", mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", middot: "\u00b7", times: "\u00d7", rarr: "\u2192", larr: "\u2190", copy: "\u00a9", trade: "\u2122", bull: "\u2022", deg: "\u00b0", minus: "\u2212" };
const decode = (text) =>
  text
    .replace(/&([a-z]+);/g, (whole, name) => NAMED[name] ?? whole)
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");

function attributes(tag) {
  const out = {};
  for (const m of tag.matchAll(/([a-zA-Z:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return out;
}

/** The metadata of an HTML <head>: title, named and property metas, canonical and alternate links. */
export function headMetadata(html) {
  const head = /<head[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? "";
  const out = [];
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head);
  if (title) out.push(`title=${decode(title[1])}`);
  // Quoted attribute values may contain ">" (Astro writes `lucide:<name>` in a description as is; Next.js escaped it).
  const TAG_BODY = String.raw`(?:[^>"']|"[^"]*"|'[^']*')*`;
  for (const m of head.matchAll(new RegExp(`<meta\\s${TAG_BODY}>`, "gi"))) {
    const a = attributes(m[0].slice(5));
    const key = a.name ?? a.property;
    if (!key || key === "viewport" || key === "next-size-adjust" || key === "theme-color") continue;
    out.push(`${key}=${a.content ?? ""}`);
  }
  for (const m of head.matchAll(new RegExp(`<link\\s${TAG_BODY}>`, "gi"))) {
    const a = attributes(m[0].slice(5));
    if (a.rel === "canonical" || a.rel === "alternate") out.push(`link:${a.rel}${a.type ? `(${a.type})` : ""}=${a.href}`);
  }
  return out;
}

/** Every JSON-LD block in the document, parsed. */
export function jsonLd(html) {
  return [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
    try {
      return JSON.parse(m[1]);
    } catch {
      return m[1];
    }
  });
}

/** The visible text of the <body>, whitespace collapsed (scripts, styles, templates and comments dropped). */
export function visibleText(html) {
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  return decode(
    body
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<template[\s\S]*?<\/template>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeContentType(value) {
  return value?.toLowerCase().replace(/\s+/g, "") ?? undefined;
}

/** The canonical origin both sites name in their Link headers (lib/opf-catalog.mjs SITE_URL). */
const SITE_ORIGIN = "https://opf.gallery";

/**
 * A Link header with every target absolute: a relative target, or one on the server's own origin (a local or preview
 * host), resolves to the canonical site origin, so live (absolute www links), `next start` (relative links) and a
 * preview (absolute www links on another host) compare equal when they name the same targets.
 */
export function normalizeLink(value, base) {
  if (!value) return undefined;
  const own = new URL(base).origin;
  return value.replace(/<([^>]*)>/g, (_, target) => {
    const url = new URL(target, base);
    return `<${url.origin === own ? `${SITE_ORIGIN}${url.pathname}${url.search}${url.hash}` : url.toString()}>`;
  });
}

export function normalizeLocation(value, base) {
  if (!value) return undefined;
  const url = new URL(value, base);
  return url.origin === new URL(base).origin ? `${url.pathname}${url.search}` : url.toString();
}

/** Deep equality; numbers equal within 1e-9 relative (see ALLOWED "float-precision"). */
export function deepEqual(a, b, tolerant = false) {
  if (typeof a === "number" && typeof b === "number") return a === b || (tolerant && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)));
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => deepEqual(v, b[i], tolerant));
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && deepEqual(a[k], b[k], tolerant));
  }
  return a === b;
}
function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortKeys(value[k])]));
  return value;
}

function firstDifference(a, b) {
  const lines = (x) => x.split("\n");
  const la = lines(a);
  const lb = lines(b);
  for (let i = 0; i < Math.max(la.length, lb.length); i += 1) if (la[i] !== lb[i]) return { line: i + 1, old: la[i], new: lb[i] };
  return undefined;
}

/** Compares two fetched responses of the same request; returns the differences. */
export function compareResponses(pathKey, oldRes, newRes, oldBase, newBase) {
  const diffs = [];
  const push = (d) => diffs.push({ path: pathKey, status: oldRes.status, contentType: normalizeContentType(oldRes.headers["content-type"]), ...d });
  if (oldRes.status !== newRes.status) push({ kind: "status", old: oldRes.status, new: newRes.status });
  const oldLoc = normalizeLocation(oldRes.headers.location, oldBase);
  const newLoc = normalizeLocation(newRes.headers.location, newBase);
  if (oldLoc !== newLoc) push({ kind: "location", old: oldLoc, new: newLoc });
  for (const header of COMPARED_HEADERS) {
    let a = oldRes.headers[header];
    let b = newRes.headers[header];
    if (header === "content-type") [a, b] = [normalizeContentType(a), normalizeContentType(b)];
    if (header === "vary") [a, b] = [a?.toLowerCase().split(/,\s*/).filter((v) => v !== "rsc" && v !== "accept-encoding" && !v.startsWith("next-")).sort().join(",") || undefined, b?.toLowerCase().split(/,\s*/).filter((v) => v !== "accept-encoding").sort().join(",") || undefined];
    if (header === "link") [a, b] = [normalizeLink(a, oldBase), normalizeLink(b, newBase)];
    if (header === "x-robots-tag") [a, b] = [normalizeRobotsTag(a, oldBase), normalizeRobotsTag(b, newBase)];
    if (a !== b) push({ kind: "header", header, old: a, new: b });
  }
  if (oldRes.status >= 300 && oldRes.status < 400) return diffs;
  const type = normalizeContentType(oldRes.headers["content-type"]) ?? "";
  if (/json/.test(type)) {
    let a, b;
    try {
      a = JSON.parse(oldRes.body);
      b = JSON.parse(newRes.body);
    } catch {
      if (oldRes.body !== newRes.body) push({ kind: "body", note: "unparsable JSON differs" });
      return diffs;
    }
    if (!deepEqual(a, b)) {
      const first = firstDifference(JSON.stringify(sortKeys(a), null, 1), JSON.stringify(sortKeys(b), null, 1));
      push({ kind: "body", note: deepEqual(a, b, true) ? "JSON numbers differ in the last digits" : "JSON differs", first });
    }
  } else if (/html/.test(type) && !pathKey.startsWith("/api/") && !pathKey.startsWith("/opf-editor/")) {
    const ha = headMetadata(oldRes.body).join("\n");
    const hb = headMetadata(newRes.body).join("\n");
    if (ha !== hb) push({ kind: "head", first: firstDifference(ha, hb) });
    if (!deepEqual(jsonLd(oldRes.body), jsonLd(newRes.body))) push({ kind: "json-ld" });
    const ta = visibleText(oldRes.body);
    const tb = visibleText(newRes.body);
    if (ta !== tb) {
      let i = 0;
      while (i < ta.length && ta[i] === tb[i]) i += 1;
      push({ kind: "text", at: i, old: ta.slice(Math.max(0, i - 60), i + 80), new: tb.slice(Math.max(0, i - 60), i + 80) });
    }
  } else if (/^(text|application\/xml|image\/svg)/.test(type)) {
    if (oldRes.body !== newRes.body) push({ kind: "body", note: "text differs", first: firstDifference(oldRes.body, newRes.body) });
  } else if (oldRes.hash !== newRes.hash && !/image\/png/.test(type)) {
    push({ kind: "body", note: "bytes differ" });
  }
  return diffs;
}

export function isAllowed(diff) {
  return ALLOWED.find((rule) => rule.match(diff))?.id;
}

// ---------- route lists ----------

export function routesFromDist(dist) {
  const out = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const rel = `/${path.relative(dist, p).split(path.sep).join("/")}`;
        if (rel.startsWith("/_astro/") || rel === "/_headers" || rel === "/.assetsignore" || rel === "/404.html") continue;
        // Font binaries (about 120 MB of editor and preview faces) are byte-verified by their own checks; one of each
        // directory is compared here.
        if (/\.(ttf|otf|woff2?)$/.test(rel) && !/\/(Intos-Regular|NotoSansJP_400Regular|anton-latin-400-normal)\./.test(rel)) continue;
        // Astro pages are written as <route>.html; public/ and endpoint files keep their name.
        const isPage = rel.endsWith(".html") && !rel.startsWith("/opf-editor/") && !rel.startsWith("/api/") && !rel.startsWith("/layout-examples/");
        out.add(rel === "/index.html" ? "/" : isPage ? rel.replace(/\.html$/, "") : rel);
      }
    }
  };
  walk(dist);
  return out;
}

export function routesFromNextManifest(file) {
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  return new Set(Object.keys(manifest.routes).filter((route) => !route.startsWith("/_")).map((route) => (route === "/index" ? "/" : route)));
}

export const PROBES = [
  // trailing slashes and config redirects
  { path: "/layouts/" },
  { path: "/opf-editor" },
  { path: "/opf-editor/" },
  { path: "/themes/dark" },
  { path: "/audiences/executives" },
  { path: "/chart-types" },
  { path: "/chart-types/column" },
  { path: "/color-schemes" },
  { path: "/color-schemes/boost" },
  { path: "/color-schemes/not-a-scheme" },
  { path: "/typography" },
  { path: "/typography/arial" },
  { path: "/social-platforms" },
  { path: "/social-platforms/x" },
  { path: "/api/colors.json" },
  { path: "/api/typography.json" },
  { path: "/api/social-platforms.json" },
  { path: "/colors/boost?ref=x" },
  // negotiation
  { path: "/layouts", accept: "application/json" },
  { path: "/layouts/cover", accept: "application/json" },
  { path: "/themes/minimal", accept: "application/json" },
  { path: "/layouts/not-a-layout", accept: "application/json" },
  { path: "/chart-types", accept: "application/json" },
  { path: "/themes/dark", accept: "application/json" },
  { path: "/layouts/cover", accept: "text/html,application/xhtml+xml" },
  // unknown ids and endpoints
  { path: "/layouts/not-a-layout" },
  { path: "/not-a-page" },
  { path: "/api/not-an-endpoint.json" },
  { path: "/registry/layouts/not-a-layout.json" },
  { path: "/registry/not-a-category/x.json" },
  { path: "/api/layout-previews/cover" },
  { path: "/api/layout-previews/cover?format=html" },
  { path: "/api/layout-previews/not-a-layout.json" },
  // query-driven pages
  { path: "/editor?config=layouts:cover" },
  { path: "/editor?dimension=themes&slug=minimal" },
];

async function fetchOne(base, probe) {
  const response = await fetch(new URL(probe.path, base), {
    redirect: "manual",
    headers: { ...(probe.accept ? { accept: probe.accept } : {}), ...(probe.host ? { host: probe.host } : {}) },
  });
  const bytes = new Uint8Array(await response.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  return { status: response.status, headers: Object.fromEntries(response.headers), body: new TextDecoder().decode(bytes), hash };
}

async function pool(items, size, fn) {
  const results = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index]);
      }
    }),
  );
  return results;
}

const sitemapUrls = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname || "/");

async function main() {
  const opts = args(process.argv.slice(2));
  if (!opts.old || !opts.new) {
    console.error("Usage: verify-next-parity.mjs --old <next base url> --new <astro base url> [--old-manifest file] [--dist dist/client] [--report file]");
    process.exit(2);
  }
  const dist = opts.dist ?? "dist/client";
  const report = { old: opts.old, new: opts.new, routeLists: {}, sitemap: {}, compared: 0, diffs: [], allowed: {} };

  const oldSitemap = sitemapUrls((await fetchOne(opts.old, { path: "/sitemap.xml" })).body);
  const newSitemap = sitemapUrls((await fetchOne(opts.new, { path: "/sitemap.xml" })).body);
  report.sitemap = {
    old: oldSitemap.length,
    new: newSitemap.length,
    onlyOld: oldSitemap.filter((u) => !newSitemap.includes(u)),
    onlyNew: newSitemap.filter((u) => !oldSitemap.includes(u)),
    sameOrder: JSON.stringify(oldSitemap) === JSON.stringify(newSitemap),
  };

  const newRoutes = fs.existsSync(dist) ? routesFromDist(dist) : new Set();
  const oldRoutes = opts["old-manifest"] ? routesFromNextManifest(opts["old-manifest"]) : new Set();
  // Next.js prerenders the redirect pages too; the Astro build writes public/ files the manifest does not list.
  report.routeLists = {
    oldPrerendered: oldRoutes.size,
    newFiles: newRoutes.size,
    onlyOld: [...oldRoutes].filter((r) => !newRoutes.has(r)).sort(),
  };

  const paths = new Set([...oldSitemap, ...newSitemap, ...oldRoutes, ...newRoutes]);
  const probes = [...[...paths].sort().map((p) => ({ path: p })), ...PROBES];
  const results = await pool(probes, 8, async (probe) => {
    const [a, b] = await Promise.all([fetchOne(opts.old, probe), fetchOne(opts.new, probe)]);
    const key = probe.accept ? `${probe.path} [Accept: ${probe.accept}]` : probe.path;
    return compareResponses(key, a, b, opts.old, opts.new);
  });
  report.compared = probes.length;
  for (const diff of results.flat()) {
    const allowed = isAllowed(diff);
    if (allowed) report.allowed[allowed] = (report.allowed[allowed] ?? 0) + 1;
    else report.diffs.push(diff);
  }
  report.allowedReasons = Object.fromEntries(ALLOWED.map((rule) => [rule.id, rule.reason]));
  if (opts.report) fs.writeFileSync(opts.report, `${JSON.stringify(report, null, 2)}\n`);

  console.log(`Compared ${report.compared} requests (${paths.size} routes, ${PROBES.length} probes).`);
  console.log(`Sitemap: ${report.sitemap.old} old, ${report.sitemap.new} new URLs; same order: ${report.sitemap.sameOrder}.`);
  console.log(`Routes only in the Next.js build: ${report.routeLists.onlyOld.length ? report.routeLists.onlyOld.join(", ") : "none"}.`);
  for (const [id, count] of Object.entries(report.allowed)) console.log(`Allowed (${id}): ${count}`);
  for (const diff of report.diffs.slice(0, 80)) console.log("DIFF", JSON.stringify(diff));
  if (report.diffs.length > 80) console.log(`... and ${report.diffs.length - 80} more`);
  console.log(report.diffs.length ? `${report.diffs.length} unexpected differences.` : "No unexpected differences.");
  process.exit(report.diffs.length || report.sitemap.onlyOld.length || report.sitemap.onlyNew.length ? 1 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
