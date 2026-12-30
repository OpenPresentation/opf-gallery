#!/usr/bin/env node
// The picture libraries of /maps, /flags, /logos, /illustrations and /stickers: public/libraries/<library>/<id>.svg (or the
// library's own "format") and index.json. They come from pinned npm packages and data/illustrations/, so they are never
// committed: `predev` and `prebuild` write them. An id is part of a public address that decks link to, so it stays the same.
// Also index.json of opf-graphics and opf-backgrounds, whose files are in the public picture store.
//
//   node scripts/prepare-libraries.mjs            write the files; fails when a count differs from data/libraries.json
//   node scripts/prepare-libraries.mjs --counts   also write the counts and package versions into data/libraries.json
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import * as simpleIcons from "simple-icons";
import { themeDrawing } from "../lib/artwork-colors.mjs";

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
// Devicon names the products of those owners without the company's name.
const OWNER_ONLY_PRODUCT = /^(azure|cosmosdb|dot-?net|microsoft|msdos|powershell|visualbasic|visualstudio|vscode|windows|aftereffects|illustrator|photoshop|premierepro|xd|amazon|dynamodb|linkedin|oracle|salesforce)/;
const LARGEST_LOGO = 150_000;
const NOT_FOR_REUSE = /-(NC|ND)(-|$)/;

const SKIN_TONE = /skin-tone/;
const RUDE = "middle-finger";
const groupName = (name) => name.replace("Smileys & Emotion", "Faces and Feelings").replace("People & Body", "People").replace(" & ", " and ");
const groupsOf = (name) => new Map(Object.entries(require(`${name}/metadata.json`).categories).flatMap(([group, ids]) => ids.map((id) => [id, groupName(group)])));

// Microsoft's list says which emoji it released: the package with the pictures also holds country flags and others by its own author.
function fluent3d() {
  const pictures = path.join(path.dirname(require.resolve("@lobehub/fluent-emoji-3d/package.json")), "assets");
  const released = JSON.parse(fs.readFileSync(path.join(path.dirname(require.resolve("fluentui-emoji-js/package.json")), "emojiData.json"), "utf8"));
  const groups = groupsOf("@iconify-json/fluent-emoji-flat");
  const plain = (code) => code.replace(/-fe0f/g, "");
  const files = new Map(fs.readdirSync(pictures).map((file) => [plain(file.replace(".webp", "")).replace(/^0+/, ""), file]));
  const items = new Map();
  for (const { unicode, folder, images } of released) {
    const code = plain([...unicode.split(/[\s-]+/)].join("-").toLowerCase()).replace(/^0+/, "");
    const file = files.get(code);
    const id = folder.split("/")[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!file || !images["3D"] || /1f3f[b-f]/.test(code) || id === RUDE || items.has(id)) continue;
    items.set(id, { id, name: sentence(id), group: groups.get(id) ?? "Symbols", width: 256, height: 256, file: path.join(pictures, file) });
  }
  return [...items.values()].filter(({ group }) => group !== "Flags");
}

function meteocons() {
  const dir = path.join(path.dirname(require.resolve("@meteocons/svg-static/package.json")), "fill");
  return fs.readdirSync(dir).filter((file) => file.endsWith(".svg")).map((file) => {
    const svg = fs.readFileSync(path.join(dir, file), "utf8").trim();
    const [, , width, height] = /viewBox="([^"]+)"/.exec(svg)[1].split(/[\s,]+/).map(Number);
    const id = file.slice(0, -4);
    return { id, name: sentence(id), group: "Weather", tags: ["weather"], width, height, svg };
  });
}

