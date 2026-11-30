// Materialize the HarfBuzz WASM modules used by the browser editor from the pinned package manifest.
//
// The editor creates its browser fonts handle with `subsetWasm` and `shapeWasm`, the URLs of harfbuzzjs's two modules served next to the
// page (/opf-editor/harfbuzz-subset.wasm and /opf-editor/harfbuzz.wasm):
//  - `subsetWasm` cuts every face a downloaded SVG embeds to the glyphs its slide draws. Without it the download carries each used face whole
//    (an Aptos slide: about 2 MB of Intos instead of about 24 KB).
//  - `shapeWasm` has HarfBuzz, the shaper browsers use, shape text that is drawn as outlines (`text: "paths"`), instead of fontkit, which
//    differs from Chromium on Thai, Bengali, Khmer, Myanmar, Lao, Syriac and Japanese combining marks.
// The modules are binaries, so the repository keeps only the reviewable manifest, public/opf-editor/wasm.json: the renderer that ships
// them, the harfbuzzjs version it depends on, the license and each file's SHA-256. This script copies the two files from the harfbuzzjs
// package the pinned @openpresentation/opf-render depends on (the version the renderer was tested with, so there is no second pin to drift)
// into the untracked public/opf-editor/, verifying every hash. Nothing is fetched at build time.
//
//   node scripts/prepare-editor-wasm.mjs          copy (skipping files already verified) and verify
//   node scripts/prepare-editor-wasm.mjs --check  verify the copied files only
//
// Without public/opf-editor/wasm.json this does nothing.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const CONTRACT = "opf-gallery-editor-wasm/v1";
const RENDERER = "@openpresentation/opf-render";
const PACKAGE = "harfbuzzjs";
const FILES = ["harfbuzz-subset.wasm", "harfbuzz.wasm"];
const ALLOWED_LICENSES = ["OFL-1.1", "Apache-2.0", "MIT", "UFL-1.0"];
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const hex = /^[0-9a-f]{64}$/;
const exact = /^\d+\.\d+\.\d+$/;

/** Throws unless the manifest is the exact, license-checked contract this script accepts. */
export function verifyManifest(manifest) {
  const fail = (message) => { throw new Error(`wasm.json: ${message}`); };
  if (manifest?.contract !== CONTRACT) fail("unknown contract");
  if (manifest.renderer?.name !== RENDERER || !exact.test(manifest.renderer.version ?? "")) fail("the renderer that ships the files needs an exact version");
  if (manifest.package?.name !== PACKAGE || !exact.test(manifest.package.version ?? "")) fail(`${PACKAGE} needs an exact version`);
  if (!ALLOWED_LICENSES.includes(manifest.package.license)) fail(`${PACKAGE} license ${manifest.package.license} is not allowed`);
  if (!Array.isArray(manifest.files) || manifest.files.map((item) => item.file).join() !== FILES.join()) fail(`files must be exactly ${FILES.join(", ")}`);
  for (const item of manifest.files) if (!hex.test(item.sha256 ?? "")) fail(`${item.file} needs a SHA-256`);
  return manifest;
}

/**
 * @param {{manifestFile: string, outDir: string, rendererRoot?: string, check?: boolean}} options
 *
 * Copy and verify. `outDir` is the page directory; `rendererRoot` is the installed `@openpresentation/opf-render` package directory, from which
 * the `harfbuzzjs` it depends on is resolved. Returns { copied, verified, bytes, files }.
 */
export function prepareEditorWasm({ manifestFile, outDir, rendererRoot, check = false }) {
  if (!fs.existsSync(manifestFile)) return { copied: 0, verified: 0, bytes: 0, files: 0, skipped: true };
  const manifest = verifyManifest(JSON.parse(fs.readFileSync(manifestFile, "utf8")));
  let sourceDirectory;
  if (!check) {
    if (!rendererRoot) throw new Error("prepareEditorWasm needs rendererRoot to copy the modules.");
    const installed = JSON.parse(fs.readFileSync(path.join(rendererRoot, "package.json"), "utf8"));
    if (installed.name !== RENDERER || installed.version !== manifest.renderer.version) throw new Error(`Expected ${RENDERER}@${manifest.renderer.version}, found ${installed.name}@${installed.version}: install the pinned version.`);
    if (installed.dependencies?.[PACKAGE] !== manifest.package.version) throw new Error(`${RENDERER}@${installed.version} depends on ${PACKAGE}@${installed.dependencies?.[PACKAGE]}, but wasm.json pins ${manifest.package.version}: regenerate wasm.json.`);
    const requireFromRenderer = createRequire(path.join(rendererRoot, "package.json"));
    // harfbuzzjs exports its two modules but not its package.json: the package directory is two levels above dist/<module>.
    sourceDirectory = path.dirname(path.dirname(requireFromRenderer.resolve(`${PACKAGE}/dist/${FILES[0]}`)));
    const package_ = JSON.parse(fs.readFileSync(path.join(sourceDirectory, "package.json"), "utf8"));
    if (package_.version !== manifest.package.version || package_.license !== manifest.package.license) throw new Error(`Installed ${PACKAGE}@${package_.version} (${package_.license}) differs from wasm.json (${manifest.package.version}, ${manifest.package.license}).`);
  }
  let copied = 0, verified = 0, bytes = 0;
  for (const item of manifest.files) {
    const destination = path.join(outDir, item.file);
    if (fs.existsSync(destination) && sha256(fs.readFileSync(destination)) === item.sha256) { verified++; bytes += fs.statSync(destination).size; continue; }
    if (check) throw new Error(`${item.file} is missing or differs from wasm.json: run node scripts/prepare-editor-wasm.mjs.`);
    const data = fs.readFileSync(path.join(sourceDirectory, "dist", item.file));
    if (sha256(data) !== item.sha256) throw new Error(`${PACKAGE}/dist/${item.file} differs from the wasm.json hash: reinstall the pinned ${RENDERER}.`);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(destination, data);
    copied++; bytes += data.length;
  }
  return { copied, verified, bytes, files: manifest.files.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = path.resolve(import.meta.dirname, "..");
  const require = createRequire(path.join(root, "package.json"));
  const manifestFile = path.join(root, "public/opf-editor/wasm.json");
  const check = process.argv.includes("--check");
  let rendererRoot;
  if (!check && fs.existsSync(manifestFile)) {
    try { rendererRoot = path.dirname(require.resolve(`${RENDERER}/package.json`)); }
    catch { throw new Error(`Install ${RENDERER} (pinned in devDependencies) to serve the editor's HarfBuzz modules.`); }
  }
  const result = prepareEditorWasm({ manifestFile, outDir: path.join(root, "public/opf-editor"), rendererRoot, check });
  console.log(result.skipped ? "Editor WASM: no wasm.json in this editor release; nothing to prepare."
    : `Editor WASM: ${result.files} modules, ${result.copied} copied, ${result.verified} already verified, ${(result.bytes / 1048576).toFixed(2)} MiB, all SHA-256 verified.`);
}
