#!/usr/bin/env node
// The picture libraries of /maps, /flags, /logos, /illustrations and /stickers: public/libraries/<library>/<id>.svg and
// index.json. They come from pinned npm packages, data/illustrations/ and scripts/library-maps.mjs, so they are never
// committed: `predev` and `prebuild` write them. An id is part of a public address that decks link to, so it stays the same.
//
//   node scripts/prepare-libraries.mjs            write the files; fails when a count differs from data/libraries.json
//   node scripts/prepare-libraries.mjs --counts   also write the counts and package versions into data/libraries.json
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import * as simpleIcons from "simple-icons";
import { libraryMaps } from "./library-maps.mjs";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "public", "libraries");
const dataFile = path.join(root, "data", "libraries.json");
const data = JSON.parse(fs.readFileSync(dataFile, "utf8"));
const sentence = (id) => { const text = id.replace(/-/g, " "); return text[0].toUpperCase() + text.slice(1); };
const regions = new Intl.DisplayNames(["en"], { type: "region" });

function iconify(name) {
  const set = require(`${name}/icons.json`);
  return Object.entries(set.icons).filter(([, icon]) => !icon.hidden).map(([id, icon]) => {
    const width = icon.width ?? set.width ?? 16;
    const height = icon.height ?? set.height ?? 16;
    const box = [icon.left ?? set.left ?? 0, icon.top ?? set.top ?? 0, width, height].join(" ");
    return { id, width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${box}">${icon.body}</svg>` };
  });
}

// The codes of the places both flag libraries draw. Circle Flags also has flags for languages and movements under short codes.
const flagIds = new Set(iconify("@iconify-json/flag").flatMap(({ id }) => /^([a-z]{2})-4x3$/.exec(id)?.[1] ?? []).filter((code) => code !== "un" && code !== "eu" && code !== "xx" && code !== "pc"));
const flagNames = {
  eu: "European Union", un: "United Nations", "gb-eng": "England", "gb-nir": "Northern Ireland", "gb-sct": "Scotland", "gb-wls": "Wales",
  cd: "Democratic Republic of the Congo", cg: "Republic of the Congo", hk: "Hong Kong", mo: "Macao", mm: "Myanmar", ps: "Palestine",
};
const flags = (items) => items
  .filter(({ id }) => flagIds.has(id) || flagNames[id])
  .map((item) => ({ ...item, name: flagNames[item.id] ?? regions.of(item.id.toUpperCase()), tags: [item.id, "country"] }));

// Owners who ask not to be in open logo libraries: the page links to their own logo pages instead.
const OWNER_ONLY = /^(adobe|amazon|aws|linkedin|microsoft|oracle|salesforce)(-|$)/;
const LARGEST_LOGO = 150_000;
const NOT_FOR_REUSE = /-(NC|ND)(-|$)/;

const sources = {
  "opf-maps": () => libraryMaps().map(({ kind, ...map }) => ({ ...map, group: kind })),
  "circle-flags": () => flags(iconify("@iconify-json/circle-flags")),
  "flag-icons": () => flags(iconify("@iconify-json/flag").filter(({ id }) => id.endsWith("-4x3")).map((item) => ({ ...item, id: item.id.slice(0, -4) }))),
  "svg-logos": () => iconify("@iconify-json/logos").filter(({ id, svg }) => !OWNER_ONLY.test(id) && svg.length <= LARGEST_LOGO)
    .map((item) => ({ ...item, name: item.id.endsWith("-icon") ? `${sentence(item.id.slice(0, -5))} symbol` : sentence(item.id) })),
  "simple-icons": () => Object.values(simpleIcons).filter((icon) => icon?.slug && !NOT_FOR_REUSE.test(icon.license?.type ?? ""))
    .map(({ slug, title, hex, path: d }) => ({ id: slug, name: title, width: 24, height: 24, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#${hex}" d="${d}"/></svg>` })),
  "open-peeps": () => illustrations("open-peeps"),
  "open-doodles": () => illustrations("open-doodles"),
  "fluent-emoji": () => {
    const { categories } = require("@iconify-json/fluent-emoji-flat/metadata.json");
    const group = new Map(Object.entries(categories).flatMap(([name, ids]) => ids.map((id) => [id, name.replace("Smileys & Emotion", "Faces and Feelings").replace("People & Body", "People").replace(" & ", " and ")])));
    return iconify("@iconify-json/fluent-emoji-flat")
      .filter(({ id }) => !/(^|-)(light|medium|dark)(-|$)|skin-tone/.test(id.replace(/^(light-bulb|dark-skin)/, "")) && id !== "middle-finger" && group.get(id) !== "Flags")
      .map((item) => ({ ...item, name: sentence(item.id), group: group.get(item.id) ?? "Symbols" }));
  },
};
function illustrations(library) {
  const dir = path.join(root, "data", "illustrations", library);
  return Object.entries(JSON.parse(fs.readFileSync(path.join(dir, "names.json"), "utf8"))).map(([id, name]) => {
    const svg = fs.readFileSync(path.join(dir, `${id}.svg`), "utf8").trim();
    const [, , width, height] = /viewBox="([^"]+)"/.exec(svg)[1].split(/[\s,]+/).map(Number);
    return { id, name, width, height, svg };
  });
}

fs.rmSync(out, { recursive: true, force: true });
const write = process.argv.includes("--counts");
let total = 0;
for (const library of data.libraries) {
  const items = sources[library.id]();
  const dir = path.join(out, library.id);
  fs.mkdirSync(dir, { recursive: true });
  const ids = new Set();
  for (const { id, svg } of items) {
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(id) || ids.has(id)) throw new Error(`${library.id}: bad or repeated id ${id}`);
    if (/<script|<foreignObject|\son\w+=|href="(?!#|data:image\/)/i.test(svg)) throw new Error(`${library.id}/${id}: the drawing holds a script or a link`);
    ids.add(id);
    fs.writeFileSync(path.join(dir, `${id}.svg`), svg);
  }
  const sorted = library.id === "opf-maps" ? items : items.sort((a, b) => a.name.localeCompare(b.name, "en"));
  const list = sorted.map(({ svg, ...item }) => ({ ...item, bytes: Buffer.byteLength(svg) }));
  if (write) {
    library.count = list.length;
    if (library.package) library.version = JSON.parse(fs.readFileSync(path.join(root, "node_modules", library.package, "package.json"), "utf8")).version;
  } else if (library.count !== list.length) throw new Error(`${library.id}: ${list.length} pictures, data/libraries.json says ${library.count}. Run with --counts and check what changed.`);
  const { id, name, license, licenseUrl, author, source, version } = library;
  fs.writeFileSync(path.join(dir, "index.json"), `${JSON.stringify({ id, name, license, licenseUrl, author, source, version, items: list })}\n`);
  total += list.length;
}
if (write) fs.writeFileSync(dataFile, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Wrote ${total} pictures of ${data.libraries.length} libraries to public/libraries/.`);
