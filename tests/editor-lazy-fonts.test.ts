import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { prepareLazyFonts, verifyManifest } from "../scripts/prepare-editor-lazy-fonts.mjs";

const sha = (bytes: Buffer | string) => crypto.createHash("sha256").update(bytes).digest("hex");
const temporary: string[] = [];
afterEach(() => { for (const directory of temporary.splice(0)) fs.rmSync(directory, { recursive: true, force: true }); });

function fixture(overrides: { face?: Buffer; version?: string; license?: Buffer; notice?: Buffer } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "lazy-fonts-"));
  temporary.push(root);
  const face = Buffer.from("pretend font bytes");
  const license = Buffer.from("SIL Open Font License, Version 1.1\n");
  const notice = Buffer.from("Intos is a metric-compatible derivative.\n");
  const rendererRoot = path.join(root, "node_modules/@openpresentation/opf-render");
  fs.mkdirSync(path.join(rendererRoot, "fonts/intos"), { recursive: true });
  fs.writeFileSync(path.join(rendererRoot, "package.json"), JSON.stringify({ name: "@openpresentation/opf-render", version: overrides.version ?? "0.11.1" }));
  fs.writeFileSync(path.join(rendererRoot, "fonts/intos/Intos-Regular.ttf"), overrides.face ?? face);
  fs.writeFileSync(path.join(rendererRoot, "fonts/intos/OFL.txt"), overrides.license ?? license);
  fs.writeFileSync(path.join(rendererRoot, "fonts/intos/NOTICE.md"), overrides.notice ?? notice);
  fs.writeFileSync(path.join(rendererRoot, "fonts/intos/PROVENANCE.json"), JSON.stringify({
    upstream: { source: "https://example.test/intos", version: "1.0.0" },
    license: "OFL-1.1", licenseFile: "OFL.txt", licenseSha256: sha(license),
    faces: [{ file: "Intos-Regular.ttf", sha256: sha(face) }],
    copyright: "Synthetic unit-test provenance, not an upstream attribution.",
  }));
  const manifest = {
    contract: "opf-gallery-editor-lazy-fonts/v1", baseUrl: "./",
    renderer: { name: "@openpresentation/opf-render", version: "0.11.1" },
    packages: [{
      name: "intos", directory: "fonts/intos", version: "1.0.0", source: "https://example.test/intos", license: "OFL-1.1",
      licenseFile: "OFL.txt", licenseSha256: sha(license), noticeFile: "NOTICE.md", noticeSha256: sha(notice),
      faces: [{ file: "Intos-Regular.ttf", family: "Intos", weight: 400, italic: false, sha256: sha(face) }],
    }],
  };
  const manifestFile = path.join(root, "lazy-fonts.json");
  fs.writeFileSync(manifestFile, JSON.stringify(manifest));
  return { root, manifest, manifestFile, outDir: path.join(root, "out/fonts"), rendererRoot };
}

