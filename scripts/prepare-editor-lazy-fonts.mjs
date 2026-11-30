// Materialize the editor's lazily loaded vendored fonts at build time (FF-31). Never committed.
//
// The editor previews the default Aptos scheme with Intos, and the open families with their own faces, fetching them on
// demand from /opf-editor/fonts/<family>/ (the renderer's ensureLazyFonts, SHA-256 verified by the loader). The faces are
// binaries, so the repository keeps only the reviewable manifest, public/opf-editor/lazy-fonts.json (written by OPF core's
// prepare-gallery-editor from the published renderer: every vendored package with its exact upstream version, SPDX license,
// license-file and notice hashes, and each face's SHA-256). This script copies each package directory's faces from the pinned
// @openpresentation/opf-render package in node_modules (which ships them under fonts/) into the untracked
// public/opf-editor/fonts/ directory, verifying every hash, and copies each package's authentic PROVENANCE.json beside
// them. Check mode compares that metadata byte-for-byte with the same pinned renderer; it never authors attribution.
// Nothing is fetched from a font CDN, and a face that differs from the manifest fails the build.
//
//   node scripts/prepare-editor-lazy-fonts.mjs          copy (skipping files already verified) and verify
//   node scripts/prepare-editor-lazy-fonts.mjs --check  verify the copied files only
//
// Without public/opf-editor/lazy-fonts.json (an editor release that does not load vendored fonts) this does nothing.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const CONTRACT = "opf-gallery-editor-lazy-fonts/v1";
const RENDERER = "@openpresentation/opf-render";
const ALLOWED_LICENSES = ["OFL-1.1", "Apache-2.0", "MIT", "UFL-1.0"];
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const hex = /^[0-9a-f]{64}$/;
const fileName = /^[A-Za-z0-9_.-]+$/;

/** Throws unless the manifest is the exact, license-checked, relative-path contract this script accepts. */
export function verifyManifest(manifest) {
  const fail = (message) => { throw new Error(`lazy-fonts.json: ${message}`); };
  if (manifest?.contract !== CONTRACT) fail("unknown contract");
  if (manifest.baseUrl !== "./") fail("baseUrl must be the page directory ./");
  if (manifest.renderer?.name !== RENDERER || !/^\d+\.\d+\.\d+$/.test(manifest.renderer.version ?? "")) fail("the renderer that ships the files needs an exact version");
  if (!Array.isArray(manifest.packages) || !manifest.packages.length) fail("no packages");
  const seen = new Set(), directories = new Set();
  for (const pkg of manifest.packages) {
    if (!/^fonts\/[a-z0-9-]+$/.test(pkg.directory) || directories.has(pkg.directory)) fail(`${pkg.name} needs a unique fonts/<name> directory`);
    directories.add(pkg.directory);
    if (typeof pkg.version !== "string" || !pkg.version || /[\^~*<>=\s]/.test(pkg.version)) fail(`${pkg.name} needs a pinned version (exact semver or a commit id)`);
    if (!ALLOWED_LICENSES.includes(pkg.license)) fail(`${pkg.name} license ${pkg.license} is not allowed`);
    if (!hex.test(pkg.licenseSha256) || !fileName.test(pkg.licenseFile ?? "")) fail(`${pkg.name} needs a hashed license file`);
    if (pkg.noticeFile !== undefined && (!hex.test(pkg.noticeSha256) || !fileName.test(pkg.noticeFile))) fail(`${pkg.name} needs a hashed notice file`);
    for (const face of pkg.faces ?? []) {
      const id = `${pkg.directory}/${face.file}`;
      if (!/^[A-Za-z0-9_.-]+\.ttf$/.test(face.file) || face.file.includes("..") || !hex.test(face.sha256) || seen.has(id)) fail(`${id} is not a unique hashed relative .ttf`);
      seen.add(id);
    }
    if (!pkg.faces?.length) fail(`${pkg.name} has no faces`);
  }
  return manifest;
}

/**
 * @param {{manifestFile: string, outDir: string, rendererRoot?: string, check?: boolean}} options
 *
 * Copy and verify. `outDir` is the page directory's `fonts/` folder; `rendererRoot` is the installed
 * `@openpresentation/opf-render` package directory (its `fonts/<name>/` directories hold the source files).
 * Returns { copied, verified, bytes, packages }.
 */
