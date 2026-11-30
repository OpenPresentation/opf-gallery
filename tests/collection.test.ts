import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import { collectionDecks, organizationCatalog, publishCollectionDeck } from "@/lib/collection";
import { decodeOpfHashValue, MAX_HASH_IMPORT_BYTES, readOpfHashValue } from "@/lib/editor-hash-import";
import { SITE_URL } from "@/lib/gallery-site.mjs";
import Collection from "@/src/pages/collection/index.astro";
import { GET as getCatalog } from "@/src/pages/collection/catalog.json";
import { getStaticPaths, GET as getDeck } from "@/src/pages/collection/decks/[id].json";
import { renderAstro } from "./helpers/astro";

describe("the published collection", () => {
  it("serves the build’s catalog and exposes the deck files deliberately included in the collection", async () => {
    const catalog = await getCatalog().json();
    expect(catalog).toEqual(organizationCatalog);
    expect(catalog.source).toBe(SITE_URL + "/collection/catalog.json");
    const pages = getStaticPaths();
    expect(pages.map(page => page.params.id)).toEqual(collectionDecks.map(deck => deck.id));
    const html = await renderAstro(Collection);
    if (collectionDecks.length === 0) expect(html).toContain("No presentations have been published yet.");
    for (const { params: {id}, props } of pages) {
      const data = await getDeck({props}).json();
      expect(validate(data).valid).toBe(true);
      expect(html).toContain(`/collection/decks/${id}.json`);
    }
  });

  it("renders the same complete document in an editor handoff as in the download", async () => {
    const html = await renderAstro(Collection);
    const cards = Array.from(html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g));
    expect(cards).toHaveLength(collectionDecks.length);
    for (const card of cards) {
      expect(card[1]).toContain("data:image/svg+xml;base64,");
      const id = /href="\/collection\/decks\/([a-z0-9-]+)\.json"/.exec(card[1])?.[1];
      const data = collectionDecks.find(deck => deck.id === id)!.document;
      const handoff = /href="\/editor(#[^"]+)"/.exec(card[1])?.[1];
      if (!handoff) {
        expect(Buffer.byteLength(JSON.stringify(data))).toBeGreaterThan(MAX_HASH_IMPORT_BYTES);
        continue;
      }
      const decoded = await decodeOpfHashValue(readOpfHashValue(handoff)!);
      expect(JSON.parse(decoded!)).toEqual(data);
    }
  });

  it("rejects unresolved references and invalid deck filenames", () => {
    const data = { $schema: "https://openpresentation.org/schema/opf/v1", name: "Example", slides: [{title:"Cover"}] };
    expect(() => publishCollectionDeck("Unknown name.opf.json", data)).toThrow(/filename/);
    expect(() => publishCollectionDeck("sample.opf.json", { ...data, design: {colorScheme: "organization:missing-record"} })).toThrow();
  });
});
