import { SITE_URL } from "../lib/gallery-site.mjs";
/**
 * Ensures every slug published under /registry/{category}/*.json is backed
 * by the same item list the gallery uses for static params (DAT-2258).
 *
 * After local checks, optionally compares counts to live `registry.json`
 * (default https://opf.gallery/registry.json).
 *
 * Run: node scripts/verify-registry-gallery-parity.mjs
 *
 * Env:
 *   VERIFY_GALLERY_REGISTRY_URL — override prod registry.json URL
 *   SKIP_VERIFY_GALLERY_REGISTRY_REMOTE=1 — skip fetch (offline / air-gapped)
 *   FORCE_VERIFY_GALLERY_REGISTRY_REMOTE=1 — in CI, run prod fetch anyway (deploy
 *     is known to match this commit, e.g. manual workflow_dispatch)
 *
 * In CI, prod fetch is skipped by default: Vercel can lag `git push` by minutes,
 * so comparing fresh `data/*.json` to prod `registry.json` flakes on green merges.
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

const layouts = load("layouts.json").items;
const colors = load("color-schemes.json").items;
const fontSchemes = load("font-schemes.json").items;
const backgrounds = load("backgrounds.json").items;
const narratives = load("narratives.json").items;
const charts = load("charts.json").items;
const themes = load("themes.json").items;

const registryBacked = [
  { category: "layouts", slugs: itemSlugs(layouts) },
  { category: "color-schemes", slugs: itemSlugs(colors) },
  { category: "font-schemes", slugs: itemSlugs(fontSchemes) },
  { category: "backgrounds", slugs: itemSlugs(backgrounds) },
  { category: "narratives", slugs: itemSlugs(narratives) },
  { category: "charts", slugs: itemSlugs(charts) },
  { category: "themes", slugs: itemSlugs(themes) },
];

function assertUnique(label, slugs) {
  const seen = new Set();
  for (const slug of slugs) {
    if (seen.has(slug)) {
      throw new Error(`${label}: duplicate slug "${slug}"`);
    }
    seen.add(slug);
  }
}

let failed = false;

for (const { category, slugs } of registryBacked) {
  try {
    assertUnique(category, slugs);
  } catch (err) {
    console.error(err.message);
    failed = true;
  }
}

const expectedTotal = registryBacked.reduce((n, row) => n + row.slugs.length, 0);

if (expectedTotal === 0) {
  console.error("Parity check: no registry-backed items found (unexpected).");
  process.exit(1);
}

console.log(
  `Registry-backed item counts: ${registryBacked
    .map((row) => `${row.category}=${row.slugs.length}`)
    .join(", ")} (total ${expectedTotal})`,
);

if (failed) {
  process.exit(1);
}

async function verifyProdRegistryJson() {
  if (process.env.SKIP_VERIFY_GALLERY_REGISTRY_REMOTE === "1") {
    console.log("Skip prod registry.json parity (SKIP_VERIFY_GALLERY_REGISTRY_REMOTE=1).");
    return;
  }

  if (process.env.CI === "true" && process.env.FORCE_VERIFY_GALLERY_REGISTRY_REMOTE !== "1") {
    console.log(
      "Skip prod registry.json parity in CI (deploy may lag push). Run locally, or set FORCE_VERIFY_GALLERY_REGISTRY_REMOTE=1 when prod matches this commit.",
    );
    return;
  }

  const url = process.env.VERIFY_GALLERY_REGISTRY_URL ?? `${SITE_URL}/registry.json`;
  let res;
  try {
    res = await fetch(url, { redirect: "follow", headers: { Accept: "application/json" } });
  } catch (err) {
    console.error(`prod registry.json: fetch failed (${url}): ${err instanceof Error ? err.message : String(err)}`);
    failed = true;
    return;
  }

  if (!res.ok) {
    console.error(`prod registry.json: HTTP ${res.status} from ${url}`);
    failed = true;
    return;
  }

  let doc;
  try {
    doc = await res.json();
  } catch {
    console.error(`prod registry.json: invalid JSON (${url})`);
    failed = true;
    return;
  }

  const items = doc.items;
  if (!Array.isArray(items)) {
    console.error("prod registry.json: missing items array");
    failed = true;
    return;
  }

  const remoteByCategory = new Map();
  const slugSeen = new Set();

  for (const item of items) {
    const ru = item.registry_url;
    if (typeof ru !== "string") {
      console.error("prod registry.json: item missing registry_url");
      failed = true;
      continue;
    }
    const m = ru.match(/\/registry\/([^/]+)\/([^/]+?)\.json(?:$|[?#])/);
    if (!m) {
      console.error(`prod registry.json: unparseable registry_url: ${ru}`);
      failed = true;
      continue;
    }
    const [, category, slug] = m;
    remoteByCategory.set(category, (remoteByCategory.get(category) ?? 0) + 1);
    const key = `${category}/${slug}`;
    if (slugSeen.has(key)) {
      console.error(`prod registry.json: duplicate ${key}`);
      failed = true;
    }
    slugSeen.add(key);
  }

  for (const { category, slugs } of registryBacked) {
    const n = remoteByCategory.get(category) ?? 0;
    if (n !== slugs.length) {
      console.error(`prod registry.json: category ${category} expected ${slugs.length} items, got ${n} (${url})`);
      failed = true;
    }
  }

  for (const [cat, count] of remoteByCategory) {
    const cfg = registryBacked.find((r) => r.category === cat);
    if (!cfg) {
      console.error(`prod registry.json: unexpected category "${cat}" (${count} items)`);
      failed = true;
    }
  }

  if (items.length !== expectedTotal) {
    console.error(`prod registry.json: total items ${items.length} != expected ${expectedTotal} (${url})`);
    failed = true;
  }

  if (!failed) {
    console.log(`OK — prod registry.json parity (${items.length} items) at ${url}`);
  }
}

async function main() {
  await verifyProdRegistryJson();
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