export function prepareLazyFonts({ manifestFile, outDir, rendererRoot, check = false }) {
  if (!fs.existsSync(manifestFile)) return { copied: 0, verified: 0, bytes: 0, packages: 0, skipped: true };
  const manifest = verifyManifest(JSON.parse(fs.readFileSync(manifestFile, "utf8")));
  if (!rendererRoot) {
    const require = createRequire(path.resolve(manifestFile));
    rendererRoot = path.dirname(require.resolve(`${RENDERER}/package.json`));
  }
  const installed = JSON.parse(fs.readFileSync(path.join(rendererRoot, "package.json"), "utf8"));
  if (installed.name !== RENDERER || installed.version !== manifest.renderer.version) throw new Error(`Expected ${RENDERER}@${manifest.renderer.version}, found ${installed.name}@${installed.version}: install the pinned version.`);
  let copied = 0, verified = 0, bytes = 0;
  const notices = [];
  // The page fetches ./fonts/<name>/<file>; outDir is <page>/fonts, so a package directory is fonts/<name> relative to the page.
  const target = (pkg) => path.join(outDir, pkg.directory.slice("fonts/".length));
  const source = (pkg) => path.join(rendererRoot ?? "", pkg.directory);
  const within = (directory, file) => {
    const resolved = path.resolve(directory, file);
    if (!resolved.startsWith(path.resolve(directory) + path.sep)) throw new Error(`${file} escapes its package directory.`);
    return resolved;
  };
  for (const pkg of manifest.packages) {
    const provenanceBytes = fs.readFileSync(within(source(pkg), "PROVENANCE.json"));
    const provenance = JSON.parse(provenanceBytes.toString("utf8"));
    const sourceFaces = new Map((provenance.faces ?? []).map(face => [face.file, face.sha256]));
    if (provenance.license !== pkg.license || provenance.licenseSha256 !== pkg.licenseSha256 || sourceFaces.size !== pkg.faces.length || !pkg.faces.every(face => sourceFaces.get(face.file) === face.sha256)) {
      throw new Error(`${pkg.directory}/PROVENANCE.json differs from the manifest license or face hashes.`);
    }
    // Upstream filenames/URLs and renderer-added notices can differ from serving metadata (for example Intos).
    // Preserve the published record exactly instead of regenerating or normalizing any attribution fields.
    const provenanceDestination = within(target(pkg), "PROVENANCE.json");
    if (check) {
      if (!fs.existsSync(provenanceDestination) || !fs.readFileSync(provenanceDestination).equals(provenanceBytes)) throw new Error(`${pkg.directory}/PROVENANCE.json is missing or differs from the pinned renderer.`);
    } else {
      fs.mkdirSync(path.dirname(provenanceDestination), { recursive: true });
      fs.writeFileSync(provenanceDestination, provenanceBytes);
    }
    const files = [
      { file: pkg.licenseFile, sha256: pkg.licenseSha256, label: "license" },
      ...(pkg.noticeFile ? [{ file: pkg.noticeFile, sha256: pkg.noticeSha256, label: "notice" }] : []),
    ];
    let licenseText = "";
    for (const item of files) {
      const destination = within(target(pkg), item.file);
      let data;
      if (check) {
        if (!fs.existsSync(destination)) throw new Error(`${pkg.directory}/${item.file} is missing: run node scripts/prepare-editor-lazy-fonts.mjs.`);
        data = fs.readFileSync(destination);
      } else data = fs.readFileSync(within(source(pkg), item.file));
      if (sha256(data) !== item.sha256) throw new Error(`${pkg.name} ${item.label} file ${item.file} differs from the manifest hash.`);
      if (!check) { fs.mkdirSync(path.dirname(destination), { recursive: true }); fs.writeFileSync(destination, data); }
      licenseText += `${licenseText ? "\n\n" : ""}${data.toString("utf8").replace(/\r\n/g, "\n").trim()}`;
    }
    notices.push(`${pkg.name}@${pkg.version} (${pkg.license}), ${pkg.source}\n\n${licenseText}`);
    for (const face of pkg.faces) {
      const destination = within(target(pkg), face.file);
      if (fs.existsSync(destination) && sha256(fs.readFileSync(destination)) === face.sha256) { verified++; bytes += fs.statSync(destination).size; continue; }
      if (check) throw new Error(`${pkg.directory}/${face.file} is missing or differs from the manifest: run node scripts/prepare-editor-lazy-fonts.mjs.`);
      const data = fs.readFileSync(within(source(pkg), face.file));
      if (sha256(data) !== face.sha256) throw new Error(`${pkg.name}/${face.file} differs from the manifest hash: reinstall the pinned ${RENDERER}.`);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, data);
      copied++; bytes += data.length;
    }
  }
  const header = `Vendored fonts served with the OPF editor preview.\nEvery face is a pinned, unmodified copy from ${RENDERER}@${manifest.renderer.version}, verified against the SHA-256 in lazy-fonts.json.\n`;
  const text = `${header}\n${notices.join("\n\n---\n\n")}\n`;
  const noticeFile = path.join(outDir, "LICENSES.txt");
  if (check) { if (!fs.existsSync(noticeFile) || fs.readFileSync(noticeFile, "utf8") !== text) throw new Error("fonts/LICENSES.txt is missing or stale."); }
  else { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(noticeFile, text); }
  return { copied, verified, bytes, packages: manifest.packages.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = path.resolve(import.meta.dirname, "..");
  const require = createRequire(path.join(root, "package.json"));
  const manifestFile = path.join(root, "public/opf-editor/lazy-fonts.json");
  const check = process.argv.includes("--check");
  let rendererRoot;
  if (fs.existsSync(manifestFile)) {
    try { rendererRoot = path.dirname(require.resolve(`${RENDERER}/package.json`)); }
    catch { throw new Error(`Install ${RENDERER} (pinned in devDependencies) to serve the editor's vendored fonts.`); }
  }
  const result = prepareLazyFonts({ manifestFile, outDir: path.join(root, "public/opf-editor/fonts"), rendererRoot, check });
  console.log(result.skipped ? "Editor lazy fonts: no lazy-fonts.json in this editor release; nothing to prepare."
    : `Editor lazy fonts: ${result.packages} packages, ${result.copied} copied, ${result.verified} already verified, ${(result.bytes / 1048576).toFixed(1)} MiB, all SHA-256 verified.`);
}
