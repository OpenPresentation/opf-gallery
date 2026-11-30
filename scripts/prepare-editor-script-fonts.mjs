// Materialize the editor's script fonts at build time (FF-19). Never committed.
//
// The editor previews non-Latin documents with pinned OFL Noto faces it fetches lazily from
// /opf-editor/script-fonts/. They are binaries (63 files, 66.9 MiB), so the repository keeps only the reviewable
// manifest, public/opf-editor/script-fonts.json (written by OPF core's prepare-gallery-editor from the published
// renderer: exact package versions, SPDX license, license-file hash and per-face SHA-256). This script copies each
// face from the pinned @expo-google-fonts/* package in node_modules into the untracked
// public/opf-editor/script-fonts/ directory, verifying every hash, and writes the license notices beside them.
// Nothing is fetched from a font CDN, and a face that differs from the manifest fails the build.
//
//   node scripts/prepare-editor-script-fonts.mjs          copy (skipping files already verified) and verify
//   node scripts/prepare-editor-script-fonts.mjs --check  verify the copied files only
//
// Without public/opf-editor/script-fonts.json (an editor release that does not use script fonts) this does nothing.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const CONTRACT = "opf-gallery-editor-script-fonts/v1";
const ALLOWED_LICENSES = ["OFL-1.1"];
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const hex = /^[0-9a-f]{64}$/;

/** Throws unless the manifest is the exact, license-checked, relative-path contract this script accepts. */
export function verifyManifest(manifest) {
  const fail = (message) => { throw new Error(`script-fonts.json: ${message}`); };
  if (manifest?.contract !== CONTRACT) fail("unknown contract");
  if (manifest.baseUrl !== "script-fonts/") fail("baseUrl must be script-fonts/");
  if (!Array.isArray(manifest.packages) || !manifest.packages.length) fail("no packages");
  const seen = new Set();
  for (const pkg of manifest.packages) {
    if (!/^@expo-google-fonts\/(?:noto-[a-z0-9-]+|stix-two-math)$/.test(pkg.name) || pkg.directory !== pkg.name.split("/").pop()) fail(`${pkg.name} is not a pinned noto package`);
    if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) fail(`${pkg.name} needs an exact version`);
    if (!ALLOWED_LICENSES.includes(pkg.license)) fail(`${pkg.name} license ${pkg.license} is not allowed`);
    if (!hex.test(pkg.licenseSha256) || !/^[A-Za-z0-9_.-]+$/.test(pkg.licenseFile)) fail(`${pkg.name} needs a hashed license file`);
    for (const face of pkg.faces ?? []) {
      const id = `${pkg.directory}/${face.file}`;
      if (!/^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.ttf$/.test(face.file) || !hex.test(face.sha256) || seen.has(id)) fail(`${id} is not a unique hashed relative .ttf`);
      seen.add(id);
    }
    if (!pkg.faces?.length) fail(`${pkg.name} has no faces`);
  }
  return manifest;
}

/**
 * @param {{manifestFile: string, outDir: string, resolvePackage?: (name: string) => string, check?: boolean}} options
 *
 * Copy and verify. `resolvePackage(name)` returns the installed package directory (default: node_modules).
 * Returns { copied, verified, bytes }.
 */
export function prepareScriptFonts({ manifestFile, outDir, resolvePackage, check = false }) {
  if (!fs.existsSync(manifestFile)) return { copied: 0, verified: 0, bytes: 0, skipped: true };
  const manifest = verifyManifest(JSON.parse(fs.readFileSync(manifestFile, "utf8")));
  let copied = 0, verified = 0, bytes = 0;
  const notices = [];
  for (const pkg of manifest.packages) {
    const target = path.join(outDir, pkg.directory);
    let source;
    if (!check) {
      source = resolvePackage?.(pkg.name);
      if (!source) throw new Error("prepareScriptFonts needs resolvePackage to copy faces.");
      const installed = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf8"));
      if (installed.version !== pkg.version) throw new Error(`Expected ${pkg.name}@${pkg.version}, found ${installed.version}: install the pinned version.`);
    }
    const licenseFile = check ? path.join(target, pkg.licenseFile) : path.join(source, pkg.licenseFile);
    if (check && !fs.existsSync(licenseFile)) throw new Error(`${pkg.directory}/${pkg.licenseFile} is missing: run node scripts/prepare-editor-script-fonts.mjs.`);
    const license = fs.readFileSync(licenseFile);
    if (sha256(license) !== pkg.licenseSha256) throw new Error(`${pkg.name}/${pkg.licenseFile} differs from the manifest hash.`);
    if (!check) { fs.mkdirSync(target, { recursive: true }); fs.writeFileSync(path.join(target, pkg.licenseFile), license); }
    notices.push(`${pkg.name}@${pkg.version} (${pkg.license}), ${pkg.source}\n\n${license.toString("utf8").replace(/\r\n/g, "\n").trim()}`);
    for (const face of pkg.faces) {
      const destination = path.join(target, face.file);
      if (!path.resolve(destination).startsWith(path.resolve(target) + path.sep)) throw new Error(`${face.file} escapes its package directory.`);
      let data;
      if (fs.existsSync(destination) && sha256(fs.readFileSync(destination)) === face.sha256) { verified++; bytes += fs.statSync(destination).size; continue; }
      if (check) throw new Error(`${pkg.directory}/${face.file} is missing or differs from the manifest: run node scripts/prepare-editor-script-fonts.mjs.`);
      data = fs.readFileSync(path.join(source, face.file));
      if (sha256(data) !== face.sha256) throw new Error(`${pkg.name}/${face.file} differs from the manifest hash: reinstall the pinned package.`);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, data);
      copied++; bytes += data.length;
    }
  }
  const header = "Script fonts served with the OPF editor preview.\nEvery face is a pinned, unmodified copy from the npm package named below, verified against the SHA-256 in script-fonts.json.\n";
  const text = `${header}\n${notices.join("\n\n---\n\n")}\n`;
  const noticeFile = path.join(outDir, "LICENSES.txt");
  if (check) { if (!fs.existsSync(noticeFile) || fs.readFileSync(noticeFile, "utf8") !== text) throw new Error("script-fonts/LICENSES.txt is missing or stale."); }
  else { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(noticeFile, text); }
  return { copied, verified, bytes };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = path.resolve(import.meta.dirname, "..");
  const require = createRequire(path.join(root, "package.json"));
  const manifestFile = path.join(root, "public/opf-editor/script-fonts.json");
  const result = prepareScriptFonts({
    manifestFile, outDir: path.join(root, "public/opf-editor/script-fonts"), check: process.argv.includes("--check"),
    resolvePackage: (name) => {
      try { return path.dirname(require.resolve(`${name}/package.json`)); }
      catch { throw new Error(`Install ${name} (pinned in devDependencies) to serve the editor's script fonts.`); }
    },
  });
  console.log(result.skipped ? "Editor script fonts: no script-fonts.json in this editor release; nothing to prepare."
    : `Editor script fonts: ${result.copied} copied, ${result.verified} already verified, ${(result.bytes / 1048576).toFixed(1)} MiB, all SHA-256 verified.`);
}
