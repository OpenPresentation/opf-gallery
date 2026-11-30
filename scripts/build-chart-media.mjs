// Materialize the chart API's two preview formats from the gallery's rendered OPF samples.
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const svgDir = path.join(root, "public/chart-previews");
const mediaDir = path.join(root, "public/media/chart-previews");
const manifestPath = path.join(root, "media/manifest.json");
const overlayPath = path.join(root, "data/catalog-display.json");
const checking = process.argv.includes("--check");
const rendererPackage = import.meta.resolve("@openpresentation/opf-render/package.json");
// Use the converter and font files shipped with the installed OPF renderer.
const rendererRequire = createRequire(rendererPackage);
const { Resvg } = rendererRequire("@resvg/resvg-js");
const fontDir = path.join(path.dirname(rendererRequire.resolve("@openpresentation/opf-render/package.json")), "fonts/intos");
const fontFiles = ["Regular", "Italic", "Bold", "BoldItalic"].map((style) => path.join(fontDir, `Intos-${style}.ttf`));
const charts = JSON.parse(await fs.readFile(path.join(svgDir, "manifest.json"), "utf8")).charts;
const overlay = JSON.parse(await fs.readFile(overlayPath, "utf8"));
const media = new Map();
const manifest = [];
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

for (const id of Object.keys(charts).sort()) {
  const svg = await fs.readFile(path.join(svgDir, `${id}.svg`));
  if (digest(svg) !== charts[id].svg) throw new Error(`Rebuild the OPF chart preview for ${id} first`);
  const png = new Resvg(svg, {
    fitTo: { mode: "width", value: 640 },
    font: { loadSystemFonts: false, fontFiles, defaultFontFamily: "Intos" },
  }).render().asPng();

  for (const [extension, bytes, field, contentType] of [
    ["svg", svg, "vectorSrc", "image/svg+xml"],
    ["png", png, "src", "image/png"],
  ]) {
    const sha256 = digest(bytes);
    const name = `${id}.${sha256.slice(0, 12)}.${extension}`;
    const key = `chart-previews/${name}`;
    manifest.push({ key, contentType, bytes: bytes.length, sha256, chartId: id, field });
    overlay.chartTypes[id].pagePreview[field] = `https://opf.gallery/media/${key}`;
    media.set(name, bytes);
  }
}

async function emit(file, bytes) {
  if (checking) {
    const actual = await fs.readFile(file);
    if (!actual.equals(bytes)) throw new Error(`Stale chart preview: ${path.relative(root, file)}`);
  } else {
    await fs.writeFile(file, bytes);
  }
}
if (!checking) await fs.mkdir(mediaDir, { recursive: true });
for (const [name, bytes] of media) await emit(path.join(mediaDir, name), bytes);
for (const name of await fs.readdir(mediaDir)) {
  if (media.has(name)) continue;
  if (checking || !/^[\w-]+\.[a-f0-9]{12}\.(svg|png)$/.test(name)) throw new Error(`Unexpected chart preview: ${name}`);
  await fs.unlink(path.join(mediaDir, name));
}
await emit(manifestPath, json(manifest));
await emit(overlayPath, json(overlay));
console.log(`${checking ? "Verified" : "Generated"} ${media.size} chart media files from OPF chart previews.`);
