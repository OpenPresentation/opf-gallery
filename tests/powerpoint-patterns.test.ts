import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import { gallery } from "@openpresentation/gallery";
import { toPptx } from "@openpresentation/opf-pptx";
import { colorContrast } from "@openpresentation/opf/composition";
import { patternDeck } from "@/components/powerpoint-patterns";
import { GROUNDS } from "@/lib/artwork-colors.mjs";
import { patternInks, patternSnippet, powerPointPatterns } from "@/lib/powerpoint-patterns";
import { artworkSchemes } from "@/src/page-parts/graphics";

const { strFromU8, unzipSync } = createRequire(createRequire(import.meta.url).resolve("@openpresentation/opf-pptx"))("fflate") as {
  strFromU8(bytes: Uint8Array): string; unzipSync(bytes: Uint8Array): Record<string, Uint8Array>;
};
const inks = patternInks(artworkSchemes);

describe("PowerPoint's own patterns", () => {
  it("lists the 48 that PowerPoint and Keynote draw alike, each with its own name", () => {
    expect(powerPointPatterns).toHaveLength(48);
    expect(new Set(powerPointPatterns.map(({ name }) => name)).size).toBe(48);
    for (const { name, preset, rows } of powerPointPatterns) {
      expect(name, preset).toMatch(/^(\d+% dots|[A-Z][a-z]+( [a-z]+)*)$/);
      expect(rows, preset).toHaveLength(8);
    }
  });

  it("keeps the pattern visible and the text on it readable, in every scheme and on every background color", () => {
    for (const scheme of artworkSchemes) for (const { id } of GROUNDS) {
      const text = id.startsWith("dark") ? scheme.light1! : scheme.dark1!;
      expect(colorContrast(inks[scheme.id]![id]!.hex, text), `${scheme.id} ${id}`).toBeGreaterThan(4.5);
      expect(colorContrast(inks[scheme.id]![id]!.hex, scheme[id]!), `${scheme.id} ${id}`).toBeGreaterThan(1.15);
    }
  });

  it("writes each as a real pattern fill in the deck's colors", async () => {
    await Promise.all(powerPointPatterns.map(async ({ preset }) => {
      const deck = JSON.parse(patternDeck(patternSnippet, preset, artworkSchemes[0]!.id, "light1", inks[artworkSchemes[0]!.id]!.light1!)), problems: unknown[] = [];
      expect(validate(deck).valid, preset).toBe(true);
      const parts = unzipSync(await toPptx(deck, { catalogs: [gallery], onDiagnostic: (item: unknown) => problems.push(item) }));
      const fill = /<a:pattFill prst="(\w+)">(.*?)<\/a:pattFill>/.exec(strFromU8(parts["ppt/slides/slide1.xml"]!))!;
      expect(problems, preset).toEqual([]);
      expect(fill[1]).toBe(preset);
      expect(fill[2]).toContain('<a:schemeClr val="accent1"');
      expect(fill[2]).not.toContain("srgbClr");
    }));
  }, 60_000);
});
