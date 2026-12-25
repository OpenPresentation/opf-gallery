import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import { toPptx } from "@openpresentation/opf-pptx";
import { artwork } from "../scripts/stock-artwork.mjs";
import { ARTWORK_SLOTS, colorArtwork } from "@/lib/artwork-colors.mjs";
import { getGraphicSnippet, getPhotoSnippet, GRAPHIC_SOURCE } from "@/lib/stock";
import { stockGraphics, stockPhotos } from "@/lib/stock-items";
import { artworkSchemes } from "@/src/page-parts/graphics";

const stock = JSON.parse(fs.readFileSync("media/stock.json", "utf8")) as { key: string; bytes: number }[];
const published = new Map(stock.map((entry) => [entry.key, entry.bytes]));
const portable = (graphic: (typeof stockGraphics)[number], scheme = artworkSchemes[0]!) =>
  JSON.parse(getGraphicSnippet(graphic).replace(GRAPHIC_SOURCE, `data:image/svg+xml;base64,${btoa(colorArtwork(graphic.svg, scheme))}`));

describe("stock photos", () => {
  it("allows only photos that need no credit, each with its evidence and alt text", () => {
    expect(new Set(stockPhotos.map((photo) => photo.id)).size).toBe(stockPhotos.length);
    for (const photo of stockPhotos) {
      expect(["CC0-1.0", "public-domain"], photo.id).toContain(photo.license);
      for (const value of [photo.licenseBasis, photo.evidence, photo.checked, photo.author, photo.sourcePage, photo.description]) expect(value, photo.id).toBeTruthy();
    }
  });

  it("publishes every file it names, with an AVIF smaller than the JPEG", () => {
    for (const { files } of stockPhotos) {
      for (const file of Object.values(files)) expect(published.get(file.key), file.key).toBe(file.bytes);
      expect(files.avif.bytes).toBeLessThan(files.jpeg.bytes);
      expect(files.thumbnail.bytes).toBeLessThan(files.avif.bytes);
    }
  });

  it("copies a valid deck that names the published JPEG", () => {
    for (const photo of stockPhotos) {
      const snippet = getPhotoSnippet(photo);
      expect(validate(JSON.parse(snippet)).valid, photo.id).toBe(true);
      expect(snippet).toContain(`https://opf.gallery/media/${photo.files.jpeg.key}`);
    }
  });
});

describe("stock graphics", () => {
  it("matches the drawings in scripts/stock-artwork.mjs and publishes each file", () => {
    expect(stockGraphics.map(({ id, svg }) => ({ id, svg }))).toEqual(artwork.map(({ id, svg }) => ({ id, svg })));
    for (const { file } of stockGraphics) expect(published.get(file.key), file.key).toBe(file.bytes);
  });

  it("uses only color tokens, no script and no outside reference, and colors in every scheme", () => {
    for (const graphic of stockGraphics) {
      expect(graphic.svg, graphic.id).not.toMatch(/#[0-9a-f]{6}|<script|\son\w+=|href|<image|NaN|undefined/i);
      for (const [, slot] of graphic.svg.matchAll(/\{(\w+)\}/g)) expect(ARTWORK_SLOTS).toContain(slot);
      for (const scheme of artworkSchemes) expect(colorArtwork(graphic.svg, scheme)).not.toMatch(/[{}]/);
    }
    expect(() => colorArtwork("{accent1}", { accent1: '"/><script>' })).toThrow();
  });

  it("copies a valid deck", () => {
    for (const graphic of stockGraphics) {
      const result = validate(portable(graphic));
      expect(result.valid, `${graphic.id}: ${JSON.stringify(result.findings)}`).toBe(true);
    }
  });

  it("exports a design and a background to PowerPoint with the picture inside", async () => {
    for (const id of ["summit", "night-glow"]) {
      const problems: string[] = [];
      const file = await toPptx(portable(stockGraphics.find((graphic) => graphic.id === id)!), { onDiagnostic: (item: { code: string }) => problems.push(item.code) });
      expect(problems.filter((code) => code.includes("asset")), id).toEqual([]);
      expect(Buffer.from(file).includes("ppt/media/"), id).toBe(true);
    }
  });
});
