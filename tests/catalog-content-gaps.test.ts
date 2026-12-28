import { describe, expect, it } from "vitest";
import fontSchemes from "@/data/font-schemes.json";
import languages from "@/data/languages.json";
import layouts from "@/data/layouts.json";
import socials from "@/data/socials.json";

// FA-16: catalog content gaps.
describe("font-scheme languages", () => {
  // OPF 0.15 (FA-20): a font scheme's languages list holds BCP-47 tags, the engine vocabulary core validates.
  const tags = new Set(languages.items.map((language) => language.bcp47));

  it("holds BCP-47 language tags, never catalog ids or names", () => {
    const all: { name: string; languages?: string[] }[] = [...fontSchemes.items, ...fontSchemes.legacyItems];
    expect(all.some((scheme) => scheme.languages?.length)).toBe(true);
    for (const scheme of all) {
      for (const entry of scheme.languages ?? []) expect(tags.has(entry), `${scheme.name}: ${entry}`).toBe(true);
    }
  });
});

describe("layouts", () => {
  it("are never bare, and each names its rendered preview", () => {
    for (const record of layouts.items as { id: string; summary?: string; description?: string; keywords?: string[]; preview?: { vectorSrc?: string } }[]) {
      expect(record.summary, record.id).toBeTruthy();
      expect(record.description, record.id).toBeTruthy();
      expect(record.keywords?.length, record.id).toBeGreaterThan(0);
      expect(record.preview?.vectorSrc, record.id).toBe(`https://www.pptx.gallery/layout-previews/${record.id}.svg`);
    }
  });
});

describe("social platforms", () => {
  it("carry no icon fields: the catalog has no icon files", () => {
    for (const platform of socials.items) {
      for (const field of ["icon", "iconLight", "iconDark"]) expect(platform, `${platform.id}.${field}`).not.toHaveProperty(field);
    }
  });
});
