import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import { toPptx } from "@openpresentation/opf-pptx";
import { prerenderedHeaders } from "@/cloudflare/route-headers";
import { librariesOf, libraryIndexPath, pictureGalleries, pictureLibraries, picturePath, type LibraryPicture } from "@/lib/libraries";
import { PICTURE_NAME, PICTURE_SOURCE, pictureSnippet } from "@/lib/library-snippet";

const read = (path: string) => fs.readFileSync(`public${path}`, "utf8");
const items = (library: string) => (JSON.parse(read(libraryIndexPath(library))) as { items: LibraryPicture[] }).items;
const ids = (library: string) => new Set(items(library).map(({ id }) => id));

describe("picture libraries", () => {
  beforeAll(() => { execFileSync(process.execPath, ["scripts/prepare-libraries.mjs"]); }, 60_000);

  it("puts every library in one gallery, with a license that lets us hand its pictures on", () => {
    expect(pictureGalleries.flatMap((gallery) => gallery.libraries).sort()).toEqual(pictureLibraries.map(({ id }) => id).sort());
    for (const library of pictureLibraries) {
      expect(["Apache-2.0", "CC0-1.0", "MIT"], library.id).toContain(library.license);
      expect(items(library.id).filter(({ of }) => !of), library.id).toHaveLength(library.count);
    }
  });

  it("writes a drawing for every picture, without scripts or outside links", () => {
    for (const { id: library, format } of pictureLibraries) {
      for (const { id, name, width, height } of items(library)) {
        if (format) {
          if (!name || fs.readFileSync(`public${picturePath(library, id)}`).toString("latin1", 8, 12) !== "WEBP") throw new Error(`${library}/${id}`);
          continue;
        }
        const svg = read(picturePath(library, id));
        if (!name || !(width > 0) || !(height > 0) || !/^<svg [^>]*viewBox=/.test(svg) || /<script|<foreignObject|href="https?:/i.test(svg)) throw new Error(`${library}/${id}`);
      }
    }
  });

  it("draws the borders the note on the page describes", () => {
    const maps = ids("opf-maps");
    for (const id of ["world", "world-countries", "europe", "us-states", "us-counties", "us-texas", "us-georgia", "georgia", "ukraine", "france", "somaliland", "northern-cyprus"]) expect(maps, id).toContain(id);
    for (const id of ["maldives"]) expect(maps, id).not.toContain(id);
    expect(items("opf-maps").filter(({ group }) => group === "US states")).toHaveLength(51);
    expect(read(picturePath("opf-maps", "us-states")).match(/<path id=/g)).toHaveLength(51);
    expect(read(picturePath("opf-maps", "world"))).toContain("https://opf.gallery/maps");
  });

  it("draws the regions of countries, and the borders as other countries see them", () => {
    const maps = items("opf-maps");
    const areas = (id: string) => new Set([...read(picturePath("opf-maps", id)).matchAll(/<path id="([^"]+)"/g)].map(([, area]) => area));
    expect(areas("germany-regions").size).toBe(16);
    expect(areas("italy-regions").size).toBe(20);
    expect([...areas("united-kingdom-regions")].sort()).toEqual(["england", "northern-ireland", "scotland", "wales"]);
    const crimea = "autonomous-republic-of-crimea";
    expect(areas("ukraine-regions")).not.toContain(crimea);
    expect(areas("ukraine-regions-view-ukr")).toContain(crimea);
    expect(areas("russia-regions")).toContain(crimea);
    expect(areas("russia-regions-view-usa")).not.toContain(crimea);
    expect(areas("world-countries-view-chn")).not.toContain("taiwan");
    expect(areas("world-countries-view-usa")).toContain("taiwan");
    expect(areas("africa-view-usa")).toContain("western-sahara");
    expect(areas("africa-view-usa")).not.toContain("somaliland");
    for (const { id, of, view } of maps) if (of && (!view || !maps.some((map) => map.id === of && !map.of))) throw new Error(id);
    expect(maps.filter(({ of }) => of === "world-countries")).toHaveLength(31);
  });

  it("leaves out logos their owners or licenses keep back, language flags and skin-tone copies", () => {
    for (const id of ids("svg-logos")) expect(id).not.toMatch(/^(adobe|amazon|aws|linkedin|microsoft|oracle|salesforce)(-|$)/);
    expect(ids("svg-logos")).toContain("figma");
    for (const id of ids("devicon")) expect(id).not.toMatch(/^(azure|dot-?net|microsoft|photoshop|vscode|windows|linkedin|oracle|salesforce)/);
    expect(ids("devicon")).toContain("python");
    for (const library of ["circle-flags", "flag-icons", "flagpack"]) {
      expect(ids(library)).toContain("ca");
      for (const { name, id } of items(library)) expect(name.toLowerCase(), id).not.toBe(id);
    }
    for (const id of ids("fluent-emoji")) expect(id).not.toMatch(/skin-tone|-(light|medium|dark)$/);
    for (const library of ["fluent-emoji-3d", "noto-emoji"]) {
      expect(ids(library)).toContain("rocket");
      for (const id of ids(library)) expect(id).not.toMatch(/skin-tone|middle-finger|^flag-(?!in-hole)/);
    }
  });

  it("copies a valid deck that exports with the picture", async () => {
    for (const [gallery, library] of pictureGalleries.flatMap((gallery) => librariesOf(gallery).map((library) => [gallery, library] as const))) {
      const [picture] = items(library.id);
      const file = fs.readFileSync(`public${picturePath(library.id, picture!.id)}`).toString("base64");
      const deck = JSON.parse(pictureSnippet(gallery.slug).replaceAll(PICTURE_NAME, picture!.name).replace(PICTURE_SOURCE, `data:image/${library.format ?? "svg+xml"};base64,${file}`));
      const result = validate(deck);
      expect(result.valid, JSON.stringify(result.findings)).toBe(true);
      expect((await toPptx(deck)).byteLength).toBeGreaterThan(10_000);
    }
  });

  it("lists our own graphics and backgrounds with their addresses in the picture store", () => {
    const drawings = JSON.parse(fs.readFileSync("data/graphics.json", "utf8")).items as { id: string; kind: string; description: string; file: { key: string }; darkFile: { key: string } }[];
    const listed = ["opf-graphics", "opf-backgrounds"].map((library) => [library, (JSON.parse(read(libraryIndexPath(library))) as { items: (LibraryPicture & { alt: string; appearance?: string; src: string; png: string })[] }).items] as const);
    expect(listed.reduce((sum, [, pictures]) => sum + pictures.length, 0)).toBe(drawings.length * 2);
    for (const [library, pictures] of listed) {
      const byId = new Map(pictures.map((picture) => [picture.id, picture]));
      const own = drawings.filter(({ kind }) => (kind === "background") === (library === "opf-backgrounds"));
      expect([...byId.keys()].sort()).toEqual(own.flatMap(({ id }) => [id, `${id}-dark`]).sort());
      for (const { id, description, file, darkFile } of own) {
        for (const [name, appearance, { key }] of [[id, "light", file], [`${id}-dark`, "dark", darkFile]] as const) {
          const src = `https://media.opf.gallery/${library}/${key.split("/").at(-1)}`;
          expect(byId.get(name)).toMatchObject({ alt: description, src, png: src.replace(".svg", ".png") });
          expect(byId.get(name)!.appearance).toBe(library === "opf-backgrounds" ? appearance : undefined);
          expect(src).toMatch(new RegExp(`/${name}\\.[0-9a-f]{12}\\.svg$`));
        }
      }
    }
  });

  it("serves a picture to any site, as a drawing that can run nothing", () => {
    const headers = prerenderedHeaders("/libraries/circle-flags/ca.svg")!;
    expect(headers["Access-Control-Allow-Origin"]).toBe("*");
    expect(headers["Content-Type"]).toBe("image/svg+xml");
    expect(headers["Content-Security-Policy"]).toContain("default-src 'none'");
    expect(prerenderedHeaders("/libraries/fluent-emoji-3d/rocket.webp")!["Content-Type"]).toBe("image/webp");
    expect(prerenderedHeaders("/libraries/circle-flags/index.json")!["Content-Type"]).toBe("application/json");
  });
});
