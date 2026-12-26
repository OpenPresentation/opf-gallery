// Add photos to /photos from a folder with a photos.manifest.json and its JPEG files, laid out as packages/photos of
// OpenPresentation/opf. A photo with a known id is replaced, a new one goes to the front, and every other photo stays.
//
//   node scripts/build-stock-photos.mjs --from ../opf/packages/photos
//
// Each photo is published under /media/photos/ in three files with a content hash in the name: the original JPEG,
// byte for byte (1600 px, what PowerPoint reads), an AVIF of the same size for the web, and a 640 px AVIF thumbnail.
// Writes data/photos.json and the photo entries of media/stock.json; scripts/check-media-urls.mjs verifies the files.
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { availableParallelism } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { writeStockEntries } from "./stock-media.mjs";

const root = path.resolve(import.meta.dirname, "..");
const at = process.argv.indexOf("--from");
if (at < 0 || !process.argv[at + 1]) throw new Error("Usage: node scripts/build-stock-photos.mjs --from <folder with photos.manifest.json>");
const from = path.resolve(process.argv[at + 1]);
const outDir = path.join(root, "public/media/photos");
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** A record id as a short title: "sea-and-sky" is "Sea and sky". */
const label = (id) => id.charAt(0).toUpperCase() + id.slice(1).replaceAll("-", " ");

/** Photos of the set that do not suit a professional presentation, such as derelict rooms and museum displays. */
const LEFT_OUT = new Set([
  "chisel-marks", "clay-jar", "coffee-beans-dark", "empty-studio", "field-after-harvest", "hand-planes",
  "old-laboratory", "stove-embers", "stubble-close-up", "warp-weighted-loom", "wharf-shed", "yellow-leaf",
]);

const source = JSON.parse(await fs.readFile(path.join(from, "photos.manifest.json"), "utf8"));
const photos = source.photos.filter((photo) => !LEFT_OUT.has(photo.id));
const added = new Set(photos.map((photo) => photo.id));
const dataPath = path.join(root, "data/photos.json");
const current = JSON.parse(await fs.readFile(dataPath, "utf8")).items;
const kept = current.filter((item) => !added.has(item.id));
const keptKeys = new Set(kept.flatMap((item) => Object.values(item.files).map((file) => file.key)));
await fs.mkdir(outDir, { recursive: true });
for (const name of await fs.readdir(outDir)) if (!keptKeys.has(`photos/${name}`)) await fs.rm(path.join(outDir, name));
const entries = JSON.parse(await fs.readFile(path.join(root, "media/stock.json"), "utf8")).filter((entry) => keptKeys.has(entry.key));
const items = [];

async function prepare(photo, at) {
  if (!["CC0-1.0", "public-domain"].includes(photo.license)) throw new Error(`${photo.id}: license ${photo.license} is not allowed`);
  const jpeg = await fs.readFile(path.join(from, photo.file));
  if (digest(jpeg) !== photo.sha256) throw new Error(`${photo.id}: the JPEG differs from its record`);
  const files = {};
  for (const [name, extension, contentType, bytes] of [
    ["jpeg", "jpg", "image/jpeg", jpeg],
    ["avif", "avif", "image/avif", await sharp(jpeg).avif({ quality: 50, effort: 5 }).toBuffer()],
    ["thumbnail", "avif", "image/avif", await sharp(jpeg).resize(640, 640, { fit: "inside" }).avif({ quality: 50, effort: 5 }).toBuffer()],
  ]) {
    const sha256 = digest(bytes);
    const key = `photos/${photo.id}${name === "thumbnail" ? "-640" : ""}.${sha256.slice(0, 12)}.${extension}`;
    await fs.writeFile(path.join(root, "public/media", key), bytes);
    entries.push({ key, contentType, bytes: bytes.length, sha256 });
    files[name] = { key, bytes: bytes.length };
  }
  const { id, group, mood, uses, titleSpace, focal, alt, width, height, title, author, page, license, licenseBasis, evidence, checked, edits } = photo;
  items[at] = {
    id, name: label(id), description: alt, tags: [group, mood, ...uses], group, mood, uses, titleSpace, focal, width, height, files,
    license, licenseBasis, evidence, checked, author, sourceTitle: title, sourceName: photo.source, sourcePage: page, edits: edits ?? [],
  };
}

// AVIF encoding is slow, so several photos are prepared at a time.
const queue = [...photos.entries()];
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) await prepare(next[1], next[0]);
}));

await writeStockEntries("photos", entries);
// A replaced photo keeps its place.
const replaced = new Map(items.map((item) => [item.id, item]));
const known = new Set(current.map((item) => item.id));
const all = [...items.filter((item) => !known.has(item.id)), ...current.map((item) => replaced.get(item.id) ?? item)];
await fs.writeFile(dataPath, `${JSON.stringify({ category: "photos", items: all }, null, 2)}\n`);
console.log(`Prepared ${items.length} photos; the gallery has ${all.length} in ${entries.length} files.`);
