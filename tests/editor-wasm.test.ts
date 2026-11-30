import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { prepareEditorWasm, verifyManifest } from "../scripts/prepare-editor-wasm.mjs";

const sha = (bytes: Buffer | string) => crypto.createHash("sha256").update(bytes).digest("hex");
const temporary: string[] = [];
afterEach(() => { for (const directory of temporary.splice(0)) fs.rmSync(directory, { recursive: true, force: true }); });

// A renderer that depends on harfbuzzjs, with the two modules, as pnpm lays them out (the package is a sibling of the renderer, not nested).
function fixture(overrides: { subset?: Buffer; renderer?: string; harfbuzzjs?: string; license?: string } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "editor-wasm-"));
  temporary.push(root);
  const subset = Buffer.from("pretend subset module");
  const shape = Buffer.from("pretend shaping module");
  const rendererRoot = path.join(root, "node_modules/@openpresentation/opf-render");
  const harfbuzz = path.join(root, "node_modules/harfbuzzjs");
  fs.mkdirSync(rendererRoot, { recursive: true });
  fs.mkdirSync(path.join(harfbuzz, "dist"), { recursive: true });
  fs.writeFileSync(path.join(rendererRoot, "package.json"), JSON.stringify({ name: "@openpresentation/opf-render", version: overrides.renderer ?? "0.18.0", dependencies: { harfbuzzjs: overrides.harfbuzzjs ?? "1.6.2" } }));
  fs.writeFileSync(path.join(harfbuzz, "package.json"), JSON.stringify({ name: "harfbuzzjs", version: "1.6.2", license: overrides.license ?? "MIT", exports: { ".": "./dist/index.mjs", "./dist/*.wasm": "./dist/*.wasm" } }));
  fs.writeFileSync(path.join(harfbuzz, "dist/harfbuzz-subset.wasm"), overrides.subset ?? subset);
  fs.writeFileSync(path.join(harfbuzz, "dist/harfbuzz.wasm"), shape);
  const manifest = {
    contract: "opf-gallery-editor-wasm/v1",
    renderer: { name: "@openpresentation/opf-render", version: "0.18.0" },
    package: { name: "harfbuzzjs", version: "1.6.2", license: "MIT", source: "https://github.com/harfbuzz/harfbuzzjs" },
    files: [{ file: "harfbuzz-subset.wasm", sha256: sha(subset) }, { file: "harfbuzz.wasm", sha256: sha(shape) }],
  };
  const manifestFile = path.join(root, "wasm.json");
  fs.writeFileSync(manifestFile, JSON.stringify(manifest));
  return { root, manifest, manifestFile, outDir: path.join(root, "out"), rendererRoot };
}

describe("editor HarfBuzz WASM", () => {
  it("does nothing without a manifest", () => {
    const { root } = fixture();
    expect(prepareEditorWasm({ manifestFile: path.join(root, "absent.json"), outDir: path.join(root, "out") }).skipped).toBe(true);
  });

  it("copies the hash-verified modules next to the page, and verifies them again", () => {
    const { manifestFile, outDir, rendererRoot } = fixture();
    expect(prepareEditorWasm({ manifestFile, outDir, rendererRoot })).toMatchObject({ copied: 2, verified: 0, files: 2 });
    expect(fs.readFileSync(path.join(outDir, "harfbuzz-subset.wasm"), "utf8")).toBe("pretend subset module");
    expect(fs.readFileSync(path.join(outDir, "harfbuzz.wasm"), "utf8")).toBe("pretend shaping module");
    expect(prepareEditorWasm({ manifestFile, outDir, rendererRoot })).toMatchObject({ copied: 0, verified: 2 });
    expect(prepareEditorWasm({ manifestFile, outDir, check: true })).toMatchObject({ verified: 2 });
  });

  it("fails on a changed module, a wrong renderer, a harfbuzzjs the manifest does not pin or a changed license", () => {
    const changed = fixture({ subset: Buffer.from("tampered") });
    expect(() => prepareEditorWasm(changed)).toThrow(/differs from the wasm.json hash/);
    expect(fs.existsSync(path.join(changed.outDir, "harfbuzz-subset.wasm"))).toBe(false);
    expect(() => prepareEditorWasm(fixture({ renderer: "0.18.1" }))).toThrow(/Expected @openpresentation\/opf-render@0.18.0, found @openpresentation\/opf-render@0.18.1/);
    expect(() => prepareEditorWasm(fixture({ harfbuzzjs: "1.7.0" }))).toThrow(/depends on harfbuzzjs@1.7.0, but wasm.json pins 1.6.2/);
    expect(() => prepareEditorWasm(fixture({ license: "GPL-3.0" }))).toThrow(/differs from wasm.json/);
  });

  it("--check reports a missing or edited copy", () => {
    const setup = fixture();
    expect(() => prepareEditorWasm({ ...setup, check: true })).toThrow(/missing or differs/);
    prepareEditorWasm(setup);
    fs.writeFileSync(path.join(setup.outDir, "harfbuzz.wasm"), "edited");
    expect(() => prepareEditorWasm({ ...setup, check: true })).toThrow(/harfbuzz.wasm is missing or differs/);
  });

  it("accepts only the exact, open-license contract for the two known files", () => {
    const { manifest } = fixture();
    expect(() => verifyManifest(manifest)).not.toThrow();
    expect(() => verifyManifest({ ...manifest, package: { ...manifest.package, license: "GPL-3.0" } })).toThrow(/not allowed/);
    expect(() => verifyManifest({ ...manifest, package: { ...manifest.package, version: "^1.6.2" } })).toThrow(/exact version/);
    expect(() => verifyManifest({ ...manifest, renderer: { ...manifest.renderer, version: "latest" } })).toThrow(/exact version/);
    expect(() => verifyManifest({ ...manifest, files: [{ file: "../evil.wasm", sha256: sha("x") }, manifest.files[1]] })).toThrow(/files must be exactly/);
    expect(() => verifyManifest({ ...manifest, files: [{ ...manifest.files[0], sha256: "abc" }, manifest.files[1]] })).toThrow(/needs a SHA-256/);
  });

  it("the committed manifest names the renderer this checkout installs and its harfbuzzjs", () => {
    const root = path.resolve(import.meta.dirname, "..");
    const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/opf-editor/wasm.json"), "utf8"));
    expect(() => verifyManifest(manifest)).not.toThrow();
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    expect(manifest.renderer.version).toBe(pkg.devDependencies["@openpresentation/opf-render"]);
    const renderer = JSON.parse(fs.readFileSync(path.join(root, "node_modules/@openpresentation/opf-render/package.json"), "utf8"));
    expect(renderer.dependencies.harfbuzzjs).toBe(manifest.package.version);
  });
});
