import fs from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import { gallery } from "@openpresentation/gallery";
import { toPptx } from "@openpresentation/opf-pptx";
import { artwork } from "../scripts/stock-artwork.mjs";
import { artworkOn, ARTWORK_SLOTS, colorArtwork, GROUNDS, themeDrawing } from "@/lib/artwork-colors.mjs";
import { getGraphicSnippet, getPhotoSnippet } from "@/lib/stock";
import { graphicRedirects } from "@/lib/graphic-redirects";
import { backgroundItems } from "@/lib/reference-data";
import { buildSearchIndex } from "@/lib/search-index";
import sitemapEntries from "@/lib/sitemap";
import { fillGraphicSnippet, graphicKindLabels, graphicPath, photoLibrary, stockGraphics, stockPhotos, storedGraphic } from "@/lib/stock-items";
import { artworkSchemes } from "@/src/page-parts/graphics";

// The zip library that the installed opf-pptx depends on.
const { strFromU8, unzipSync } = createRequire(createRequire(import.meta.url).resolve("@openpresentation/opf-pptx"))("fflate") as {
  strFromU8(bytes: Uint8Array): string; unzipSync(bytes: Uint8Array): Record<string, Uint8Array>;
};
const stock = JSON.parse(fs.readFileSync("media/stock.json", "utf8")) as { key: string; bytes: number }[];
const published = new Map(stock.map((entry) => [entry.key, entry.bytes]));
const portable = (graphic: (typeof stockGraphics)[number], ground = "light1", scheme = artworkSchemes[0]!) =>
  JSON.parse(fillGraphicSnippet(getGraphicSnippet(graphic), { source: storedGraphic(graphic, ground.startsWith("dark")), drawing: themeDrawing(graphic), colorScheme: scheme.id, variant: ground }));
/** Both versions of every drawing. */
const versions = stockGraphics.flatMap(({ id, kind, name, width, height, svg, darkSvg }) => [{ id, kind, name, width, height, svg }, { id: `${id} (dark)`, kind, name, width, height, svg: darkSvg }]);

