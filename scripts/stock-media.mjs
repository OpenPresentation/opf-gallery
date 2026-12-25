// media/stock.json lists the stock photos and graphics under public/media, one entry per file, as media/manifest.json does for
// the chart previews. Each builder replaces only the entries of its own folder.
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

const manifestPath = path.resolve(import.meta.dirname, "../media/stock.json");

export async function writeStockEntries(folder, entries) {
  const current = existsSync(manifestPath) ? JSON.parse(await fs.readFile(manifestPath, "utf8")) : [];
  const next = [...current.filter((entry) => !entry.key.startsWith(`${folder}/`)), ...entries].sort((a, b) => (a.key < b.key ? -1 : 1));
  await fs.writeFile(manifestPath, `${JSON.stringify(next, null, 2)}\n`);
}
