// Records the pictures that a library update brought, for the "New" filter: node scripts/record-new-pictures.mjs [site]
// Compares public/libraries/search.txt (run `pnpm dev` or `pnpm build` once) with the published one, and adds what is new to
// data/added-pictures.json under today's date. A whole library that is new is left out: everything in it would be "new".
import { readFileSync, writeFileSync } from "node:fs";

const site = process.argv[2] ?? "https://opf.gallery", file = "data/added-pictures.json";
const read = (text) => {
  const names = new Map();
  for (const line of text.slice(text.indexOf("\n") + 1).split("\n")) {
    const [library, id] = line.split("\t", 2);
    if (id) names.set(library, (names.get(library) ?? new Set()).add(id));
  }
  return names;
};
const answer = await fetch(new URL("/libraries/search.txt", site));
if (!answer.ok) throw new Error(`${site} has no picture search (${answer.status}).`);
const published = read(await answer.text()), here = read(readFileSync("public/libraries/search.txt", "utf8"));
const added = JSON.parse(readFileSync(file, "utf8")), day = new Date().toISOString().slice(0, 10);
let count = 0;
for (const [library, ids] of here) {
  const old = published.get(library), known = new Set(Object.values(added[library] ?? {}).flat());
  const fresh = old ? [...ids].filter((id) => !old.has(id) && !known.has(id)) : [];
  if (!fresh.length) continue;
  added[library] = { ...added[library], [day]: [...(added[library]?.[day] ?? []), ...fresh] };
  count += fresh.length;
}
if (count) writeFileSync(file, `${JSON.stringify(added, null, 1).replace(/^ +/gm, "")}\n`);
console.log(`${count} new pictures.`);
