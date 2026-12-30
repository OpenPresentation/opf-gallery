// FF-46 (opf#362): the gallery editor serves, same-origin and hash-pinned, the faces that every proprietary script, emoji, math and
// code-table name commissioned in opf#362 (native visual acceptance remains separate) is drawn with, and a document that names it loads and draws from exactly them.
//
// tests/editor-script-families.test.ts covers the open route faces by their own names; a deck that names Microsoft YaHei or Wingdings
// never matched it. For each name of tests/fixtures/script-name-families.json (the table opf-render's test/script-name-hosts.mjs checks
// against core's policy, the FF-44 corpus and the pinned faces) this checks
//   - every face that draws the name (its policy route, the designated script face where the route lacks a script, or the chain faces of a
//     code table) is in the manifest the gallery commits (public/opf-editor/script-fonts.json) with the renderer's SHA-256, and the
//     installed file the build copies has it;
//   - decks that name it (as every font-scheme slot; a code-table name as the run font) and draw its samples load through the renderer's
//     browser registry served ONLY from the manifest's files (a face the manifest lacks is a 404), resolve the name to its policy route
//     with the policy sizeAdjust, and render with every run in the face of its script: strictly (`glyphFallback: 'none'`, no fallback
//     note) where the route covers the script, with the designated script face as the only fallback where it does not (Sylfaen's
//     Armenian and Georgian), at the adjusted size for a sizeAdjust row, and every mapped symbol code in the chain face that has it.
// SCRIPT_NAME_HOST_REPORT=<file> writes the evidence the font tracker reads (core scripts/assemble-script-name-host-evidence.mjs).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveScriptFonts } from "@openpresentation/opf/composition";
import * as coreSymbols from "@openpresentation/opf/symbol-font-encodings";
import { BUNDLED_FONT_MANIFEST, loadFonts } from "@openpresentation/opf-render/fonts-node";
import * as renderFonts from "@openpresentation/opf-render/fonts";
import * as browserFonts from "@openpresentation/opf-render/fonts-browser";
import { toSvg } from "@openpresentation/opf-render/svg";

