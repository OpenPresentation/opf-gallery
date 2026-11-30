// RR-17 (FF-41): the gallery editor serves, same-origin and hash-pinned, every vendored face that a Latin family's preview needs.
//
// The editor's font gate (opf-editor createFontGate, tested per family in opf-editor test/font-gate-latin-families.mjs) asks the
// renderer registry which vendored files a document draws and fetches them from `<page>/fonts/<name>/`. The gallery's half is the
// manifest it commits (public/opf-editor/lazy-fonts.json) and copies from the pinned renderer at build time: a family whose route
// face is not in that manifest would fall back to Roboto in /editor with no error. For every Latin family the pinned renderer's
// policy names, this checks that each face of its route family (all four styles, a superset of what one deck draws) is in the
// manifest with the renderer's own SHA-256, that nothing in the manifest is a font CDN URL, and it reports the lazy budget per family.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BUNDLED_FONT_MANIFEST } from "@openpresentation/opf-render/fonts-node";
import { FONT_POLICY } from "@openpresentation/opf-render/fonts";

const root = path.resolve(import.meta.dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/opf-editor/lazy-fonts.json"), "utf8"));
const renderer = JSON.parse(fs.readFileSync(path.join(root, "node_modules/@openpresentation/opf-render/package.json"), "utf8"));
const LATIN_PACKS = new Set(["base", "office", "open"]);
const packages = BUNDLED_FONT_MANIFEST.packages as any[];
const lazy = (pkg: any) => Boolean(pkg.vendored) && (pkg.pack === "open" || pkg.embed === "used");
const served = new Set<string>(manifest.packages.flatMap((pkg: any) => pkg.faces.map((face: any) => `${pkg.directory}/${face.file}`)));

function facesOf(family: string) {
  return packages.flatMap((pkg) => pkg.faces.filter((face: any) => face.family.toLowerCase() === family.toLowerCase()).map((face: any) => ({ ...face, pack: pkg.pack, lazy: lazy(pkg), path: pkg.vendored ? `${pkg.vendored}/${face.file}` : null })));
}
const aliases = Object.fromEntries(packages.filter((pkg) => pkg.pack === "open" && pkg.renamedFrom).map((pkg) => [pkg.renamedFrom.toLowerCase(), pkg.faces[0].family]));
const families: { family: string; route: string; faces: any[] }[] = [];
for (const row of FONT_POLICY.families as any[]) {
  let route: string;
  if (row.replacement) route = row.replacement.family; else if (facesOf(row.family).length) route = row.family; else continue;
  if (aliases[row.family.toLowerCase()]) route = aliases[row.family.toLowerCase()];
  const faces = facesOf(route);
  if (!faces.length || !faces.every((face) => LATIN_PACKS.has(face.pack))) continue;
  families.push({ family: row.family, route, faces });
}

describe("gallery editor Latin families", () => {
  it("serves the manifest of the pinned renderer, exactly", () => {
    expect(manifest.renderer).toEqual({ name: "@openpresentation/opf-render", version: renderer.version });
    const vendored = packages.filter(lazy).flatMap((pkg) => pkg.faces.map((face: any) => `${pkg.vendored}/${face.file}`));
    expect([...served].sort()).toEqual([...vendored].sort());
  });

  it("covers the Latin families the policy names", () => {
    expect(families.length).toBeGreaterThanOrEqual(60);
    for (const name of ["Aptos", "Aptos Narrow", "Arial", "Calibri", "Garamond", "Segoe UI", "Impact", "Raleway", "Playfair Display", "Liberation Sans", "Liberation Serif", "Liberation Mono"]) expect(families.map((entry) => entry.family)).toContain(name);
  });

  it("lists every vendored face of every Latin family's route, hash-pinned, with no CDN reference", () => {
    const byFile = new Map<string, string>();
    for (const pkg of manifest.packages) for (const face of pkg.faces) byFile.set(`${pkg.directory}/${face.file}`, face.sha256);
    const budget: Record<string, number> = {};
    const files: Record<string, string[]> = {};
    for (const entry of families) {
      for (const face of entry.faces.filter((candidate) => candidate.lazy)) {
        expect(byFile.get(face.path), `${entry.family}: ${face.path} is in public/opf-editor/lazy-fonts.json`).toBe(face.sha256);
        const file = path.join(root, "node_modules/@openpresentation/opf-render", face.path);
        budget[entry.family] = (budget[entry.family] ?? 0) + fs.statSync(file).size;
        (files[entry.family] ??= []).push(face.path);
      }
    }
    // The evidence the font tracker reads (core scripts/assemble-latin-host-evidence.mjs): which families the gallery editor serves.
    if (process.env.LATIN_HOST_REPORT) {
      fs.mkdirSync(path.dirname(process.env.LATIN_HOST_REPORT), { recursive: true });
      fs.writeFileSync(process.env.LATIN_HOST_REPORT, `${JSON.stringify({ renderer: renderer.version, manifestVersion: manifest.renderer.version, families: families.length, report: families.map((entry) => ({ family: entry.family, route: entry.route, files: files[entry.family] ?? [], lazyBytes: budget[entry.family] ?? 0 })) }, null, 1)}
`);
    }
    expect(JSON.stringify(manifest)).not.toMatch(/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr|unpkg\.com|cdnjs|use\.typekit|fontshare/i);
    // The largest family (all four styles of the route family) stays a sensible lazy download; the editor fetches face by face, so one deck draws fewer.
    const largest = Math.max(...Object.values(budget));
    expect(largest).toBeLessThan(6 * 1024 * 1024);
  });
});