describe("stock photos", () => {
  it("allows only photos that need no credit, each with its evidence and alt text", () => {
    expect(new Set(stockPhotos.map((photo) => photo.id)).size).toBe(stockPhotos.length);
    for (const photo of stockPhotos) {
      expect(["CC0-1.0", "public-domain"], photo.id).toContain(photo.license);
      for (const value of [photo.licenseBasis, photo.evidence, photo.checked, photo.author, photo.sourcePage, photo.description]) expect(value, photo.id).toBeTruthy();
    }
  });

  it("puts every photo in one library", () => {
    const count = (library: string) => stockPhotos.filter((photo) => photoLibrary(photo) === library).length;
    expect([count("unsplash"), count("us-government"), count("open-collections")]).toEqual([28, 16, 35]);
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
  it("holds the designs and backgrounds in three marks, the devices, the people and the scenes", () => {
    const grounds = stockGraphics.filter((graphic) => graphic.kind === "background");
    expect(new Set(stockGraphics.map((graphic) => graphic.id)).size).toBe(stockGraphics.length);
    expect([stockGraphics.length - grounds.length, grounds.length]).toEqual([77, 52]);
    expect(["device", "person", "scene"].map((kind) => stockGraphics.filter((graphic) => graphic.kind === kind).length)).toEqual([6, 8, 3]);
    for (const { svg, id } of stockGraphics.filter(({ kind }) => kind === "device")) expect(svg.match(/id="screen"/g), id).toHaveLength(1);
    for (const mark of ["sheets", "lines", "dots"]) expect(stockGraphics.filter((graphic) => graphic.tags.includes(mark))).toHaveLength(34);
    for (const { kind, name, description, tags } of stockGraphics) {
      expect(graphicKindLabels[kind], name).toBeTruthy();
      expect(description, name).toMatch(/\.$/);
      expect(tags.length, name).toBeGreaterThan(1);
    }
  });

  it("names the picture and its page inside every file", () => {
    for (const graphic of stockGraphics) expect(graphic.svg).toContain(`<metadata>${graphic.name}, from OPF ${graphic.kind === "background" ? "Backgrounds" : "Graphics"}: https://opf.gallery${graphicPath(graphic)} `);
  });

  it("matches the drawings in scripts/stock-artwork.mjs and publishes each file", () => {
    expect(stockGraphics.map(({ id, svg, darkSvg }) => ({ id, svg, darkSvg }))).toEqual(artwork.map(({ id, svg, darkSvg }) => ({ id, svg, darkSvg })));
    for (const { file, darkFile } of stockGraphics) for (const { key, bytes } of [file, darkFile]) expect(published.get(key), key).toBe(bytes);
  });

  it("keeps its look when PowerPoint turns it into shapes: no round gradient, corner to corner, nothing past the edge", () => {
    for (const { id, svg, width, height } of versions) {
      expect(svg, id).not.toMatch(/radialGradient|gradientUnits|clip-path|mask|filter/);
      for (const [, direction] of svg.matchAll(/<linearGradient id="\w+" ([^>]+)>/g)) expect(["0 0 1 1", "1 0 0 1", "1 1 0 0"], id).toContain([...direction!.matchAll(/"(\d+)"/g)].map((match) => match[1]).join(" "));
      for (const [, d] of svg.matchAll(/ d="([^"]+)"/g)) {
        // Arcs hold radii and flags beside points; an arc that would leave the drawing is always cut into curves.
        for (const [, command, text] of d!.replaceAll("h.1", "").matchAll(/([B-Zb-z])([^A-Za-z]*)/g)) if (command !== "A")
          (text!.match(/-?[\d.]+/g) ?? []).map(Number).forEach((value, at) => { if (value < 0 || value > (command === "V" || (command !== "H" && at % 2) ? height : width)) throw new Error(`${id} reaches ${value}`); });
      }
    }
  });

  it("uses only color tokens, no script and no outside reference, and colors in every scheme", () => {
    for (const graphic of versions) {
      expect(graphic.svg, graphic.id).not.toMatch(/#[0-9a-f]{6}|<script|\son\w+=|href|<image|NaN|undefined/i);
      for (const [, slot] of graphic.svg.matchAll(/\{(\w+)\}/g)) expect(ARTWORK_SLOTS).toContain(slot);
      for (const scheme of artworkSchemes) expect(colorArtwork(graphic.svg, scheme)).not.toMatch(/[{}]/);
    }
    expect(() => colorArtwork("{accent1}", { accent1: '"/><script>' })).toThrow();
  });

  it("draws in the deck's main color only, but for devices, people and scenes", () => {
    for (const { id, svg } of versions.filter(({ kind }) => !["device", "person", "scene"].includes(kind))) for (const [, slot] of svg.matchAll(/\{(\w+)\}/g)) expect(["accent1", "light1", "dark2"], id).toContain(slot);
  });

  it("leads the page of every replaced drawing to a page that exists", () => {
    const pages = new Set(["/graphics", "/backgrounds", ...stockGraphics.map(graphicPath)]);
    expect(graphicRedirects()).toHaveLength(19);
    for (const { source, destination } of graphicRedirects()) {
      expect(pages, source).not.toContain(source);
      expect(pages, source).toContain(destination);
    }
  });

  it("puts a background on each of the four background colors, and swaps the version of any drawing", () => {
    const [ground, form] = ["soft-folds", "disc-globe"].map((id) => stockGraphics.find((graphic) => graphic.id === id)!);
    for (const { id } of GROUNDS) {
      const svg = artworkOn(ground!, id), other = id.startsWith("dark") ? ground!.darkSvg : ground!.svg;
      expect(svg).toMatch(new RegExp(`</metadata><rect width="1600" height="900" fill="\\{${id}\\}"/>`));
      expect(svg.length - other.length).toBe(id.length - (id.startsWith("dark") ? "dark2" : "light1").length);
      expect(artworkOn(form!, id)).toBe(id.startsWith("dark") ? form!.darkSvg : form!.svg);
    }
  });

  it("copies a valid deck in the picked scheme and background color", () => {
    for (const graphic of stockGraphics) for (const { id } of GROUNDS) {
      const deck = portable(graphic, id), result = validate(deck);
      expect(result.valid, `${graphic.id}: ${JSON.stringify(result.findings)}`).toBe(true);
      expect(deck.design).toMatchObject({ colorScheme: artworkSchemes[0]!.id, variant: id });
    }
  }, 30_000); // Every drawing on four backgrounds takes seconds, and longer on a busy machine.

  it("links a background under /backgrounds and any other graphic under /graphics", () => {
    const search = buildSearchIndex().records.map((record) => record.href);
    const sitemap = sitemapEntries().map((entry) => entry.url.replace("https://opf.gallery", ""));
    const styleGuides = backgroundItems.map((item) => item.slug);
    for (const { id, kind } of stockGraphics) {
      const [page, other] = kind === "background" ? ["backgrounds", "graphics"] : ["graphics", "backgrounds"];
      for (const links of [search, sitemap]) {
        expect(links).toContain(`/${page}/${id}`);
        expect(links).not.toContain(`/${other}/${id}`);
      }
      expect(styleGuides).not.toContain(id);
    }
  });

  it("exports every drawing to PowerPoint as shapes in the deck's colors, for light and dark slides", async () => {
    await Promise.all(stockGraphics.map(async (graphic) => {
      const problems: string[] = [], deck = portable(graphic, "light1");
      deck.slides.push({ ...deck.slides[0], id: "dark", design: { ...deck.slides[0].design, variant: "dark1" } });
      const parts = unzipSync(await toPptx(deck, { catalogs: [gallery], onDiagnostic: (item: { code: string; path?: string; message?: string }) => problems.push(`${item.code} ${item.path} ${item.message}`) }));
      const drawn = Object.entries(parts).filter(([name]) => name.endsWith(".xml")).flatMap(([, xml]) => [...strFromU8(xml).matchAll(/<p:sp>.*?<\/p:sp>/gs)].map(([shape]) => shape))
        .filter((shape) => /name="OPF (?:background|image) drawing[^"]*"/.test(shape) && shape.includes("<a:custGeom>")).join("");
      expect(problems, graphic.id).toEqual([]);
      expect(drawn, graphic.id).toContain(["device", "person", "scene"].includes(graphic.kind) ? "<a:schemeClr" : '<a:schemeClr val="accent1"');
      expect(drawn, graphic.id).not.toContain("<a:srgbClr");
      expect(Object.keys(parts).filter((name) => name.startsWith("ppt/media/")), graphic.id).toEqual([]);
    }));
  }, 60_000);

  it("draws both versions by the names of the deck's colors, without the ground of a background", () => {
    for (const graphic of stockGraphics) for (const text of Object.values(themeDrawing(graphic))) {
      expect(text, graphic.id).not.toMatch(/[{}]|#[0-9a-f]{6}|<metadata/i);
      expect(text, graphic.id).toMatch(/^<svg [^>]+>(?!<rect [^>]*width="1600")/);
      expect(text, graphic.id).toContain("var(--");
    }
  });
});
