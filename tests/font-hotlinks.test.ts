// FF-31: bundle pinned font files, never hotlink a font CDN.
import path from "node:path";
import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import { checkRepo, FONT_CDN_HOSTS, scanFile } from "../scripts/check-font-hotlinks.mjs";
import previewFonts from "@/data/preview-fonts.json";
import { allFontSchemes, buildCatalogEnvelope, getCatalogDimensionByEndpoint } from "@/lib/reference-data";

const root = path.resolve(import.meta.dirname, "..");

describe("font hotlink guard", () => {
  it("skips tracked paths that are directories or symlinks (Linux checkouts of .claude/skills links)", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "hotlink-guard-"));
    try {
      const target = path.join(dir, "target");
      mkdirSync(target);
      writeFileSync(path.join(target, "a.css"), `@import url(https://${["fonts", "googleapis", "com"].join(".")}/css2?family=Inter);`);
      expect(scanFile(target)).toEqual([]);
      let linked = false;
      try {
        symlinkSync(target, path.join(dir, "link"), "junction");
        linked = true;
      } catch {}
      if (linked) expect(scanFile(path.join(dir, "link"))).toEqual([]);
      expect(checkRepo({ root: dir, allowlistFile: path.join(dir, "none.json"), files: ["target", ...(linked ? ["link"] : []), "target/a.css"] }).map((p) => p.file).filter((file, i, all) => all.indexOf(file) === i)).toEqual(["target/a.css"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("finds no font CDN references in tracked files", () => {
    const problems = checkRepo({ root, allowlistFile: path.join(root, "scripts", "font-hotlink-allowlist.json") });
    expect(problems).toEqual([]);
  });

  it("keeps font CDN hosts out of the font-schemes API payload", () => {
    const dimension = getCatalogDimensionByEndpoint("font-schemes.json");
    expect(dimension).toBeDefined();
    const payload = JSON.stringify(buildCatalogEnvelope(dimension!));
    // Compatibility: webFontUrl stays on every record but is always null (the CDN URL is no longer mirrored).
    const records = (JSON.parse(payload) as { items: { webFontUrl?: unknown; webFontPackages?: unknown }[] }).items;
    expect(records.length).toBeGreaterThan(50);
    for (const record of records) {
      expect(record.webFontUrl).toBeNull();
      expect(Array.isArray(record.webFontPackages)).toBe(true);
    }
    for (const host of FONT_CDN_HOSTS) expect(payload).not.toContain(host);
  });

  it("gives every scheme's web font families a pinned bundled source instead of a CDN URL", () => {
    // A @fontsource family pins `package@version`; an unmodified upstream family pins `google/fonts/<dir>@<commit>`.
    const pin = (entry: { package?: string; version: string; repository?: string; directory?: string; commit?: string }) =>
      entry.package ? `${entry.package}@${entry.version}` : `${entry.repository}/${entry.directory}@${entry.commit}`;
    const pins = new Map(previewFonts.families.map((entry) => [entry.family, pin(entry)]));
    for (const scheme of allFontSchemes) {
      expect(scheme.webFontUrl).toBeNull();
      const expected = [...new Set(scheme.webFontFamilies.map((family) => pins.get(family)).filter(Boolean))];
      // Schemes that never loaded a web font (system or legacy fonts) keep an empty list.
      expect(scheme.webFontPackages.length === 0 || scheme.webFontPackages.join() === expected.join(), scheme.name).toBe(true);
      for (const value of scheme.webFontPackages) expect(value).toMatch(/^(?:@fontsource(-variable)?\/[a-z0-9-]+@\d+\.\d+\.\d+|google\/fonts\/ofl\/[a-z0-9]+@[0-9a-f]{40})$/);
    }
    expect(allFontSchemes.filter((scheme) => scheme.webFontPackages.length > 0)).toHaveLength(32);
  });
});
