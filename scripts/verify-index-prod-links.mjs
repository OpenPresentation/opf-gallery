import { SITE_URL } from "../lib/gallery-site.mjs";
/**
 * Fetches live category index pages and asserts every href to a detail slug
 * matches the slug set from data/*.json (DAT-2258 — index lists all items).
 *
 *   node scripts/verify-index-prod-links.mjs
 *
 * Env:
 *   GALLERY_BASE — default https://opf.gallery
 *   SKIP_VERIFY_INDEX_PROD_LINKS=1 — exit 0 without fetching
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function load(name) {
  return JSON.parse(readFileSync(join(root, "data", name), "utf8"));
}

function itemSlugs(items) {
  return items.map((row) => row.slug ?? row.id).filter(Boolean);
}

function slugSetFromData() {
  const fontData = load("font-schemes.json");
  const fontPrimary = itemSlugs(fontData.items);
  const fontLegacy = itemSlugs(fontData.legacyItems ?? []);
  const fontAll = [...new Set([...fontPrimary, ...fontLegacy])];

  return {
    layouts: new Set(itemSlugs(load("layouts.json").items)),
    colors: new Set(itemSlugs(load("color-schemes.json").items)),
    themes: new Set(itemSlugs(load("themes.json").items)),
    charts: new Set(itemSlugs(load("charts.json").items)),
    backgrounds: new Set(itemSlugs(load("backgrounds.json").items)),
    narratives: new Set(itemSlugs(load("narratives.json").items)),
    "font-schemes": new Set(fontAll),
  };
}

function extractLinkedSlugs(html, base, segment) {
  const slugs = new Set();
  const escBase = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`href="/${segment}/([a-z0-9-]+)"`, "gi"),
    new RegExp(`href="${escBase}/${segment}/([a-z0-9-]+)"`, "gi"),
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(html))) {
      slugs.add(m[1]);
    }
  }
  return slugs;
}

function assertSameSet(label, indexPath, expected, actual) {
  const missing = [...expected].filter((s) => !actual.has(s)).sort();
  const extra = [...actual].filter((s) => !expected.has(s)).sort();

  if (missing.length || extra.length) {
    const parts = [];
    if (missing.length) {
      parts.push(`missing (${missing.length}): ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? "…" : ""}`);
    }
    if (extra.length) {
      parts.push(`extra (${extra.length}): ${extra.slice(0, 8).join(", ")}${extra.length > 8 ? "…" : ""}`);
    }
    console.error(`${label} ${indexPath}: ${parts.join(" | ")}`);
    return false;
  }
  return true;
}

if (process.env.SKIP_VERIFY_INDEX_PROD_LINKS === "1") {
  console.log("Skip prod index link check (SKIP_VERIFY_INDEX_PROD_LINKS=1).");
  process.exit(0);
}

const base = (process.env.GALLERY_BASE ?? SITE_URL).replace(/\/$/, "");
const expectedBySegment = slugSetFromData();

const checks = [
  ["layouts", "/layouts/", "layouts"],
  ["colors", "/colors/", "colors"],
  ["themes", "/themes/", "themes"],
  ["charts", "/charts/", "charts"],
  ["backgrounds", "/backgrounds/", "backgrounds"],
  ["narratives", "/narratives/", "narratives"],
  ["font-schemes", "/font-schemes/", "font-schemes"],
];

let failed = false;

for (const [label, path, segment] of checks) {
  const url = `${base}${path.replace(/\/$/, "")}`;
  const res = await fetch(url, { redirect: "follow" });

  if (!res.ok) {
    console.error(`GET ${url} failed: HTTP ${res.status}`);
    failed = true;
    continue;
  }

  const html = await res.text();
  const linked = extractLinkedSlugs(html, base, segment);
  const expected = expectedBySegment[segment];

  if (!assertSameSet(label, path, expected, linked)) {
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}

console.log(
  `OK — ${base} index pages link exactly the ${checks.length} registry-backed slug sets from data/*.json.`,
);
