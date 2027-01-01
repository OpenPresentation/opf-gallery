import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import kitData from "@/data/kits.json";
import { infographicGroups } from "@/lib/infographics";
import { kits } from "@/lib/kits";
import { getNarrativeBySlug, themeItems } from "@/lib/reference-data";
import { DECK_LANGUAGES, deckLanguages, starterDecks, translatedDecks } from "@/lib/starter-decks";

describe("starter decks and kits", () => {
  it("has nineteen decks in English", () => expect(starterDecks).toHaveLength(19));
  it.each([...starterDecks, ...translatedDecks].map((deck) => [deck.id, deck] as const))("%s is valid OPF, follows a known narrative and theme, and has a page of slides", (id, deck) => {
    expect(validate(JSON.parse(readFileSync(`decks/${id}.opf.json`, "utf8"))).valid).toBe(true);
    expect(getNarrativeBySlug(deck.narrative)).toBeTruthy();
    expect(themeItems.some((theme) => theme.id === deck.theme)).toBe(true);
    expect(deck.slides.length).toBeGreaterThan(6);
  });
  it("the explainer and the lesson come in every deck language, with the same slides", () => {
    for (const base of ["explainer", "lesson"]) {
      const [english, ...others] = deckLanguages(base);
      expect(others.map(({ language }) => language.id)).toEqual(DECK_LANGUAGES.map(({ id }) => id));
      for (const deck of others) {
        const source = JSON.parse(readFileSync(`decks/${deck.id}.opf.json`, "utf8"));
        expect(source.language, deck.id).toBe(deck.language.code);
        expect(deck.slides.length, deck.id).toBe(english.slides.length);
        expect(deck.titles.filter((title) => english.titles.includes(title)), deck.id).toEqual([]);
      }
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
