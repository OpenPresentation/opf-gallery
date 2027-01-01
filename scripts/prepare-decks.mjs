#!/usr/bin/env node
// Builds the starter decks (decks/<id>.opf.json) into public/decks/<id>/: the deck with its records embedded (deck.opf.json), an
// editable PowerPoint file (<id>.pptx) and a picture of each slide. Beside them public/decks/layouts/<id>/<id>.pptx, one for each layout
// example, and public/decks/kits/<id>/<id>.potx, a PowerPoint template for each kit (data/kits.json). public/decks is never committed; `predev` and `prebuild` run this.
// A deck names a photo as the gallery does (`unsplash:coffee-meeting`). The published deck gets the photo's web address, and the PowerPoint file the photo itself.
// The files carry their open typefaces, so PowerPoint draws them on a computer that does not have them.
// `--only <folder>` builds one, `--check` only validates the decks.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { embed, ensureIcons, validate } from "@openpresentation/opf";
import { gallery } from "@openpresentation/gallery";
import { galleryIconSets } from "@openpresentation/gallery/icon-sets";

const root = new URL("../", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const catalogs = [gallery, galleryIconSets()];
const WIDTH = 1280;
const patches = new URL("patches/", root);
/** A deck is built again when it, the engines or this script change. */
const stamp = (input) => createHash("sha256").update(input).update(readFileSync(new URL(import.meta.url)))
  .update(existsSync(patches) ? readdirSync(patches).sort().map((file) => readFileSync(new URL(file, patches), "utf8")).join() : "")
  .update(["opf", "opf-render", "opf-pptx", "gallery"].map((name) => read(`node_modules/@openpresentation/${name}/package.json`).version).join()).digest("hex");

const photos = new Map(read("data/photos.json").items.map((photo) => [photo.id, photo]));
/** The deck with every named photo replaced by `address(photo)`. */
function withPhotos(deck, address) {
  return JSON.parse(JSON.stringify(deck), (key, value) => {
    const named = key === "src" && typeof value === "string" && /^(unsplash|us-government|open-collections):([a-z0-9-]+)$/.exec(value);
    if (!named) return value;
    const photo = photos.get(named[2]);
    if (!photo) throw new Error(`There is no photo ${value}.`);
    return address(photo);
  });
}

export async function prepareDeck(id) {
  const source = read(`decks/${id}.opf.json`);
  await ensureIcons(source, { catalogs });
  const { document, unresolved } = embed(withPhotos(source, (photo) => `https://opf.gallery/media/${photo.files.jpeg.key}`), { catalogs });
  const { valid, findings } = validate(document);
  const problems = findings.filter((finding) => finding.severity !== "info");
  if (!valid || problems.length || unresolved.length) throw new Error(`decks/${id}.opf.json: \n${problems.map((finding) => `  ${finding.path} ${finding.ruleId ?? finding.rule ?? finding.code}: ${finding.message}`).join("\n")}${unresolved.map((item) => `  ${item.path} names ${item.reference}, which is in no catalog.`).join("\n")}`);
  const drawn = withPhotos(source, (photo) => `data:image/jpeg;base64,${readFileSync(new URL(`public/media/${photo.files.jpeg.key}`, root)).toString("base64")}`);
  return { document, drawn: embed(drawn, { catalogs }).document };
}

const engines = async () => {
  const [{ toPng }, pptx, { loadFonts }, { default: sharp }] = await Promise.all([
    import("@openpresentation/opf-render/png"), import("@openpresentation/opf-pptx"), import("@openpresentation/opf-render/fonts-node"), import("sharp"),
  ]);
  return { toPng, ...pptx, sharp, fonts: await loadFonts({ pack: "office", substitutionPolicy: "visual" }) };
};
let loaded;

/** Writes the files of one job into its folder, unless the folder already holds them for the same input. */
async function build({ folder: path, input, write }) {
  const folder = new URL(`public/decks/${path}/`, root), mark = new URL(`node_modules/.cache/opf-decks/${path.replace("/", "-")}`, root), now = stamp(input);
  if (existsSync(folder) && existsSync(mark) && readFileSync(mark, "utf8") === now) return;
  loaded ??= engines();
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  await write(folder, await loaded);
  mkdirSync(new URL("./", mark), { recursive: true });
  writeFileSync(mark, now);
}

async function writeDeck(id, folder, { toPng, toPptx, sharp, fonts }) {
  const { document, drawn } = await prepareDeck(id);
  await fonts.ensure(drawn); // The typeface of a deck's own script, such as Arabic.
  writeFileSync(new URL("deck.opf.json", folder), JSON.stringify(document));
  writeFileSync(new URL(`${id}.pptx`, folder), await toPptx(drawn, { catalogs, fonts, embedFonts: "open" }));
  const pages = await toPng(drawn, { catalogs, fonts, width: WIDTH });
  await Promise.all(pages.map((png, at) => sharp(png).webp({ quality: 84 }).toFile(fileURLToPath(new URL(`${at + 1}.webp`, folder)))));
}

const ids = readdirSync(new URL("decks/", root)).filter((file) => file.endsWith(".opf.json")).map((file) => file.replace(/\.opf\.json$/, "")).sort();
const layouts = read("data/layout-examples.json").examples;
const kits = read("data/kits.json").items;
/** Each deck, an editable file for every layout, and a PowerPoint template for every kit. */
const jobs = [
  ...ids.map((id) => ({ folder: id, input: readFileSync(new URL(`decks/${id}.opf.json`, root)), write: (folder, tools) => writeDeck(id, folder, tools) })),
  ...layouts.map(({ id, document }) => ({ folder: `layouts/${id}`, input: JSON.stringify(document), write: async (folder, { toPptx, fonts }) => {
    await ensureIcons(document, { catalogs });
    writeFileSync(new URL(`${id}.pptx`, folder), await toPptx(document, { catalogs, fonts, embedFonts: "open" }));
  } })),
  ...kits.map((kit) => ({ folder: `kits/${kit.id}`, input: JSON.stringify(kit), write: async (folder, { toPotx, fonts }) => {
    writeFileSync(new URL(`${kit.id}.potx`, folder), await toPotx({ name: `${kit.name} template`, design: { theme: kit.theme }, slides: [{ layout: "cover-top", title: "Your title" }] }, { catalogs, fonts, embedFonts: "open" }));
  } })),
];
const wanted = (job) => !process.argv.includes("--only") || job.folder === process.argv[process.argv.indexOf("--only") + 1];
if (!isMainThread && workerData?.jobs) {
  for (const at of workerData.jobs) await build(jobs[at]);
  parentPort.postMessage("done");
} else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes("--check")) {
    const failed = (await Promise.allSettled(ids.map(prepareDeck))).filter((result) => result.status === "rejected");
    for (const { reason } of failed) console.error(reason.message);
    if (failed.length) process.exit(1);
  } else {
    const folder = new URL("public/decks/", root), known = new Set(jobs.map((job) => job.folder));
    for (const [parent, names] of [["", existsSync(folder) ? readdirSync(folder) : []], ...["layouts", "kits"].map((name) => [`${name}/`, existsSync(new URL(name, folder)) ? readdirSync(new URL(name, folder)) : []])]) {
      for (const name of names) if (!known.has(parent + name) && !["layouts", "kits"].includes(name)) rmSync(new URL(`${parent}${name}/`, folder), { recursive: true, force: true });
    }
    const list = jobs.flatMap((job, at) => (wanted(job) ? [at] : [])), threads = Math.max(1, Math.min(4, availableParallelism(), list.length));
    await Promise.all(Array.from({ length: threads }, (_, thread) => new Promise((done, fail) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { jobs: list.filter((_, index) => index % threads === thread) } });
      worker.on("message", done).on("error", fail).on("exit", (code) => (code ? fail(new Error(`Deck worker stopped with ${code}`)) : done()));
    })));
  }
  console.log(`Starter decks: ${ids.length}. Layout files: ${layouts.length}. Kit templates: ${kits.length}.`);
}
