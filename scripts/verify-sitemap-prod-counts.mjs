import { SITE_URL } from "../lib/gallery-site.mjs";
/**
 * Fetches live sitemap.xml and checks per-dimension <loc> counts match data/*.json
 * (DAT-2258 — every canonical registry-backed page is discoverable).
 *
 *   node scripts/verify-sitemap-prod-counts.mjs
 *
 * Env:
 *   GALLERY_BASE — default https://opf.gallery
 *   SKIP_VERIFY_SITEMAP_REMOTE=1 — exit 0 without fetching (offline)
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

if (process.env.SKIP_VERIFY_SITEMAP_REMOTE === "1") {
  console.log("Skip prod sitemap check (SKIP_VERIFY_SITEMAP_REMOTE=1).");
  process.exit(0);
}

const base = (process.env.GALLERY_BASE ?? SITE_URL).replace(/\/$/, "");
const sitemapUrl = `${base}/sitemap.xml`;

const res = await fetch(sitemapUrl, { redirect: "follow" });

if (!res.ok) {
  console.error(`GET ${sitemapUrl} failed: HTTP ${res.status}`);
  process.exit(1);
}

const xml = await res.text();
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

function countPathPrefix(prefix) {
  const needle = `${base}${prefix}`;
  return locs.filter((u) => u.startsWith(needle) && !u.endsWith(".json")).length;
}

const layouts = itemSlugs(load("layouts.json").items);
const colors = itemSlugs(load("color-schemes.json").items);
const fontData = load("font-schemes.json");
const fontPrimary = itemSlugs(fontData.items);
const fontLegacy = itemSlugs(fontData.legacyItems ?? []);
const fontTotal = fontPrimary.length + fontLegacy.length;
const backgrounds = itemSlugs(load("backgrounds.json").items);
const narratives = itemSlugs(load("narratives.json").items);
const charts = itemSlugs(load("charts.json").items);
const themes = itemSlugs(load("themes.json").items);

const checks = [
  ["layouts", `/layouts/`, layouts.length, "exact"],
  ["colors", `/colors/`, colors.length, "exact"],
  ["color-schemes (redirect alias)", `/color-schemes/`, 0, "exact"],
  ["themes", `/themes/`, themes.length, "exact"],
  ["charts", `/charts/`, charts.length, "exact"],
  ["backgrounds", `/backgrounds/`, backgrounds.length, "exact"],
  ["narratives", `/narratives/`, narratives.length, "exact"],
  ["font-schemes", `/font-schemes/`, fontTotal, "exact"],
  ["typography (redirect alias)", `/typography/`, 0, "exact"],
];

let failed = false;

for (const [label, prefix, expected, mode] of checks) {
  const n = countPathPrefix(prefix);

  if (mode === "exact" && n !== expected) {
    console.error(`${label}: sitemap has ${n} URLs under ${prefix}, expected ${expected}`);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}

console.log(
  `OK — ${sitemapUrl} registry-backed dimension URL counts match data/*.json (${checks.length} checks).`,
);
