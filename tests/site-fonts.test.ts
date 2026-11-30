// The site fonts are pinned, vendored files loaded with self-hosted @font-face rules (src/styles/fonts.css); nothing
// imports next/font/google. data/site-fonts.json records source, license and sha256 for every font file under src/fonts. This test fails when
// next/font/google is imported anywhere, a font file lacks a license record, a hash or license changed, or a license is
// not on the owner-approved list (OFL-1.1, Apache-2.0, MIT, UFL-1.0).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => fs.readFileSync(path.join(root, file));
const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const manifest = JSON.parse(read("data/site-fonts.json").toString("utf8")) as {
  allowedLicenses: string[];
  fonts: {
    family: string;
    cssVariable: string;
    package: string;
    license: string;
    reservedFontNames: string[];
    licenseSource: string;
    licenseFile: string;
    licenseSha256: string;
    faces: { style: string; file: string; source: string; sha256: string }[];
  }[];
};
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .split("\0")
  .filter((file) => file && fs.existsSync(path.join(root, file)) && fs.lstatSync(path.join(root, file)).isFile());
const FONT_FILE = /\.(woff2?|ttf|otf|eot)$/i;
const SOURCE_FILE = /\.(tsx?|jsx?|mjs|cjs|mts|cts|css|scss)$/i;
// An import, require() or dynamic import() of the module (prose that merely names it is fine).
const GOOGLE_LOADER = /["'`]next\/font\/google["'`]/;

const DETECTORS: [string, RegExp][] = [
  ["OFL-1.1", /SIL\s+OPEN\s+FONT\s+LICEN[CS]E,?\s+Version\s+1\.1/i],
  ["Apache-2.0", /Apache\s+License,?\s+Version\s+2\.0/i],
  ["UFL-1.0", /UBUNTU\s+FONT\s+LICEN[CS]E,?\s+Version\s+1\.0/i],
  ["MIT", /Permission\s+is\s+hereby\s+granted,\s+free\s+of\s+charge,\s+to\s+any\s+person\s+obtaining\s+a\s+copy\s+of\s+this\s+software[\s\S]{0,1500}THE\s+SOFTWARE\s+IS\s+PROVIDED\s+"AS\s+IS"/i],
  ["GPL-family", /GNU\s+(?:AFFERO\s+|LESSER\s+|LIBRARY\s+)?GENERAL\s+PUBLIC\s+LICENSE/i],
];
const detect = (text: string) => DETECTORS.filter(([, re]) => re.test(text)).map(([id]) => id);
// The copyright block precedes the license title; the OFL's own definition of "Reserved Font Name" is not a declaration.
function header(text: string) {
  const cut = text.search(/-{10,}\s*\r?\n\s*SIL\s+OPEN\s+FONT\s+LICEN[CS]E|\bPREAMBLE\b/i);
  return (cut === -1 ? text.slice(0, 4000) : text.slice(0, cut)).replace(/["“]?Reserved\s+Font\s+Name["”]?\s+refers\s+to[^]*?(?:\.\s|$)/gi, " ");
}

describe("site fonts", () => {
  it("keeps the owner-approved license allowlist", () => {
    expect(manifest.allowedLicenses).toEqual(["OFL-1.1", "Apache-2.0", "MIT", "UFL-1.0"]);
  });

  it("never imports the build-time Google font loader (next/font/google)", () => {
    const offenders = tracked
      .filter((file) => SOURCE_FILE.test(file) && file !== "tests/site-fonts.test.ts")
      .filter((file) => read(file).toString("utf8").match(GOOGLE_LOADER));
    expect(offenders).toEqual([]);
  });

  it("loads the fonts in src/styles/fonts.css with @font-face and exactly the recorded files", () => {
    const source = read("src/styles/fonts.css").toString("utf8");
    const referenced = [...source.matchAll(/url\(\.\.\/fonts\/([^)]+\.woff2)\)/g)].map((match) => `src/fonts/${match[1]}`).sort();
    const recorded = manifest.fonts.flatMap((font) => font.faces.map((face) => face.file)).sort();
    expect(referenced).toEqual(recorded);
    for (const font of manifest.fonts) expect(source, font.family).toContain(`${font.cssVariable}:`);
    expect(read("src/styles/globals.css").toString("utf8")).toContain('@import "./fonts.css";');
    expect(read("src/layouts/Base.astro").toString("utf8")).toContain('import "../styles/globals.css";');
  });

  it("records a license for every font file under src/fonts", () => {
    const files = tracked.filter((file) => FONT_FILE.test(file) && file.startsWith("src/fonts/"));
    const recorded = manifest.fonts.flatMap((font) => font.faces.map((face) => face.file));
    expect(files.sort()).toEqual(recorded.sort());
  });

  for (const font of manifest.fonts) {
    it(`${font.family}: ${font.license} license record, pins and hashes hold`, () => {
      expect(manifest.allowedLicenses).toContain(font.license);
      expect(font.package).toMatch(/^@[a-z0-9-]+\/[a-z0-9-]+@\d+\.\d+\.\d+$/);
      expect(font.licenseSource).toMatch(/^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[0-9a-f]{40}\//);
      const licenseBytes = read(font.licenseFile);
      expect(sha256(licenseBytes)).toBe(font.licenseSha256);
      const licenseText = licenseBytes.toString("utf8");
      expect(detect(licenseText)).toEqual([font.license]);
      // Fails closed: the notice must declare no Reserved Font Name unless the record lists it.
      expect(/Reserved\s+Font\s+Names?/i.test(header(licenseText))).toBe(font.reservedFontNames.length > 0);
      expect(font.faces.length).toBeGreaterThan(0);
      for (const face of font.faces) {
        expect(face.source).toMatch(/^https:\/\//);
        expect(sha256(read(face.file)), face.file).toBe(face.sha256);
      }
    });
  }
});
