// RR-17 (FF-44, FF-45): the gallery editor serves, same-origin and hash-pinned, every pinned face that an open script, emoji or math
// family needs, and a document in that family loads and draws from exactly that set.
//
// The editor's font gate (opf-editor createFontGate, tested per family in opf-editor test/font-gate-script-families.mjs) asks the renderer
// registry which script packages a document needs and fetches them from `<page>/script-fonts/<package>/`. The gallery's half is the
// manifest it commits (public/opf-editor/script-fonts.json, written by OPF core's prepare-gallery-editor from the published renderer) and
// the files its build copies from the pinned @expo-google-fonts packages. A family whose package is not in that manifest would fall
// back with no error in /editor. For each of the 35 families of the pinned renderer's `scripts` pack this checks
//   - its package, version, scripts and every face (file, weight, SHA-256) are in the manifest exactly as the renderer pins them, under
//     an open license, with no font CDN in the manifest,
//   - the installed package's files (what the build copies) have the manifest's SHA-256, and
//   - a deck that names the family as its Latin, East Asian and complex-script font and draws samples of its script
//     (tests/fixtures/script-family-samples.json: original FF-44 corpus text, FF-45 emoji and math samples that every face covers) loads
//     through the renderer's browser registry served ONLY from the manifest's files (a face the manifest lacks is a 404), resolves each
//     style to the family itself, and renders strictly (`glyphFallback: 'none'`) with every run drawn in the family.
// The bundled editor (public/opf-editor/playground.js) must also point its script loader at the manifest's base URL.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveScriptFonts } from "@openpresentation/opf/composition";
import { BUNDLED_FONT_MANIFEST, loadFonts } from "@openpresentation/opf-render/fonts-node";
import { createScriptTextMeasurement } from "@openpresentation/opf-render/fonts";
import * as browserFonts from "@openpresentation/opf-render/fonts-browser";
import { toSvg } from "@openpresentation/opf-render/svg";

