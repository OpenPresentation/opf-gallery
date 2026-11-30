import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { prepareScriptFonts, verifyManifest } from "../scripts/prepare-editor-script-fonts.mjs";

const sha = (bytes: Buffer | string) => crypto.createHash("sha256").update(bytes).digest("hex");
const temporary: string[] = [];
afterEach(() => { for (const directory of temporary.splice(0)) fs.rmSync(directory, { recursive: true, force: true }); });

function fixture(overrides: { face?: Buffer; version?: string; license?: Buffer } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "script-fonts-"));
  temporary.push(root);
  const face = Buffer.from("pretend font bytes");
  const license = Buffer.from("SIL Open Font License, Version 1.1\n");
  const packageDirectory = path.join(root, "node_modules/@expo-google-fonts/noto-sans-jp");
  fs.mkdirSync(path.join(packageDirectory, "400Regular"), { recursive: true });
  fs.writeFileSync(path.join(packageDirectory, "package.json"), JSON.stringify({ name: "@expo-google-fonts/noto-sans-jp", version: overrides.version ?? "0.4.3" }));
  fs.writeFileSync(path.join(packageDirectory, "400Regular/NotoSansJP_400Regular.ttf"), overrides.face ?? face);
  fs.writeFileSync(path.join(packageDirectory, "LICENSE_FONT"), overrides.license ?? license);
  const manifest = {
    contract: "opf-gallery-editor-script-fonts/v1", baseUrl: "script-fonts/",
    packages: [{
      name: "@expo-google-fonts/noto-sans-jp", version: "0.4.3", directory: "noto-sans-jp", scripts: ["Jpan"], license: "OFL-1.1",
      licenseFile: "LICENSE_FONT", licenseSha256: sha(license), source: "https://www.npmjs.com/package/@expo-google-fonts/noto-sans-jp/v/0.4.3",
      faces: [{ file: "400Regular/NotoSansJP_400Regular.ttf", family: "Noto Sans JP", weight: 400, italic: false, sha256: sha(face) }],
    }],
  };
  const manifestFile = path.join(root, "script-fonts.json");
  fs.writeFileSync(manifestFile, JSON.stringify(manifest));
  return { root, manifest, manifestFile, outDir: path.join(root, "out"), resolvePackage: () => packageDirectory };
}

describe("editor script fonts", () => {
  it("does nothing without a manifest", () => {
    const { root } = fixture();
    expect(prepareScriptFonts({ manifestFile: path.join(root, "absent.json"), outDir: path.join(root, "out") }).skipped).toBe(true);
  });

  it("copies hash-verified faces and license notices, and verifies them again", () => {
    const { manifestFile, outDir, resolvePackage } = fixture();
    expect(prepareScriptFonts({ manifestFile, outDir, resolvePackage })).toMatchObject({ copied: 1, verified: 0 });
    expect(fs.readFileSync(path.join(outDir, "noto-sans-jp/400Regular/NotoSansJP_400Regular.ttf"), "utf8")).toBe("pretend font bytes");
    const notices = fs.readFileSync(path.join(outDir, "LICENSES.txt"), "utf8");
    expect(notices).toContain("@expo-google-fonts/noto-sans-jp@0.4.3 (OFL-1.1)");
    expect(notices).toContain("SIL Open Font License, Version 1.1");
    // Idempotent, and --check accepts what was copied.
    expect(prepareScriptFonts({ manifestFile, outDir, resolvePackage })).toMatchObject({ copied: 0, verified: 1 });
    expect(prepareScriptFonts({ manifestFile, outDir, check: true })).toMatchObject({ verified: 1 });
  });

  it("fails on a changed face, a wrong package version or a changed license", () => {
    const changed = fixture({ face: Buffer.from("tampered") });
    expect(() => prepareScriptFonts(changed)).toThrow(/differs from the manifest hash/);
    // Nothing tampered was published to the output directory.
    expect(fs.existsSync(path.join(changed.outDir, "noto-sans-jp/400Regular/NotoSansJP_400Regular.ttf"))).toBe(false);
    expect(() => prepareScriptFonts(fixture({ version: "0.4.4" }))).toThrow(/Expected @expo-google-fonts\/noto-sans-jp@0.4.3, found 0.4.4/);
    expect(() => prepareScriptFonts(fixture({ license: Buffer.from("proprietary") }))).toThrow(/license|LICENSE_FONT differs/i);
  });

  it("--check reports a missing or edited copy", () => {
    const setup = fixture();
    expect(() => prepareScriptFonts({ ...setup, check: true })).toThrow(/missing|differs/);
    prepareScriptFonts(setup);
    fs.writeFileSync(path.join(setup.outDir, "noto-sans-jp/400Regular/NotoSansJP_400Regular.ttf"), "edited");
    expect(() => prepareScriptFonts({ ...setup, check: true })).toThrow(/differs from the manifest/);
  });

  it("accepts only the exact, open-license, relative-path contract", () => {
    const { manifest } = fixture();
    expect(() => verifyManifest(manifest)).not.toThrow();
    const change = (edit: (pkg: any) => void) => { const copy = structuredClone(manifest); edit(copy.packages[0]); return copy; };
    expect(() => verifyManifest(change((pkg) => { pkg.license = "GPL-3.0"; }))).toThrow(/not allowed/);
    expect(() => verifyManifest(change((pkg) => { pkg.version = "^0.4.3"; }))).toThrow(/exact version/);
    expect(() => verifyManifest(change((pkg) => { pkg.faces[0].file = "../../evil.ttf"; }))).toThrow(/relative \.ttf/);
    expect(() => verifyManifest(change((pkg) => { pkg.faces[0].file = "https://fonts.example/x.ttf"; }))).toThrow(/relative \.ttf/);
    expect(() => verifyManifest(change((pkg) => { pkg.name = "@evil/noto-sans-jp"; }))).toThrow(/pinned noto package/);
    expect(() => verifyManifest({ ...manifest, baseUrl: "https://cdn.example.test/" })).toThrow(/baseUrl/);
  });
});