const STORE = "https://media.opf.gallery";
const sources = {
  // Drawn by scripts/build-maps.mjs; the files are in the public picture store and only their list is here.
  "opf-maps": () => JSON.parse(fs.readFileSync(path.join(root, "data", "maps", "list.json"), "utf8")).map(({ hash, ...map }) => ({ ...map, src: `${STORE}/opf-maps/${map.id}.${hash}.svg` })),
  "circle-flags": () => flags(iconify("@iconify-json/circle-flags")),
  "flag-icons": () => flags(iconify("@iconify-json/flag").filter(({ id }) => id.endsWith("-4x3")).map((item) => ({ ...item, id: item.id.slice(0, -4) }))),
  flagpack: () => flags(iconify("@iconify-json/flagpack")),
  "svg-logos": () => iconify("@iconify-json/logos").filter(({ id, svg }) => !OWNER_ONLY.test(id) && svg.length <= LARGEST_LOGO)
    .map((item) => ({ ...item, name: item.id.endsWith("-icon") ? `${sentence(item.id.slice(0, -5))} symbol` : sentence(item.id) })),
  "simple-icons": () => Object.values(simpleIcons).filter((icon) => icon?.slug && !NOT_FOR_REUSE.test(icon.license?.type ?? ""))
    .map(({ slug, title, hex, path: d }) => ({ id: slug, name: title, width: 24, height: 24, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#${hex}" d="${d}"/></svg>` })),
  // The symbol of each tool; the version with its name written out only where there is no symbol.
  devicon: () => {
    const items = iconify("@iconify-json/devicon").filter(({ id }) => !OWNER_ONLY.test(id) && !OWNER_ONLY_PRODUCT.test(id));
    const symbols = new Set(items.map(({ id }) => id));
    // Devicon has no written names ("googlecloud"); Simple Icons spells most of them ("Google Cloud").
    const titles = new Map(Object.values(simpleIcons).filter((icon) => icon?.slug).map(({ title }) => [title.toLowerCase().replace(/[^a-z0-9]/g, ""), title]));
    return items.filter(({ id }) => !id.endsWith("-wordmark") || !symbols.has(id.slice(0, -9))).map((item) => {
      const id = item.id.replace(/-wordmark$/, "");
      return { ...item, name: titles.get(id.replace(/-/g, "")) ?? sentence(id) };
    });
  },
  "open-peeps": () => illustrations("open-peeps"),
  "open-doodles": () => illustrations("open-doodles"),
  "fluent-emoji": () => {
    const group = groupsOf("@iconify-json/fluent-emoji-flat");
    return iconify("@iconify-json/fluent-emoji-flat")
      .filter(({ id }) => !/(^|-)(light|medium|dark)(-|$)|skin-tone/.test(id.replace(/^(light-bulb|dark-skin)/, "")) && id !== RUDE && group.get(id) !== "Flags")
      .map((item) => ({ ...item, name: sentence(item.id), group: group.get(item.id) ?? "Symbols" }));
  },
  "fluent-emoji-3d": fluent3d,
  "noto-emoji": () => {
    const group = groupsOf("@iconify-json/noto");
    return iconify("@iconify-json/noto")
      .filter(({ id }) => !SKIN_TONE.test(id) && id !== RUDE && group.get(id) !== "Flags")
      .map((item) => ({ ...item, name: sentence(item.id), group: group.get(item.id) ?? "Symbols" }));
  },
  meteocons,
};
function illustrations(library) {
  const dir = path.join(root, "data", "illustrations", library);
  return Object.entries(JSON.parse(fs.readFileSync(path.join(dir, "names.json"), "utf8"))).map(([id, name]) => {
    const svg = fs.readFileSync(path.join(dir, `${id}.svg`), "utf8").trim();
    const [, , width, height] = /viewBox="([^"]+)"/.exec(svg)[1].split(/[\s,]+/).map(Number);
    return { id, name, width, height, svg };
  });
}

/** "one" when the drawing uses one color (shades of it by opacity count as one), else "many". */
function colorsOf(svg) {
  if (/<(linear|radial)Gradient|<image/i.test(svg)) return "many";
  const found = new Set([...svg.matchAll(/(?:fill|stroke|stop-color)\s*[=:]\s*["']?\s*(#[0-9a-f]{3,8}|[a-z]+)/gi)].map(([, color]) => color.toLowerCase()).filter((color) => !["none", "inherit", "transparent", "url"].includes(color)).map((color) => (/^#[0-9a-f]{3}$/.test(color) ? `#${[...color.slice(1)].map((digit) => digit + digit).join("")}` : color === "black" || color === "currentcolor" ? "#000000" : color === "white" ? "#ffffff" : color)));
  return found.size > 1 ? "many" : "one";
}
// Pictures that joined a library after it opened, by the day they did (scripts/record-new-pictures.mjs).
const added = JSON.parse(fs.readFileSync(path.join(root, "data", "added-pictures.json"), "utf8"));
const addedOn = (library) => new Map(Object.entries(added[library] ?? {}).flatMap(([day, ids]) => ids.map((id) => [id, day])));

fs.rmSync(out, { recursive: true, force: true });
const write = process.argv.includes("--counts");
let total = 0;
for (const library of data.libraries) {
  const items = sources[library.id]();
  const dir = path.join(out, library.id);
  fs.mkdirSync(dir, { recursive: true });
  const ids = new Set();
  const format = library.format ?? "svg";
  for (const { id, svg, file, src } of items) {
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(id) || ids.has(id)) throw new Error(`${library.id}: bad or repeated id ${id}`);
    ids.add(id);
    if (src) continue;
    if (file) {
      fs.copyFileSync(file, path.join(dir, `${id}.${format}`));
      continue;
    }
    if (/<script|<foreignObject|\son\w+=|href="(?!#|data:image\/)/i.test(svg)) throw new Error(`${library.id}/${id}: the drawing holds a script or a link`);
    fs.writeFileSync(path.join(dir, `${id}.svg`), svg);
  }
  for (const item of items) if (item.svg) item.colors = colorsOf(item.svg);
  const sorted = library.id === "opf-maps" ? items : items.sort((a, b) => a.name.localeCompare(b.name, "en"));
  const days = addedOn(library.id);
  const list = sorted.map(({ svg, file, ...item }) => ({ ...item, ...(days.has(item.id) ? { added: days.get(item.id) } : {}), bytes: item.bytes ?? (file ? fs.statSync(file).size : Buffer.byteLength(svg)) }));
  // The other versions of a picture (a map as another country sees it) are not pictures of their own.
  const own = list.filter((item) => !item.of).length;
  if (write) {
    library.count = own;
    if (library.package) library.version = JSON.parse(fs.readFileSync(path.join(root, "node_modules", library.package, "package.json"), "utf8")).version;
  } else if (library.count !== own) throw new Error(`${library.id}: ${own} pictures, data/libraries.json says ${library.count}. Run with --counts and check what changed.`);
  const { id, name, license, licenseUrl, author, source, version } = library;
  fs.writeFileSync(path.join(dir, "index.json"), `${JSON.stringify({ id, name, license, licenseUrl, author, source, version, items: list })}\n`);
  total += list.length;
}

// Our own drawings lie in the public picture store (docs/picture-store.md), so their lists name each file's address. The drawing
// for dark slides is a picture of its own: glass-layers and glass-layers-dark. scripts/prepare-library-pictures.mjs gives the
// stored files the same names, with a PNG copy beside every SVG.
const { items: drawings } = JSON.parse(fs.readFileSync(path.join(root, "data", "graphics.json"), "utf8"));
for (const [id, name, page] of [["opf-graphics", "OPF Graphics", "graphics"], ["opf-backgrounds", "OPF Backgrounds", "backgrounds"]]) {
  const isBackground = id === "opf-backgrounds";
  const items = drawings.filter(({ kind }) => (kind === "background") === isBackground)
    .flatMap(({ id: drawing, kind, name: title, description, tags, width, height, file, darkFile, svg, darkSvg }) => [["light", file], ["dark", darkFile]].map(([appearance, { key }]) => {
      const src = `${STORE}/${id}/${path.basename(key)}`;
      return {
        id: appearance === "dark" ? `${drawing}-dark` : drawing, name: appearance === "dark" ? `${title}, for dark slides` : title,
        alt: description, tags, width, height, ...(isBackground ? { appearance } : {}), src, png: src.replace(/\.svg$/, ".png"),
        // Both versions in one, in the deck's colors: a deck that names the picture takes the one that fits each slide.
        ...(appearance === "light" ? { drawing: themeDrawing({ kind, svg, darkSvg }) } : {}),
      };
    }));
  fs.mkdirSync(path.join(out, id), { recursive: true });
  fs.writeFileSync(path.join(out, id, "index.json"), `${JSON.stringify({ id, name, license: "CC0-1.0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/", author: "opf.gallery", source: `https://opf.gallery/${page}`, items })}\n`);
}
if (write) fs.writeFileSync(dataFile, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Wrote ${total} pictures of ${data.libraries.length} libraries to public/libraries/.`);