const root = path.resolve(import.meta.dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/opf-editor/script-fonts.json"), "utf8"));
const samples = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/script-family-samples.json"), "utf8"));
const renderer = JSON.parse(fs.readFileSync(path.join(root, "node_modules/@openpresentation/opf-render/package.json"), "utf8"));
const installedRoot = path.join(root, "node_modules/@expo-google-fonts");
const packages = BUNDLED_FONT_MANIFEST.packages as any[];
const sha = (bytes: Buffer) => crypto.createHash("sha256").update(bytes).digest("hex");
const shortName = (name: string) => name.replace("@expo-google-fonts/", "");
const SYMBOL_ONLY = ["Zsym"];
const scriptPackages = packages.filter((pkg) => pkg.pack === "scripts");
const families = scriptPackages
  .filter((pkg) => !pkg.scripts.every((script: string) => SYMBOL_ONLY.includes(script)))
  .map((pkg) => {
    const faces = pkg.faces.map((face: any) => ({ ...face, served: `${shortName(pkg.name)}/${face.file}` }));
    return { family: pkg.faces[0].family as string, package: pkg.name as string, version: pkg.version as string, scripts: pkg.scripts.filter((script: string) => !SYMBOL_ONLY.includes(script)) as string[], faces, weights: [...new Set<number>(faces.filter((face: any) => !face.italic).map((face: any) => face.weight))].sort((a, b) => a - b) };
  });
const byPackage = new Map<string, any>(manifest.packages.map((pkg: any) => [pkg.name, pkg]));
const servedFiles = new Map<string, string>(manifest.packages.flatMap((pkg: any) => pkg.faces.map((face: any) => [`${pkg.directory}/${face.file}`, face.sha256] as const)));
const expectedWeight = (entry: { weights: number[] }, bold: boolean) => [...entry.weights].sort((a, b) => Math.abs(a - (bold ? 700 : 400)) - Math.abs(b - (bold ? 700 : 400)) || a - b)[0];

function drawnRuns(svg: string) {
  const runs: { family: string; weight: number; length: number; text: string }[] = [];
  const attributeOf = (attributes: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(attributes)?.[1];
  const unquote = (value?: string) => value?.split(",")[0].trim().replace(/^['"]|['"]$/g, "") ?? "";
  const decode = (value: string) => value.replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16))).replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  for (const match of svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
    const [, attributes, content] = match;
    const owner = { family: unquote(attributeOf(attributes, "font-family")), weight: Number(attributeOf(attributes, "font-weight") ?? 400), length: Number(attributeOf(attributes, "textLength")) };
    if (!content.includes("<tspan")) { runs.push({ ...owner, text: decode(content) }); continue; }
    for (const span of content.matchAll(/<tspan\b([^>]*)>([^<]*)<\/tspan>/g)) {
      const [, own, text] = span;
      runs.push({ family: unquote(attributeOf(own, "font-family")) || owner.family, weight: Number(attributeOf(own, "font-weight") ?? owner.weight), length: Number(attributeOf(own, "textLength")), text: decode(text) });
    }
  }
  return runs.map((run) => ({ ...run, text: run.text.replace(/[⁦-⁩‎‏‪-‮]/g, "") })).filter((run) => run.text.trim());
}

describe("gallery editor script families", () => {
  it("covers the 35 open script, emoji and math families of the pinned renderer", () => {
    expect(families.map((entry) => entry.family).sort()).toEqual(Object.keys(samples.families).sort());
    expect(families).toHaveLength(35);
    for (const name of ["Noto Sans", "Noto Sans Hebrew", "Noto Naskh Arabic", "Noto Sans JP", "Noto Serif Tibetan", "Noto Color Emoji", "Noto Emoji", "STIX Two Math", "Noto Sans Math"]) expect(families.map((entry) => entry.family)).toContain(name);
  });

  it("serves the script packages of the pinned renderer, exactly, under an open license, with no CDN reference", () => {
    expect(manifest.contract).toBe("opf-gallery-editor-script-fonts/v1");
    expect(manifest.baseUrl).toBe("script-fonts/");
    // The script packages of the renderer (the 35 families and the two symbol faces) are the manifest's packages.
    expect(manifest.packages.map((pkg: any) => pkg.name).sort()).toEqual(scriptPackages.map((pkg) => pkg.name).sort());
    for (const pkg of scriptPackages) {
      const served = byPackage.get(pkg.name);
      expect(served, `${pkg.name} is in public/opf-editor/script-fonts.json`).toBeDefined();
      expect(served.version, `${pkg.name} version`).toBe(pkg.version);
      expect(served.license, `${pkg.name} license`).toBe("OFL-1.1");
      expect([...served.scripts].sort(), `${pkg.name} scripts`).toEqual([...pkg.scripts].sort());
      expect(served.faces.map((face: any) => [face.file, face.family, face.weight, face.italic, face.sha256]), `${pkg.name} faces`).toEqual(pkg.faces.map((face: any) => [face.file, face.family, face.weight, !!face.italic, face.sha256]));
    }
    expect(JSON.stringify(manifest)).not.toMatch(/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr|unpkg\.com|cdnjs|use\.typekit|fontshare/i);
  });

  it("points the bundled editor's script loader at the manifest's base URL", () => {
    const bundle = fs.readFileSync(path.join(root, "public/opf-editor/playground.js"), "utf8");
    expect(bundle).toContain(`scriptBaseUrl:"./${manifest.baseUrl}"`);
    expect(bundle).toMatch(/pendingScripts/);
    expect(bundle).toMatch(/ensureScripts/);
  });

  it("copies from installed packages whose faces have the manifest's SHA-256", () => {
    for (const entry of families) {
      for (const face of entry.faces) {
        const installed = path.join(installedRoot, face.served);
        expect(sha(fs.readFileSync(installed)), `${entry.family}: ${face.served} differs from the manifest hash`).toBe(servedFiles.get(face.served));
        // The prepared copy the build serves, where this checkout has run the prepare step.
        const copy = path.join(root, "public/opf-editor", manifest.baseUrl, face.served);
        if (fs.existsSync(copy)) expect(sha(fs.readFileSync(copy)), `${entry.family}: the prepared copy ${face.served}`).toBe(servedFiles.get(face.served));
      }
    }
  });

  it("loads and draws a deck of every family from the manifest's files alone", async () => {
    const eager = (await loadFonts({ pack: "office", includeOpenFonts: false })).embeddedFonts.filter((face: any) => face.embed !== "used").map((face: any, index: number) => ({ index, family: face.family, weight: face.weight, italic: !!face.italic, data: new Uint8Array(Buffer.from(face.dataUrl.split(",")[1], "base64")) }));
    expect(eager).toHaveLength(33);
    class Face { constructor(public family: string, public bytes: unknown, public descriptors: unknown) {} async load() { return this; } }
    const fonts: any = new Set(); fonts.ready = Promise.resolve();
    const served: string[] = [], missing: string[] = [];
    const base = `https://gallery.test/opf-editor/${manifest.baseUrl}`;
    const fetchManifestOnly = async (url: string) => {
      const file = url.slice(base.length);
      served.push(file);
      if (!url.startsWith(base) || !servedFiles.has(file)) { missing.push(url); return { ok: false, status: 404 }; }
      const bytes = fs.readFileSync(path.join(installedRoot, file));
      return { ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
    };
    const registry: any = (await (browserFonts as any).loadFonts({ faces: eager.map((face) => ({ ...face })), document: { fonts, defaultView: { FontFace: Face } }, fetch: fetchManifestOnly, substitutionPolicy: "visual", fallbackFamily: "Roboto", scriptBaseUrl: base })).registry;
    const report: any[] = [];
    const loaded = new Set<string>();
    for (const entry of families) {
      const row: any = { family: entry.family, route: entry.family, package: shortName(entry.package), version: entry.version, scripts: entry.scripts, files: entry.faces.map((face: any) => face.served), weights: entry.weights, samples: [], lazyBytes: 0 };
      for (const sample of samples.families[entry.family].samples) {
        const deck = {
          $schema: "https://openpresentation.org/schema/opf/v1", name: `Script fixture ${entry.family} ${sample.id}`, ...(sample.language ? { language: sample.language } : {}),
          design: { fontScheme: { id: "x-script-fixture", heading: entry.family, body: entry.family, eastAsian: { heading: entry.family, body: entry.family }, complexScript: { heading: entry.family, body: entry.family } } },
          slides: [{ id: "a", title: sample.text, text: [{ text: sample.text }, { text: sample.text, bold: true }] }],
        };
        const pending: string[] = registry.pendingScripts(deck);
        const before = served.length;
        await registry.ensureScripts(deck);
        const fetched = served.slice(before);
        expect(pending.every((name) => !loaded.has(name)), `${entry.family} ${sample.id}: nothing already loaded is pending`).toBe(true);
        expect(fetched.every((file) => pending.some((name) => file.startsWith(`${shortName(name)}/`))), `${entry.family} ${sample.id}: only the pending packages' files are fetched`).toBe(true);
        for (const name of pending) loaded.add(name);
        expect(registry.pendingScripts(deck), `${entry.family} ${sample.id}: nothing pending after loading`).toEqual([]);
        const held = registry.describeFaces().filter((face: any) => face.family === entry.family).map((face: any) => `${face.weight}${face.italic ? "i" : ""}`).sort();
        expect(held, `${entry.family}: the registry holds the pinned faces`).toEqual(entry.faces.map((face: any) => `${face.weight}${face.italic ? "i" : ""}`).sort());
        for (const bold of [false, true]) {
          const resolved = registry.resolveFont({ fontFamily: entry.family, fontWeight: bold ? 700 : 400, italic: false });
          expect(resolved.resolvedFamily, `${entry.family} ${bold ? "bold" : "regular"}: draws the family`).toBe(entry.family);
          expect(resolved.resolvedWeight).toBe(expectedWeight(entry, bold));
          expect(resolved.compatibility, `${entry.family}: exact, or visual for a missing weight`).toBe(entry.weights.includes(bold ? 700 : 400) ? "exact" : "visual");
          expect(resolved.substitute).toBe(false);
        }
        const notes: unknown[] = [];
        const strict = (createScriptTextMeasurement as any)(registry.textMeasurement, resolveScriptFonts(deck), { glyphFallback: "none", onFallback: (note: unknown) => notes.push(note) });
        const [svg] = (toSvg as any)(deck, { fonts: { textMeasurement: strict }, glyphFallback: "none", onDiagnostic: (value: any) => { if (/glyph-fallback|missing-glyph/.test(value.code)) notes.push(value); } });
        expect(notes, `${entry.family} ${sample.id}: no glyph fallback`).toEqual([]);
        const runs = drawnRuns(svg);
        expect(runs.length, `${entry.family} ${sample.id}: title and two body runs`).toBeGreaterThanOrEqual(3);
        for (const run of runs) {
          expect(run.family, `${entry.family} ${sample.id}: "${[...run.text].slice(0, 12).join("")}" is drawn in the family`).toBe(entry.family);
          expect(entry.weights).toContain(run.weight);
          expect(Number.isFinite(run.length) && run.length > 0).toBe(true);
        }
        expect(runs.some((run) => run.text.replace(/\s+/g, "") === sample.text.replace(/\s+/g, "")), `${entry.family} ${sample.id}: a run carries the whole sample`).toBe(true);
        row.samples.push(sample.id);
      }
      row.lazyBytes = entry.faces.reduce((total: number, face: any) => total + fs.statSync(path.join(installedRoot, face.served)).size, 0);
      report.push(row);
    }
    expect(missing, "nothing outside the manifest is requested").toEqual([]);
    // The evidence the font tracker reads (core scripts/assemble-script-host-evidence.mjs): which families the gallery editor serves and draws.
    if (process.env.SCRIPT_HOST_REPORT) {
      fs.mkdirSync(path.dirname(process.env.SCRIPT_HOST_REPORT), { recursive: true });
      fs.writeFileSync(process.env.SCRIPT_HOST_REPORT, `${JSON.stringify({ renderer: renderer.version, manifestVersion: renderer.version, families: report.length, filesFetchedInTotal: new Set(served).size, report }, null, 1)}\n`);
    }
    expect(report).toHaveLength(35);
  }, 180_000);
});
