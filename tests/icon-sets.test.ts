import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogIndexes } from "@openpresentation/gallery";
import { validate } from "@openpresentation/opf";
import { getIconSet, iconSampleDocument, iconSets, loadIconSet, totalIconCount } from "@/lib/icon-sets";
import { iconParts } from "@/lib/icon-path";

// LH-159: the /icons pages read set metadata from the package index and the icons from the sets' own records.
describe("icon sets", () => {
  it("lists every set of the installed gallery with a permissive license and its icon count", async () => {
    const index = (catalogIndexes as unknown as { iconSets: { records: { id: string; icons: number }[] } }).iconSets;
    expect(iconSets.map((set) => set.id)).toEqual(index.records.map((record) => record.id));
    expect(iconSets.length).toBeGreaterThanOrEqual(2);
    for (const set of iconSets) {
      expect(["ISC", "MIT", "Apache-2.0", "CC0-1.0"], set.id).toContain(set.license);
      const record = await loadIconSet(set.id);
      expect(Object.keys(record!.icons).length, set.id).toBe(set.iconCount);
      expect(record!.licenseText.length, set.id).toBeGreaterThan(100);
    }
    expect(totalIconCount).toBe(iconSets.reduce((sum, set) => sum + set.iconCount, 0));
    expect(getIconSet("absent")).toBeUndefined();
  });

  it("builds a portable sample deck that embeds the three icons it draws and validates without the sets registered", async () => {
    const lucide = getIconSet("lucide")!;
    const document = await iconSampleDocument(lucide, ["rocket", "users", "shield-check"]);
    const embedded = (document.catalogs as { default: { iconSets: Record<string, { icons: Record<string, string> }> } }).default.iconSets;
    expect(Object.keys(embedded.lucide.icons).sort()).toEqual(["rocket", "shield-check", "users"]);
    const report = validate(document);
    expect(report.findings.filter((finding) => finding.severity !== "info")).toEqual([]);
  });

  it("draws every icon of every set as path data, stroked and filled parts apart", async () => {
    let separated = 0;
    for (const set of iconSets) {
      const record = await loadIconSet(set.id);
      for (const [name, icon] of Object.entries(record!.icons)) {
        const parts = iconParts(icon);
        expect(parts.length, `${set.id}:${name}`).toBeGreaterThan(0);
        for (const part of parts) expect(part.d, `${set.id}:${name}`).toMatch(/^[Mm]/);
        if (typeof icon !== "string") {
          separated++;
          expect(parts.every((part) => part.paint !== "set"), `${set.id}:${name}`).toBe(true);
        }
      }
    }
    // Tabler's outline set has icons with a filled part (a dot, a solid corner): a tile that drew them as one string drew nothing.
    expect(separated).toBeGreaterThan(0);
  });

  it("never commits the generated set files", () => {
    expect(readFileSync(".gitignore", "utf8")).toMatch(/^\/public\/icon-sets\/$/m);
  });
});
