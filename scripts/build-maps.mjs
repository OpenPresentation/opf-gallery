#!/usr/bin/env node
// Draws the maps of /maps for the public picture store (docs/picture-store.md) and writes data/maps/list.json, the list the site
// and its Worker read. The drawings are not in this repository and not on the Worker. Uploads nothing.
//
//   node scripts/build-maps.mjs <empty folder for the store>    draw the files and write the list
//   node scripts/build-maps.mjs --check                         fail when the code draws something the list does not name
//
// Upload the files before the site that lists them is published. A changed map gets a new name; its old file stays in the store.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { libraryMaps } from "./library-maps.mjs";

const LIST = new URL("../data/maps/list.json", import.meta.url);
const LIBRARY = "opf-maps";
const hashOf = (svg) => createHash("sha256").update(svg).digest("hex").slice(0, 12);

/** The list as the drawings of `maps` give it: one map a line. */
export function listOf(maps) {
  const ids = new Set();
  const lines = maps.map(({ svg, kind, ...map }) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(map.id) || ids.has(map.id)) throw new Error(`Bad or repeated id ${map.id}`);
    if (/<script|<foreignObject|\son\w+=|href=/i.test(svg)) throw new Error(`${map.id}: the drawing holds a script or a link`);
    ids.add(map.id);
    return JSON.stringify({ ...map, group: kind, bytes: Buffer.byteLength(svg), hash: hashOf(svg) });
  });
  return `[\n${lines.join(",\n")}\n]\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const target = process.argv[2];
  if (!target) throw new Error("Name an empty folder for the store, or --check");
  const maps = libraryMaps(), list = listOf(maps);
  if (target === "--check") {
    if (fs.readFileSync(LIST, "utf8") !== list) throw new Error("data/maps/list.json does not match the drawings. Run scripts/build-maps.mjs and upload the new files.");
  } else {
    const dir = path.join(target, LIBRARY);
    fs.mkdirSync(dir, { recursive: true });
    if (fs.readdirSync(dir).length) throw new Error(`${dir} is not empty`);
    for (const { id, svg } of maps) fs.writeFileSync(path.join(dir, `${id}.${hashOf(svg)}.svg`), svg);
    fs.writeFileSync(LIST, list);
  }
  console.log(`${maps.length} maps, ${(maps.reduce((sum, { svg }) => sum + Buffer.byteLength(svg), 0) / 1e6).toFixed(0)} MB`);
}
