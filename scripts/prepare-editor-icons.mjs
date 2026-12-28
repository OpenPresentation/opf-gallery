// Materialize the gallery icon files the browser editor reads (OPF 0.34, RR-63). Never committed.
//
// The vendored editor (public/opf-editor/playground.js) registers `galleryIconSets(fetchIcons(new URL("./opf-icons/", page)))`, so a
// deck's `lucide:` and `tabler:` icons are fetched from /opf-editor/opf-icons/. The editor's own build copies only the six set-level
// files there (each set's index `<set>.json`, its whole set `<set>.icons.json` and its search keywords `<set>.keywords.json`; fetchIcons
// reads the whole set once when a per-icon file is not served), and so does this script: six files instead of the package's 7,238,
// which keeps the Worker's static-asset count low. They are copied byte for byte from the installed, exactly pinned
// @openpresentation/gallery (its `dist/icons/`, exported as `@openpresentation/gallery/icons/*`), so there is no second pin to drift.
//
//   node scripts/prepare-editor-icons.mjs          copy and verify
//   node scripts/prepare-editor-icons.mjs --check  verify the copies only
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { GALLERY_ICON_SETS } from "@openpresentation/gallery/icon-sets";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "public", "opf-editor", "opf-icons");
const check = process.argv.includes("--check");
const galleryRoot = path.dirname(createRequire(path.join(root, "package.json")).resolve("@openpresentation/gallery/package.json"));
const sourceDir = path.join(galleryRoot, "dist", "icons");

const files = GALLERY_ICON_SETS.flatMap((id) => [`${id}.json`, `${id}.icons.json`, `${id}.keywords.json`]);
if (!check) fs.mkdirSync(outDir, { recursive: true });
let bytes = 0;
for (const file of files) {
  const source = fs.readFileSync(path.join(sourceDir, file));
  const target = path.join(outDir, file);
  if (!check) fs.writeFileSync(target, source);
  const copy = fs.existsSync(target) ? fs.readFileSync(target) : null;
  if (!copy || !copy.equals(source)) throw new Error(`Stale or missing ${path.relative(root, target)}: run node scripts/prepare-editor-icons.mjs`);
  bytes += source.length;
}
console.log(`${check ? "Verified" : "Copied"} ${files.length} editor icon files (${(bytes / 1024 / 1024).toFixed(2)} MiB) in public/opf-editor/opf-icons/ from @openpresentation/gallery.`);
