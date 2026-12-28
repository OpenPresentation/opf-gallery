// Write the gallery's own SVG graphics and backgrounds (scripts/stock-artwork.mjs): data/graphics.json keeps each drawing with
// color tokens, public/media/graphics the ready-made files in the colors of one scheme. `--check` verifies both.
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { colorArtwork } from "../lib/artwork-colors.mjs";
import { artwork } from "./stock-artwork.mjs";
import { writeStockEntries } from "./stock-media.mjs";

const SCHEME = "studio";
const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "public/media/graphics");
const dataPath = path.join(root, "data/graphics.json");
const checking = process.argv.includes("--check");
const scheme = JSON.parse(await fs.readFile(path.join(root, "data/color-schemes.json"), "utf8")).items.find((item) => item.id === SCHEME);
const files = new Map();
const entries = [];
function publish(name, svg) {
  const bytes = Buffer.from(colorArtwork(svg, scheme));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const key = `graphics/${name}.${sha256.slice(0, 12)}.svg`;
  files.set(path.basename(key), bytes);
  entries.push({ key, contentType: "image/svg+xml", bytes: bytes.length, sha256 });
  return { key, bytes: bytes.length };
}
const items = artwork.map(({ svg, darkSvg, ...item }) => ({
  ...item, license: "CC0-1.0", file: publish(item.id, svg), darkFile: publish(`${item.id}-dark`, darkSvg), svg, darkSvg,
}));
const data = `${JSON.stringify({ category: "graphics", colorScheme: SCHEME, items }, null, 2)}\n`;

if (checking) {
  if ((await fs.readFile(dataPath, "utf8")) !== data) throw new Error("data/graphics.json is stale; run node scripts/build-stock-graphics.mjs");
  const present = (await fs.readdir(outDir)).sort();
  if (present.join() !== [...files.keys()].sort().join()) throw new Error("public/media/graphics is stale; run node scripts/build-stock-graphics.mjs");
} else {
  await fs.rm(outDir, { recursive: true, force: true });
  await fs.mkdir(outDir, { recursive: true });
  for (const [name, bytes] of files) await fs.writeFile(path.join(outDir, name), bytes);
  await writeStockEntries("graphics", entries);
  await fs.writeFile(dataPath, data);
}
console.log(`${checking ? "Verified" : "Generated"} ${items.length} graphics.`);
