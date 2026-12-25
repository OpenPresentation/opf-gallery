// Chart previews, stock photos and graphics are checked into public/media and served by the gallery at /media/<key>.
//
// Fails when
//   - a file under data/ or public/ (or, with --built, a build output directory) references the Xano media host
//     (xano.storyd.ai, or a *.xano.io / *.xano.com / *.xano.dev host);
//   - a https://opf.gallery/media/<key> URL in data/ names a key that neither media/manifest.json nor media/stock.json lists;
//   - a manifest entry is malformed: key not `<folder>/<id>.<first 12 hex of sha256>.<ext>`, bad digest, duplicate key.
//
// The manifests (media/manifest.json for charts, media/stock.json for photos and graphics) are the source of truth for the
// published media (docs/cloudflare.md).
// The scan identifies media hosts independently of unrelated page links.
//
// Usage:
//   node scripts/check-media-urls.mjs                  data/, public/ and the manifest
//   node scripts/check-media-urls.mjs --built <dir>... also scan build output directories
//
// Host names are assembled from parts so this file does not match its own rule.
import { SITE_URL, DEFAULT_GALLERY_ORIGIN } from "../lib/gallery-site.mjs";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dot = (...parts) => parts.join(".");
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Start the variable-length branch only at a label boundary. Retrying a greedy label
// from every byte of a large inline/base64 payload makes a no-match scan quadratic.
export const FORBIDDEN_MEDIA_HOST = new RegExp(
  `(?:${escapeRe(dot("xano", "storyd", "ai"))}|(?<![a-z0-9-])[a-z0-9-]+\\.${escapeRe("xano")}\\.(?:io|com|dev))`,
  "i",
);
const mediaOrigins = [...new Set([DEFAULT_GALLERY_ORIGIN, SITE_URL])].map(escapeRe).join("|");
export const MEDIA_URL = new RegExp(`(?:${mediaOrigins})/media/` + /([^\s"'<>)\\]+)/.source, "g");
const KEY_PATTERN = /^(?:chart-previews|graphics|photos)\/([a-z0-9][a-z0-9-]*)\.([0-9a-f]{12})\.(png|svg|jpg|avif)$/;
const CONTENT_TYPES = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", avif: "image/avif" };
const TEXT_EXTENSIONS = new Set([".json", ".js", ".mjs", ".txt", ".html", ".md", ".svg", ".xml", ".css", ".rsc", ".map", ".meta", ".body"]);

/** @returns {string[]} problems found in the manifest entries. */
export function manifestProblems(manifest) {
  const problems = [];
  if (!Array.isArray(manifest)) return ["media/manifest.json must be an array"];
  const seen = new Set();
  for (const entry of manifest) {
    const where = `media/manifest.json ${entry?.key ?? "(no key)"}`;
    const match = KEY_PATTERN.exec(entry?.key ?? "");
    if (!match) problems.push(`${where}: key must be <chart-previews|graphics|photos>/<id>.<12 hex>.<png|svg|jpg|avif>`);
    if (seen.has(entry?.key)) problems.push(`${where}: duplicate key`);
    seen.add(entry?.key);
    if (!/^[0-9a-f]{64}$/.test(entry?.sha256 ?? "")) problems.push(`${where}: sha256 must be 64 hex characters`);
    else if (match && !entry.sha256.startsWith(match[2])) problems.push(`${where}: key hash ${match[2]} is not the start of sha256 ${entry.sha256}`);
    if (!Number.isInteger(entry?.bytes) || entry.bytes <= 0) problems.push(`${where}: bytes must be a positive integer`);
    const expected = match ? CONTENT_TYPES[match[3]] : null;
    if (expected && entry.contentType !== expected) problems.push(`${where}: contentType must be ${expected}`);
  }
  return problems;
}

/** @returns {string[]} problems found in one file's text. */
export function textProblems(file, text, keys, { checkKeys }) {
  const problems = [];
  const host = FORBIDDEN_MEDIA_HOST.exec(text);
  if (host) problems.push(`${file}: references the Xano media host ${host[0]}; serve it from /media/<key> instead`);
  if (checkKeys) {
    for (const match of text.matchAll(MEDIA_URL)) {
      if (!keys.has(match[1])) problems.push(`${file}: ${match[0]} is not in media/manifest.json`);
    }
  }
  return problems;
}

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) yield* walk(full);
    else if (TEXT_EXTENSIONS.has(path.extname(name))) yield full;
  }
}

export function run(root, builtDirs = []) {
  const manifestFile = path.join(root, "media/manifest.json");
  const stockFile = path.join(root, "media/stock.json");
  const manifest = [manifestFile, stockFile].filter((file) => existsSync(file)).flatMap((file) => JSON.parse(readFileSync(file, "utf8")));
  const problems = manifestProblems(manifest);
  const keys = new Set(manifest.map((entry) => entry.key));
  for (const entry of manifest) {
    if (!KEY_PATTERN.test(entry?.key ?? "")) continue;
    const file = path.join(root, "public/media", entry.key);
    if (!existsSync(file)) {
      problems.push(`Missing media file: public/media/${entry.key}`);
      continue;
    }
    const bytes = readFileSync(file);
    if (bytes.length !== entry.bytes || createHash("sha256").update(bytes).digest("hex") !== entry.sha256) {
      problems.push(`Media file differs from the manifest: public/media/${entry.key}`);
    }
  }
  let scanned = 0;
  const scan = (dir, checkKeys) => {
    for (const file of walk(dir)) {
      scanned += 1;
      problems.push(...textProblems(path.relative(root, file), readFileSync(file, "utf8"), keys, { checkKeys }));
    }
  };
  scan(path.join(root, "data"), true);
  scan(path.join(root, "public"), true);
  for (const dir of builtDirs) {
    if (!existsSync(dir)) problems.push(`${dir}: build output directory does not exist`);
    scan(path.resolve(dir), false);
  }
  return { problems, scanned, keys: keys.size };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const args = process.argv.slice(2);
  const built = args.includes("--built") ? args.slice(args.indexOf("--built") + 1) : [];
  const { problems, scanned, keys } = run(root, built);
  if (problems.length) {
    console.error(`Media URL check failed:\n${problems.map((problem) => `  ${problem}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`Media URLs: ${scanned} files scanned, no Xano host, ${keys} manifest keys.`);
}
