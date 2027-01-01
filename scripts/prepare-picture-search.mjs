#!/usr/bin/env node
// The index of every picture on the site, for the site search and /api/pictures: public/libraries/search.txt, and the photo
// libraries' lists under /libraries/. Runs after prepare-icon-sets.mjs and prepare-libraries.mjs (predev and prebuild).
//
// The first line is JSON: what holds for a whole library (license, author, gallery), and the pictures common words show first. Every other line is one picture, its fields
// parted by tabs: library, id, title, title as searched, other search words, shape, colors, file, page. The last two are left out where the library's
// pattern gives them. Plain lines let the Worker search 35,000 pictures without building an object for each one.
import fs from "node:fs";
import path from "node:path";
import { graphicPath } from "../lib/stock-credit.mjs";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const out = path.join(root, "public", "libraries");
const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";
const libraries = {};
const lines = [];
const clean = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
const shapeOf = (width, height) => (width > height * 1.15 ? "wide" : height > width * 1.15 ? "tall" : "square");
const wordsOf = (title, ...texts) => {
  const known = new Set(clean(title).toLowerCase().split(/[^\p{L}\p{N}]+/u));
  return [...new Set(texts.flat().flatMap((text) => clean(text).toLowerCase().split(/[^\p{L}\p{N}]+/u)))].filter((word) => word.length > 1 && !known.has(word)).join(" ");
};
/** As lib/picture-search.ts reads a query: small letters without accents or signs. */
const plain = (text) => clean(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const add = (library, { id, title, words = "", width = 1, height = 1, colors = "many", file = "", page = "" }) =>
  lines.push([library, id, clean(title), plain(title), plain(`${plain(id) === plain(title) ? "" : id} ${words}`), shapeOf(width, height), colors, file, page].join("\t").replace(/\t+$/, ""));

const { galleries, libraries: pictureLibraries } = read("data/libraries.json");
const galleryOf = (library) => galleries.find((gallery) => gallery.libraries.includes(library));
const stored = (library) => read(`public/libraries/${library}/index.json`).items;

function pictureLibrary(record) {
  const { id, name, license, licenseUrl, author, credit, trademarks, format } = record;
  const gallery = galleryOf(id);
  libraries[id] = { name, gallery: gallery.slug, license, licenseUrl, author, ...(credit ? { credit } : {}), ...(trademarks ? { trademarks } : {}), format: format ?? "svg", file: `/libraries/${id}/{id}.${format ?? "svg"}`, page: `/${gallery.slug}/${id}/{id}` };
  for (const item of stored(id)) {
    if (item.of) continue;
    add(id, { ...item, colors: item.colors ?? "one", title: item.name, words: wordsOf(item.name, item.id, item.group, item.tags ?? [], gallery.noun) });
  }
}

// The photos the site holds, as three libraries: a deck names one as unsplash:coffee-meeting.
const PHOTO_LIBRARIES = {
  unsplash: { name: "Unsplash (CC0)", license: "CC0-1.0", licenseUrl: CC0 },
  "us-government": { name: "US Government", license: "public-domain", licenseUrl: "https://www.usa.gov/government-copyright" },
  "open-collections": { name: "Open collections", license: "CC0-1.0", licenseUrl: CC0 },
};
const photoLibrary = ({ license, licenseBasis }) => (license === "public-domain" ? "us-government" : licenseBasis.includes("published on Unsplash") ? "unsplash" : "open-collections");
const photos = read("data/photos.json").items;
for (const [id, about] of Object.entries(PHOTO_LIBRARIES)) {
  const items = photos.filter((photo) => photoLibrary(photo) === id);
  libraries[id] = { ...about, gallery: "photos", author: "", format: "jpg", page: "/photos/{id}" };
  for (const photo of items) add(id, { ...photo, title: photo.name, words: wordsOf(photo.name, photo.id, photo.description, photo.tags, photo.group, photo.mood, "photo"), file: `/media/${photo.files.jpeg.key}` });
  fs.mkdirSync(path.join(out, id), { recursive: true });
  fs.writeFileSync(path.join(out, id, "index.json"), `${JSON.stringify({ id, name: about.name, license: about.license, licenseUrl: about.licenseUrl, author: "See each picture", source: "https://opf.gallery/photos",
    items: photos.filter((photo) => photoLibrary(photo) === id).map(({ id: photo, name, description, tags, group, width, height, author, focal, files }) => ({ id: photo, name, alt: description, tags, group, width, height, author, focal: focal.landscape, bytes: files.jpeg.bytes, src: `https://opf.gallery/media/${files.jpeg.key}` })) })}\n`);
}

const drawings = read("data/graphics.json").items;
for (const [id, name, noun] of [["opf-graphics", "OPF Graphics", "graphic drawing"], ["opf-backgrounds", "OPF Backgrounds", "background"]]) {
  libraries[id] = { name, gallery: id.slice(4), license: "CC0-1.0", licenseUrl: CC0, author: "opf.gallery", format: "svg", page: `/${id.slice(4)}/{id}` };
  for (const drawing of drawings.filter(({ kind }) => (kind === "background") === (id === "opf-backgrounds"))) {
    add(id, { ...drawing, title: drawing.name, words: wordsOf(drawing.name, drawing.id, drawing.description, drawing.tags, noun), colors: "one", file: `https://media.opf.gallery/${id}/${path.basename(drawing.file.key)}` });
    if (graphicPath(drawing) !== libraries[id].page.replace("{id}", drawing.id)) throw new Error(`${drawing.id}: unexpected page ${graphicPath(drawing)}`);
  }
}

libraries["opf-motion-graphics"] = { name: "OPF Motion Graphics", gallery: "motion", license: "CC0-1.0", licenseUrl: CC0, author: "opf.gallery", format: "mp4", page: "/motion/{id}" };
for (const clip of read("data/motion.json").items) add("opf-motion-graphics", { ...clip, title: clip.name, words: wordsOf(clip.name, clip.id, clip.description, clip.tags, "motion video clip animation"), file: `https://media.opf.gallery/${clip.files.light.video.key}` });

for (const library of pictureLibraries) pictureLibrary(library);

for (const { id, name, license } of read("public/icon-sets/index.json").records) {
  const { icons, keywords = {}, homepage, copyright } = read(`public/icon-sets/${id}.json`);
  libraries[id] = { name, gallery: "icons", license, licenseUrl: homepage, author: clean(copyright).replace(/^Copyright \(c\) [\d-]+(present)? /i, "").split(";")[0], format: "svg", file: `/icon-sets/${id}/{id}.svg`, page: `/icons/${id}/{id}` };
  for (const icon of Object.keys(icons)) {
    const title = clean(icon.replace(/[-_]/g, " "));
    // A dozen keywords find an icon; tabler alone lists hundreds of kilobytes of them.
    add(id, { id: icon, title: title[0].toUpperCase() + title.slice(1), words: wordsOf(title, (keywords[icon] ?? []).slice(0, 12), "icon"), colors: "one" });
  }
}

// Common words such as "growth" name no picture, so the pictures that fit them are picked by hand (data/picture-topics.json).
const names = new Set(lines.map((line) => line.split("\t", 2).join(":")));
const topics = {};
for (const { word, also, pictures } of read("data/picture-topics.json").topics) {
  const missing = pictures.filter((name) => !names.has(name));
  if (missing.length) throw new Error(`data/picture-topics.json, "${word}": there is no ${missing.join(", ")}.`);
  for (const term of [word, ...also]) topics[term] = pictures;
}

const text = `${JSON.stringify({ libraries, topics })}\n${lines.join("\n")}\n`;
fs.writeFileSync(path.join(out, "search.txt"), text);
console.log(`Wrote ${lines.length} pictures of ${Object.keys(libraries).length} libraries to public/libraries/search.txt (${(text.length / 1e6).toFixed(1)} MB).`);