// adjustedFontSize is exported at runtime but not declared in the renderer's types.
const { SYMBOL_PREVIEW_FACES, adjustedFontSize, createScriptTextMeasurement, fontPolicyFor } = renderFonts as any;
const root = path.resolve(import.meta.dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/opf-editor/script-fonts.json"), "utf8"));
const table = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/script-name-families.json"), "utf8"));
const renderer = JSON.parse(fs.readFileSync(path.join(root, "node_modules/@openpresentation/opf-render/package.json"), "utf8"));
const installedRoot = path.join(root, "node_modules/@expo-google-fonts");
const packages = BUNDLED_FONT_MANIFEST.packages as any[];
const sha = (bytes: Buffer) => crypto.createHash("sha256").update(bytes).digest("hex");
const shortName = (name: string) => name.replace("@expo-google-fonts/", "");
const servedFiles = new Map<string, string>(manifest.packages.flatMap((pkg: any) => pkg.faces.map((face: any) => [`${pkg.directory}/${face.file}`, face.sha256] as const)));
const names = Object.keys(table.families).sort();
const packageOf = (family: string) => packages.find((pkg) => pkg.faces.some((face: any) => face.family === family));
const weightsOf = (family: string) => [...new Set<number>(packageOf(family).faces.filter((face: any) => face.family === family && !face.italic).map((face: any) => face.weight))].sort((a, b) => a - b);
const expectedWeight = (family: string, bold: boolean) => [...weightsOf(family)].sort((a, b) => Math.abs(a - (bold ? 700 : 400)) - Math.abs(b - (bold ? 700 : 400)) || a - b)[0];
const facesOf = (entry: any, script: any): string[] => (entry.kind === "code-table" ? Object.keys(script.faces) : [script.route]);
/** The upright files of a face: what a host serves for it (Noto Sans, the office pack's face, also arrives eagerly). */
const filesOf = (family: string) => { const pkg = packageOf(family); return pkg.faces.filter((face: any) => face.family === family && !face.italic).map((face: any) => ({ served: `${shortName(pkg.name)}/${face.file}`, sha256: face.sha256 as string, pack: pkg.pack as string })); };
const symbolTables = new Map<string, any>((coreSymbols as any).SYMBOL_FONT_ENCODINGS.families.map((entry: any) => [entry.family, entry]));
const decodeUnicode = (value: string) => String.fromCodePoint(...value.split("+").map((part) => parseInt(part, 16)));
const mappedText = (name: string, codes: string) => codes.split(" ").map((code) => decodeUnicode(symbolTables.get(name).codes.find((item: any) => item.code === parseInt(code, 16)).unicode)).join("");
const squash = (text: string) => text.replace(/[\s︎️]+/g, "");

const nameDeck = (name: string, sample: any) => ({
  $schema: "https://openpresentation.org/schema/opf/v1", name: `Script name fixture ${name} ${sample.id}`, ...(sample.language ? { language: sample.language } : {}),
  design: { fontScheme: { id: "x-script-name-fixture", heading: name, body: name, eastAsian: { heading: name, body: name }, complexScript: { heading: name, body: name } } },
  slides: [{ id: "a", title: sample.text, text: [{ text: sample.text }, { text: sample.text, bold: true }] }],
});
const codeDeck = (name: string, sample: any) => {
  const text = sample.codes.split(" ").map((code: string) => String.fromCharCode(0xf000 + parseInt(code, 16))).join("");
  return { $schema: "https://openpresentation.org/schema/opf/v1", name: `Script name fixture ${name} ${sample.id}`, slides: [{ id: "a", text: [{ text, fontFamily: name }, { text, fontFamily: name, bold: true }] }] };
};

function drawnRuns(svg: string) {
  const runs: { family: string; weight: number; size: number; length: number; text: string }[] = [];
  const attributeOf = (attributes: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(attributes)?.[1];
  const unquote = (value?: string) => value?.split(",")[0].trim().replace(/^['"]|['"]$/g, "") ?? "";
  const decode = (value: string) => value.replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16))).replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  for (const match of svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
    const [, attributes, content] = match;
    const owner = { family: unquote(attributeOf(attributes, "font-family")), weight: Number(attributeOf(attributes, "font-weight") ?? 400), size: Number(attributeOf(attributes, "font-size")), length: Number(attributeOf(attributes, "textLength")) };
    if (!content.includes("<tspan")) { runs.push({ ...owner, text: decode(content) }); continue; }
    for (const span of content.matchAll(/<tspan\b([^>]*)>([^<]*)<\/tspan>/g)) {
      const [, own, text] = span;
      runs.push({ family: unquote(attributeOf(own, "font-family")) || owner.family, weight: Number(attributeOf(own, "font-weight") ?? owner.weight), size: Number(attributeOf(own, "font-size") ?? owner.size), length: Number(attributeOf(own, "textLength")), text: decode(text) });
    }
  }
  return runs.map((run) => ({ ...run, text: run.text.replace(/[⁦-⁩‎‏‪-‮]/g, "") })).filter((run) => run.text.trim());
}

describe("gallery editor script names", () => {
  it("covers the 23 commissioned proprietary names with the routes of the pinned renderer and core's policy", () => {
    expect(table.schema).toBe("opf-script-name-families/v1");
    expect(names).toHaveLength(23);
    for (const name of names) {
      const entry = table.families[name];
      if (entry.kind === "code-table") expect(entry.chain, `${name}: the renderer's code-table chain`).toEqual((SYMBOL_PREVIEW_FACES as any)[name]);
      else {
        expect(entry.route, `${name}: core's policy replacement`).toBe((fontPolicyFor as any)(name).replacement.family);
        expect(entry.sizeAdjust, `${name}: the policy sizeAdjust`).toBe((fontPolicyFor as any)(name).replacement.sizeAdjust);
      }
    }
  });

  it("serves every face that draws a name from the manifest, with the installed file's SHA-256", () => {
    for (const name of names) {
      const entry = table.families[name];
      for (const script of entry.scripts) {
        for (const family of facesOf(entry, script)) {
          for (const file of filesOf(family)) {
            // Noto Sans is the office pack's eager face; every other face is a script package the manifest serves.
            if (file.pack !== "scripts") continue;
            expect(servedFiles.get(file.served), `${name}: ${file.served} is in public/opf-editor/script-fonts.json with the renderer's hash`).toBe(file.sha256);
            expect(sha(fs.readFileSync(path.join(installedRoot, file.served))), `${name}: the installed ${file.served}`).toBe(file.sha256);
          }
        }
      }
    }
  });

  it("loads and draws every name from the manifest's files alone, in its route faces", async () => {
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
    for (const name of names) {
      const entry = table.families[name];
      const codeTable = entry.kind === "code-table";
      const row: any = { family: name, kind: entry.kind, route: entry.route, ...(entry.sizeAdjust ? { sizeAdjust: entry.sizeAdjust } : {}), scripts: [], files: [], samples: [], lazyBytes: 0 };
      for (const script of entry.scripts) {
        const faces = facesOf(entry, script);
        const faceOf = new Map<string, string[]>();
        if (codeTable) for (const [face, codes] of Object.entries<string>(script.faces)) for (const code of codes.split(" ")) for (const character of mappedText(name, code)) faceOf.set(character, [...(faceOf.get(character) ?? []), face]);
        for (const sample of script.samples) {
          const where = `${name} ${sample.id}`;
          const deck = codeTable ? codeDeck(name, sample) : nameDeck(name, sample);
          const pending: string[] = registry.pendingScripts(deck);
          const before = served.length;
          await registry.ensureScripts(deck);
          const fetched = served.slice(before);
          expect(pending.every((item) => !loaded.has(item)), `${where}: nothing already loaded is pending`).toBe(true);
          expect(fetched.every((file) => pending.some((item) => file.startsWith(`${shortName(item)}/`))), `${where}: only the pending packages' files are fetched`).toBe(true);
          for (const item of pending) loaded.add(item);
          expect(registry.pendingScripts(deck), `${where}: nothing pending after loading`).toEqual([]);
          for (const family of faces) expect(registry.describeFaces().some((face: any) => face.family === family), `${where}: the registry holds ${family}`).toBe(true);
          for (const bold of [false, true]) {
            const resolved = registry.resolveFont({ fontFamily: name, fontWeight: bold ? 700 : 400, italic: false });
            expect(resolved.resolvedFamily, `${where} ${bold ? "bold" : "regular"}: resolves to the policy route`).toBe(entry.route);
            expect(resolved.substitute, `${where}: a substitute`).toBe(true);
            expect(resolved.compatibility, `${where}: visual`).toBe("visual");
            if (codeTable) expect(resolved.symbolEncoding, `${where}: carries the encoding`).toBe(name);
            else {
              expect(resolved.resolvedWeight, `${where}: the route's nearest weight`).toBe(expectedWeight(entry.route, bold));
              expect(resolved.sizeAdjust, `${where}: the policy sizeAdjust`).toBe(entry.sizeAdjust);
            }
          }
          const notes: any[] = [], diagnostics: any[] = [];
          let svg: string;
          if (codeTable) svg = (toSvg as any)(deck, 1, { fonts: { textMeasurement: registry.textMeasurement }, onDiagnostic: (value: any) => diagnostics.push(value) });
          else {
            const strict = (createScriptTextMeasurement as any)(registry.textMeasurement, resolveScriptFonts(deck as any), { glyphFallback: "none", onFallback: (note: unknown) => notes.push(note) });
            svg = (toSvg as any)(deck, 1, { fonts: { textMeasurement: strict }, glyphFallback: "none", onDiagnostic: (value: any) => diagnostics.push(value) });
          }
          const fallbacks = diagnostics.filter((value) => /glyph-fallback|missing-glyph/.test(value.code));
          expect(fallbacks.some((value) => value.code === "missing-glyph"), `${where}: no missing glyph`).toBe(false);
          if (codeTable) {
            for (const value of fallbacks) {
              expect([value.fontFamily, value.scripts], `${where}: only the code map`).toEqual([name, ["Zsym"]]);
              expect(entry.chain.includes(value.fallbackFamily) && !value.placeholder, `${where}: mapped to a chain face, no placeholder`).toBe(true);
            }
          } else if (script.via === "policy") expect([...notes, ...fallbacks], `${where}: no glyph fallback`).toEqual([]);
          else {
            for (const value of [...notes, ...fallbacks]) expect([name, entry.route].includes(value.fontFamily) && value.fallbackFamily === script.route && JSON.stringify(value.scripts) === JSON.stringify([script.script]), `${where}: the only fallback is to ${script.route} for ${script.script}`).toBe(true);
          }
          const runs = drawnRuns(svg);
          expect(runs.length, `${where}: the deck draws its runs`).toBeGreaterThanOrEqual(codeTable ? 2 : 3);
          if (codeTable) {
            for (const run of runs) for (const character of squash(run.text)) expect(faceOf.get(character), `${where}: ${character} is drawn in its chain face`).toContain(run.family);
            const mapped = squash(mappedText(name, sample.codes));
            expect(squash(runs.map((run) => run.text).join("")), `${where}: every code is drawn, regular and bold`).toBe(mapped + mapped);
          } else {
            if (entry.sizeAdjust) {
              const plain = drawnRuns((toSvg as any)(nameDeck(entry.route, sample), 1, { fonts: { textMeasurement: registry.textMeasurement } }));
              // The sizes, not the runs: since OPF 0.34 short text grows to fill the slide, so the unadjusted route face can wrap a line
              // the adjusted one keeps whole (one run more at the same size).
              const sizes = (values: number[]) => [...new Set(values)];
              expect(sizes(runs.map((run) => run.size)), `${where}: drawn at the route's sizes times ${entry.sizeAdjust}`).toEqual(sizes(plain.map((run) => (adjustedFontSize as any)(run.size, entry.sizeAdjust))));
            }
            const weights = new Set<number>();
            for (const run of runs) {
              expect(run.family, `${where}: "${[...run.text].slice(0, 12).join("")}" is drawn in ${script.route}`).toBe(script.route);
              expect(weightsOf(script.route)).toContain(run.weight);
              expect(Number.isFinite(run.length) && run.length > 0, `${where}: pinned to an advance`).toBe(true);
              weights.add(run.weight);
            }
            // Since OPF 0.32.0 a long sample with no spaces (Japanese) can wrap across lines: the runs, in order, carry it.
            expect(squash(runs.map((run) => run.text).join("")).includes(squash(sample.text)), `${where}: the runs carry the whole sample`).toBe(true);
            for (const bold of [false, true]) expect(weights.has(expectedWeight(script.route, bold)), `${where}: the ${bold ? "bold" : "regular"} weight is drawn`).toBe(true);
          }
          row.samples.push(sample.id);
        }
        for (const family of faces) for (const file of filesOf(family)) if (!row.files.includes(file.served)) row.files.push(file.served);
        row.scripts.push({ script: script.script, route: script.route, via: script.via, samples: script.samples.map((sample: any) => sample.id) });
      }
      row.lazyBytes = row.files.reduce((total: number, file: string) => total + (fs.existsSync(path.join(installedRoot, file)) ? fs.statSync(path.join(installedRoot, file)).size : 0), 0);
      report.push(row);
    }
    expect(missing, "nothing outside the manifest is requested").toEqual([]);
    if (process.env.SCRIPT_NAME_HOST_REPORT) {
      fs.mkdirSync(path.dirname(process.env.SCRIPT_NAME_HOST_REPORT), { recursive: true });
      fs.writeFileSync(process.env.SCRIPT_NAME_HOST_REPORT, `${JSON.stringify({ renderer: renderer.version, manifestVersion: renderer.version, families: report.length, filesFetchedInTotal: new Set(served).size, findings: [], report }, null, 1)}\n`);
    }
    expect(report).toHaveLength(23);
  }, 180_000);
});