describe("editor lazy fonts", () => {
  it("does nothing without a manifest", () => {
    const { root } = fixture();
    expect(prepareLazyFonts({ manifestFile: path.join(root, "absent.json"), outDir: path.join(root, "out/fonts") }).skipped).toBe(true);
  });

  it("copies hash-verified faces to the page-relative fonts/<name>/ path with license notices, and verifies them again", () => {
    const { manifestFile, outDir, rendererRoot } = fixture();
    expect(prepareLazyFonts({ manifestFile, outDir, rendererRoot })).toMatchObject({ copied: 1, verified: 0, packages: 1 });
    expect(fs.readFileSync(path.join(outDir, "intos/Intos-Regular.ttf"), "utf8")).toBe("pretend font bytes");
    expect(fs.existsSync(path.join(outDir, "intos/OFL.txt"))).toBe(true);
    expect(fs.readFileSync(path.join(outDir, "intos/PROVENANCE.json"))).toEqual(
      fs.readFileSync(path.join(rendererRoot, "fonts/intos/PROVENANCE.json")),
    );
    const notices = fs.readFileSync(path.join(outDir, "LICENSES.txt"), "utf8");
    expect(notices).toContain("intos@1.0.0 (OFL-1.1)");
    expect(notices).toContain("SIL Open Font License, Version 1.1");
    expect(notices).toContain("metric-compatible derivative");
    // Idempotent, and --check accepts what was copied.
    expect(prepareLazyFonts({ manifestFile, outDir, rendererRoot })).toMatchObject({ copied: 0, verified: 1 });
    expect(prepareLazyFonts({ manifestFile, outDir, check: true })).toMatchObject({ verified: 1 });
  });

  it("fails on a changed face, a wrong renderer version, or a changed license or notice", () => {
    const changed = fixture({ face: Buffer.from("tampered") });
    expect(() => prepareLazyFonts(changed)).toThrow(/differs from the manifest hash/);
    // Nothing tampered was published to the output directory.
    expect(fs.existsSync(path.join(changed.outDir, "intos/Intos-Regular.ttf"))).toBe(false);
    expect(() => prepareLazyFonts(fixture({ version: "0.11.0" }))).toThrow(/Expected @openpresentation\/opf-render@0.11.1, found @openpresentation\/opf-render@0.11.0/);
    expect(() => prepareLazyFonts({ ...fixture({ version: "0.11.0" }), check: true })).toThrow(/Expected @openpresentation\/opf-render@0.11.1, found @openpresentation\/opf-render@0.11.0/);
    expect(() => prepareLazyFonts(fixture({ license: Buffer.from("proprietary") }))).toThrow(/license file OFL.txt differs/);
    expect(() => prepareLazyFonts(fixture({ notice: Buffer.from("edited") }))).toThrow(/notice file NOTICE.md differs/);
  });

  it("--check reports a missing or edited copy", () => {
    const setup = fixture();
    expect(() => prepareLazyFonts({ ...setup, check: true })).toThrow(/missing|differs/);
    prepareLazyFonts(setup);
    fs.writeFileSync(path.join(setup.outDir, "intos/Intos-Regular.ttf"), "edited");
    expect(() => prepareLazyFonts({ ...setup, check: true })).toThrow(/differs from the manifest/);
  });

  it("--check rejects missing or edited provenance with every face, license and notice intact", () => {
    const setup = fixture();
    prepareLazyFonts(setup);
    const provenance = path.join(setup.outDir, "intos/PROVENANCE.json");
    fs.rmSync(provenance, { force: true });
    expect(() => prepareLazyFonts({ ...setup, check: true })).toThrow(/PROVENANCE\.json/);
    prepareLazyFonts(setup);
    const original = fs.readFileSync(provenance, "utf8");
    fs.writeFileSync(provenance, original.replace("Synthetic unit-test", "Changed attribution"));
    expect(() => prepareLazyFonts({ ...setup, check: true })).toThrow(/PROVENANCE\.json/);
  });

  it("reconstructs all pinned renderer provenance and payloads from empty output without prior build assets", () => {
    const require = createRequire(import.meta.url);
    const rendererRoot = path.dirname(require.resolve("@openpresentation/opf-render/package.json"));
    const manifestFile = fileURLToPath(new URL("../public/opf-editor/lazy-fonts.json", import.meta.url));
    const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "published-lazy-fonts-"));
    temporary.push(root);
    const outDir = path.join(root, "fonts");
    expect(fs.existsSync(outDir)).toBe(false);
    const prepare = { manifestFile, outDir, rendererRoot };
    const result = prepareLazyFonts(prepare);
    const expectedFiles = new Map<string, string>();
    for (const pkg of manifest.packages) {
      for (const file of ["PROVENANCE.json", pkg.licenseFile, ...(pkg.noticeFile ? [pkg.noticeFile] : []), ...pkg.faces.map((face: { file: string }) => face.file)]) {
        const source = fs.readFileSync(path.join(rendererRoot, pkg.directory, file));
        const relative = path.join(pkg.directory.slice("fonts/".length), file);
        expect(fs.readFileSync(path.join(outDir, relative)).equals(source), `${pkg.directory}/${file}`).toBe(true);
        expectedFiles.set(relative, sha(source));
      }
    }
    const faces = manifest.packages.reduce((count: number, pkg: { faces: unknown[] }) => count + pkg.faces.length, 0);
    expect(result).toMatchObject({ copied: faces, verified: 0, packages: manifest.packages.length });
    expectedFiles.set("LICENSES.txt", sha(fs.readFileSync(path.join(outDir, "LICENSES.txt"))));
    expect(prepareLazyFonts(prepare)).toMatchObject({ copied: 0, verified: faces });
    // Match the existing published-editor verifier: source resolution must work from the committed manifest too.
    expect(prepareLazyFonts({ manifestFile, outDir, check: true })).toMatchObject({ verified: faces });
    for (const [relative, digest] of expectedFiles) expect(sha(fs.readFileSync(path.join(outDir, relative)))).toBe(digest);
    const provenance = path.join(outDir, manifest.packages[0].directory.slice("fonts/".length), "PROVENANCE.json");
    const original = fs.readFileSync(provenance);
    fs.rmSync(provenance);
    expect(() => prepareLazyFonts({ manifestFile, outDir, check: true })).toThrow(/PROVENANCE\.json/);
    prepareLazyFonts(prepare);
    const edited = JSON.parse(original.toString("utf8"));
    edited.copyright = "Changed only by the unit-test negative control.";
    fs.writeFileSync(provenance, JSON.stringify(edited));
    expect(() => prepareLazyFonts({ manifestFile, outDir, check: true })).toThrow(/PROVENANCE\.json/);
    prepareLazyFonts(prepare);
    expect(fs.readFileSync(provenance)).toEqual(original);
  });

  it("accepts only the exact, open-license, relative-path contract", () => {
    const { manifest } = fixture();
    expect(() => verifyManifest(manifest)).not.toThrow();
    const change = (edit: (pkg: any) => void) => { const copy = structuredClone(manifest); edit(copy.packages[0]); return copy; };
    expect(() => verifyManifest(change((pkg) => { pkg.license = "GPL-3.0"; }))).toThrow(/not allowed/);
    expect(() => verifyManifest(change((pkg) => { pkg.faces[0].file = "../../evil.ttf"; }))).toThrow(/relative \.ttf/);
    expect(() => verifyManifest(change((pkg) => { pkg.faces[0].file = "https://fonts.example/x.ttf"; }))).toThrow(/relative \.ttf/);
    expect(() => verifyManifest(change((pkg) => { pkg.directory = "../intos"; }))).toThrow(/fonts\/<name>/);
    expect(() => verifyManifest({ ...manifest, baseUrl: "https://cdn.example.test/" })).toThrow(/baseUrl/);
    expect(() => verifyManifest({ ...manifest, renderer: { name: "@openpresentation/opf-render", version: "^0.11.1" } })).toThrow(/exact version/);
  });
});
