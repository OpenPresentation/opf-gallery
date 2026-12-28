// Prepare pictures for the public picture store (docs/picture-store.md). Nothing is uploaded.
//
//   node scripts/prepare-library-pictures.mjs --library opf-photos --from <folder> --out <folder>
//   node scripts/prepare-library-pictures.mjs --drawn --out <folder>
//
// The first form reads <folder>/pictures.json ([{ id, name, alt, group, tags }]) and one file per picture: <id>.png (or
// .jpg, .webp), plus <id>-tall.png for a 9:16 version. The second takes the drawings of scripts/stock-artwork.mjs.
// Each picture gets <library>/<id>.<hash>.<ext>, all files of one picture under the same hash, and a record in
// <library>/index.json. Every file names the picture, its page and its license.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import { availableParallelism } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { colorArtwork } from "../lib/artwork-colors.mjs";
import { artwork } from "./stock-artwork.mjs";

const WIDE = [16, 9];
export const LIBRARIES = {
  "opf-photos": { name: "OPF Photos", page: "photos", shape: WIDE },
  "opf-graphics": { name: "OPF Graphics", page: "graphics", shape: [1, 1], transparent: true },
  "opf-backgrounds": { name: "OPF Backgrounds", page: "backgrounds", shape: WIDE },
  "opf-maps": { name: "OPF Maps", page: "maps", shape: WIDE },
};
const LONG_SIDE = 2560;
/** The largest picture that our PowerPoint export on the web accepts. */
const MAX_BYTES = 8 * 1024 * 1024;
const AI_SOURCE = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia";
const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** Title, credit, license and the "made with AI" mark, in the fields that photo tools and search engines read. */
function xmp({ name, url, library, ai }) {
  const words = (tag, text) => `<${tag}><rdf:Alt><rdf:li xml:lang="x-default">${escape(text)}</rdf:li></rdf:Alt></${tag}>`;
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" photoshop:Credit="${escape(`${library}, ${url}`)}" xmpRights:WebStatement="${CC0}"${ai ? ` Iptc4xmpExt:DigitalSourceType="${AI_SOURCE}"` : ""}>${words("dc:title", name)}${words("dc:rights", `CC0 1.0. Free to use. A link to ${url} is appreciated.${ai ? " Made with AI." : ""}`)}</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
}

/** The picture cut to its exact shape and at most 2560 px long; refuses a wrong shape, a small one and a solid ground. */
async function normalized(file, shape, transparent) {
  const image = sharp(file).rotate().toColorspace("srgb");
  const { data, info } = await image.png({ compressionLevel: 1 }).toBuffer({ resolveWithObject: true });
  const ratio = shape[0] / shape[1];
  if (Math.abs(info.width / info.height / ratio - 1) > 0.08) throw new Error(`${path.basename(file)} is ${info.width} x ${info.height}, expected ${shape.join(":")}`);
  if (Math.max(info.width, info.height) < 1024) throw new Error(`${path.basename(file)} is only ${info.width} x ${info.height}`);
  if (transparent) {
    const corner = await sharp(data).ensureAlpha().extract({ left: 0, top: 0, width: 8, height: 8 }).extractChannel(3).raw().toBuffer();
    if (Math.max(...corner) > 8) throw new Error(`${path.basename(file)} has no transparent ground`);
  }
  const wide = Math.min(info.width, Math.floor(info.height * ratio));
  const scale = Math.min(1, LONG_SIDE / Math.max(wide, wide / ratio));
  const [width, height] = [Math.round(wide * scale), Math.round((wide / ratio) * scale)];
  return { width, height, image: sharp(data).resize(width, height, { fit: "cover" }) };
}

async function write(out, library, stem, files) {
  const listed = {};
  for (const [extension, bytes] of Object.entries(files)) {
    if (bytes.length > MAX_BYTES) throw new Error(`${stem}.${extension} is larger than 8 MB`);
    const suffix = extension === "thumbnail" ? "-640.avif" : `.${extension}`;
    await fs.writeFile(path.join(out, library, `${stem}${suffix}`), bytes);
    listed[extension] = { key: `${library}/${stem}${suffix}`, bytes: bytes.length, sha256: digest(bytes) };
  }
  return listed;
}

async function eachInParallel(items, work) {
  const queue = [...items.entries()];
  const results = [];
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) results[next[0]] = await work(next[1]);
  }));
  return results;
}

async function raster(source, { out, library, stemId, shape, about }) {
  const { transparent } = LIBRARIES[library];
  const { width, height, image } = await normalized(source, shape, transparent);
  const mark = (picture) => picture.withXmp(xmp(about));
  const small = image.clone().resize(640, 640, { fit: "inside" });
  const main = await mark(transparent ? image.clone().png({ compressionLevel: 9 }) : image.clone().flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true })).toBuffer();
  const files = {
    [transparent ? "png" : "jpg"]: main,
    avif: await mark(image.clone().avif({ quality: 55, effort: 4 })).toBuffer(),
    thumbnail: await small.avif({ quality: 50, effort: 4 }).toBuffer(),
  };
  return { width, height, files: await write(out, library, `${stemId}.${digest(main).slice(0, 12)}`, files) };
}

