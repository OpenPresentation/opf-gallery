#!/usr/bin/env node
// The gallery's icon sets (LH-159), served as published catalog files: public/icon-sets/index.json and
// public/icon-sets/<id>.json, copied from the installed @openpresentation/gallery (its `catalogIndexes.iconSets` and the
// `galleryIconSets` loaders). The files are about 2.3 MB of SVG path data, so they are never committed: `predev` and
// `prebuild` write them, and the copy is checked against the package index's content hash, like every catalog kind.
//
//   node scripts/prepare-icon-sets.mjs           write the files
//   node scripts/prepare-icon-sets.mjs --check   fail when a written file differs from what the package gives
import fs from "node:fs/promises";
import path from "node:path";
import { catalogIndexes } from "@openpresentation/gallery";
import { galleryIconSets } from "@openpresentation/gallery/icon-sets";
import { validateCatalogRecord } from "@openpresentation/opf";
import { catalogContentSha256 } from "../lib/opf-catalog.mjs";

const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "public", "icon-sets");
const check = process.argv.includes("--check");
const RECORD_SCHEMA = "https://openpresentation.org/schema/opf-icon-set/v1";
const ALLOWED_LICENSES = new Set(["ISC", "MIT", "Apache-2.0", "CC0-1.0"]);

const index = catalogIndexes.iconSets;
if (!index) throw new Error("The installed @openpresentation/gallery has no icon sets (0.33.0 or later is needed).");
// Since 0.34 `galleryIconSets()` reads the installed files: a loader gives the set's index (with `names`) alone, and every icon
// and keyword when asked for them. The published record is that, without `names`.
const loaders = galleryIconSets().iconSets;
const records = [];
for (const entry of index.records) {
  const load = loaders[entry.id];
  if (!load) throw new Error(`galleryIconSets has no loader for ${entry.id}`);
  const { names } = await load();
  const { names: _names, errors, ...record } = await load({ icons: names, keywords: true });
  if (errors && Object.keys(errors).length > 0) throw new Error(`${entry.id}: ${Object.values(errors)[0]}`);
  if (!ALLOWED_LICENSES.has(record.license)) throw new Error(`${entry.id}: license ${record.license} is not one the gallery publishes`);
  const pure = { $schema: RECORD_SCHEMA, id: entry.id, ...record };
  const result = validateCatalogRecord("iconSets", pure);
  if (!result.valid) throw new Error(`${entry.id}: invalid icon-set record: ${JSON.stringify(result.findings.slice(0, 3))}`);
  records.push(pure);
}
if (catalogContentSha256(records) !== index.contentSha256) throw new Error("Icon sets differ from the package index content hash");

const outputs = new Map([[path.join(dir, "index.json"), `${JSON.stringify(index, null, 2)}\n`]]);
for (const record of records) outputs.set(path.join(dir, `${record.id}.json`), `${JSON.stringify(record)}\n`);
if (!check) await fs.mkdir(dir, { recursive: true });
for (const [file, text] of outputs) {
  if (check) {
    const current = await fs.readFile(file, "utf8").catch(() => null);
    if (current !== text) throw new Error(`Stale or missing ${path.relative(root, file)}: run node scripts/prepare-icon-sets.mjs`);
  } else await fs.writeFile(file, text);
}
const count = records.reduce((sum, record) => sum + Object.keys(record.icons).length, 0);
console.log(`${check ? "Verified" : "Wrote"} ${records.length} icon sets (${count} icons) in public/icon-sets/ from @openpresentation/gallery.`);
