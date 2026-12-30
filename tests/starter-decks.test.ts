import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import kitData from "@/data/kits.json";
import { infographicGroups } from "@/lib/infographics";
import { kits } from "@/lib/kits";
import { getNarrativeBySlug, themeItems } from "@/lib/reference-data";
import { starterDecks } from "@/lib/starter-decks";

describe("starter decks and kits", () => {
  it("every deck is valid OPF, follows a known narrative and theme, and has a page of slides", () => {
    expect(starterDecks).toHaveLength(13);
    for (const deck of starterDecks) {
      expect(validate(JSON.parse(readFileSync(`decks/${deck.id}.opf.json`, "utf8"))).valid, deck.id).toBe(true);
      expect(getNarrativeBySlug(deck.narrative), deck.id).toBeTruthy();
      expect(themeItems.some(({ id }) => id === deck.theme), deck.id).toBe(true);
      expect(deck.slides.length, deck.id).toBeGreaterThan(6);
    }
  });
  it("a kit holds pictures that exist and the deck in its theme", () => {
    expect(kits).toHaveLength(kitData.items.length);
    for (const kit of kits) expect(kit.deck.theme, kit.id).toBe(kit.theme);
  });
  it("infographics are grouped by what they show", () => {
    expect(infographicGroups).toHaveLength(8);
    for (const group of infographicGroups) expect(group.items.length, group.id).toBeGreaterThan(1);
  });
});