export async function prepareLibrary({ library, from, out }) {
  const { name: libraryName, page, shape } = LIBRARIES[library] ?? (() => { throw new Error(`Unknown library ${library}`); })();
  const pictures = JSON.parse(await fs.readFile(path.join(from, "pictures.json"), "utf8"));
  const find = (stem) => ["png", "jpg", "jpeg", "webp"].map((extension) => path.join(from, `${stem}.${extension}`)).find(existsSync);
  const drawn = new Set(artwork.filter(({ kind }) => library === (kind === "background" ? "opf-backgrounds" : "opf-graphics")).map(({ id }) => id));
  const seen = new Set();
  for (const { id, name, alt } of pictures) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.endsWith("-tall") || id.endsWith("-640")) throw new Error(`${id}: not a valid id`);
    if (seen.has(id) || drawn.has(id)) throw new Error(`${id}: the library already has this id`);
    seen.add(id);
    if (!name || !alt) throw new Error(`${id}: needs a name and an alt text`);
    if (!find(id)) throw new Error(`${id}: no picture file in ${from}`);
  }
  await fs.mkdir(path.join(out, library), { recursive: true });
  const items = await eachInParallel(pictures, async ({ id, name, alt, group, tags = [] }) => {
    const about = { name, library: libraryName, url: `https://opf.gallery/${page}/${id}`, ai: true };
    const tall = find(`${id}-tall`);
    return {
      id, name, alt, group, tags, license: "CC0-1.0", madeWithAI: true,
      ...(await raster(find(id), { out, library, stemId: id, shape, about })),
      ...(tall ? { tall: await raster(tall, { out, library, stemId: `${id}-tall`, shape: [9, 16], about }) } : {}),
    };
  });
  return finish(out, library, items);
}

/** The drawings as SVG, each for light and for dark slides and with a 2,000 px PNG beside it for tools that cannot read SVG, such as our web export. */
export async function prepareDrawn({ out, only }) {
  const data = path.resolve(import.meta.dirname, "../data/color-schemes.json");
  const scheme = JSON.parse(await fs.readFile(data, "utf8")).items.find(({ id }) => id === "studio");
  const results = [];
  for (const library of ["opf-graphics", "opf-backgrounds"]) {
    await fs.mkdir(path.join(out, library), { recursive: true });
    const mine = artwork.filter(({ id, kind }) => (library === "opf-backgrounds") === (kind === "background") && (!only || only.includes(id)));
    const items = await eachInParallel(mine, async ({ id, name, description: alt, kind: group, tags, width, height, svg, darkSvg }) => {
      const about = { name, library: LIBRARIES[library].name, url: `https://opf.gallery/${LIBRARIES[library].page}/${id}`, ai: false };
      const store = async (stem, drawing) => {
        const colored = colorArtwork(drawing, scheme);
        const png = new Resvg(colored, { fitTo: width >= height ? { mode: "width", value: 2000 } : { mode: "height", value: 2000 } }).render().asPng();
        const files = { svg: Buffer.from(colored), png: await sharp(png).png({ compressionLevel: 9 }).withXmp(xmp(about)).toBuffer() };
        return write(out, library, `${stem}.${digest(files.svg).slice(0, 12)}`, files);
      };
      return { id, name, alt, group, tags, license: "CC0-1.0", madeWithAI: false, width, height, files: await store(id, svg), dark: { files: await store(`${id}-dark`, darkSvg) } };
    });
    results.push(await finish(out, library, items));
  }
  return results;
}

async function finish(out, library, items) {
  const record = { library, name: LIBRARIES[library].name, license: "CC0-1.0", items };
  await fs.writeFile(path.join(out, library, "index.json"), `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = (name) => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? undefined : process.argv[at + 1]; };
  const out = option("out");
  if (!out || (!process.argv.includes("--drawn") && !(option("library") && option("from")))) throw new Error("Usage: --library <id> --from <folder> --out <folder>, or --drawn --out <folder>");
  const records = process.argv.includes("--drawn") ? await prepareDrawn({ out }) : [await prepareLibrary({ library: option("library"), from: option("from"), out })];
  for (const { library, items } of records) {
    const bytes = items.flatMap((item) => [item, item.tall ?? { files: {} }, item.dark ?? { files: {} }]).flatMap(({ files }) => Object.values(files)).reduce((sum, file) => sum + file.bytes, 0);
    console.log(`${library}: ${items.length} pictures, ${(bytes / 1024 / 1024).toFixed(1)} MB in ${path.join(out, library)}`);
  }
}
