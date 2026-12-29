import fs from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { validate } from "@openpresentation/opf";
import { toPptx } from "@openpresentation/opf-pptx";
import { serveStoredMap, storedMapUrl } from "@/cloudflare/map-store";
import { PICTURE_NAME, PICTURE_SOURCE, pictureSnippet } from "@/lib/library-snippet";
import { areaAt, mapAreas, mapSize, styleMap } from "@/lib/map-areas";
import { listOf } from "../scripts/build-maps.mjs";
import { libraryMaps } from "../scripts/library-maps.mjs";

interface DrawnMap { id: string; name: string; kind: string; of?: string; view?: string; svg: string }
const list = JSON.parse(fs.readFileSync("data/maps/list.json", "utf8")) as { id: string; hash: string }[];
let maps: Map<string, DrawnMap>;
const svgOf = (id: string) => maps.get(id)!.svg;
const areas = (id: string) => new Set(mapAreas(svgOf(id)).map((area) => area.id));
const inGroup = (kind: string) => [...maps.values()].filter((map) => map.kind === kind && !map.of);

// Drawing them all takes about 20 seconds.
beforeAll(() => { maps = new Map((libraryMaps() as DrawnMap[]).map((map) => [map.id, map])); }, 120_000);

describe("the maps", () => {
  it("are the ones the list names, so the store holds every one of them", () => {
    if (listOf([...maps.values()]) !== fs.readFileSync("data/maps/list.json", "utf8")) throw new Error("Run pnpm build:maps and upload the new files");
  });

  it("are drawings without scripts or links", () => {
    for (const { id, svg } of maps.values()) if (!/^<svg [^>]*viewBox="0 0 /.test(svg) || !/ d="M/.test(svg) || /<script|<foreignObject|href=|d="null"/i.test(svg) || /[,ML]NaN/.test(svg)) throw new Error(id);
  });

  it("draw the borders the note on the page describes", () => {
    for (const id of ["world", "world-countries", "europe", "us-states", "us-counties", "us-texas", "us-georgia", "georgia", "ukraine", "france", "somaliland", "northern-cyprus"]) expect([...maps.keys()], id).toContain(id);
    expect(maps.has("maldives")).toBe(false);
    expect(inGroup("US states")).toHaveLength(51);
    expect(areas("us-states").size).toBe(51);
    expect(svgOf("world")).toContain("https://opf.gallery/maps");
  });

  it("draw the regions of countries, and the borders as other countries see them", () => {
    expect(areas("germany-regions").size).toBe(16);
    expect(areas("canada-regions").size).toBe(13);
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
    for (const { id, of, view } of maps.values()) if (of && (!view || !maps.has(of) || maps.get(of)!.of)) throw new Error(id);
    expect([...maps.values()].filter(({ of }) => of === "world-countries")).toHaveLength(31);
  });

  it("join continents, countries and sales regions", () => {
    expect([...areas("world-continents")].sort()).toEqual(["africa", "antarctica", "asia", "europe", "north-america", "oceania", "south-america"]);
    expect(areas("south-america")).toContain("french-guiana");
    expect(areas("us-canada").size).toBe(51 + 13);
    expect(areas("north-america-states").size).toBe(51 + 13 + 32);
    expect(mapAreas(svgOf("european-union")).filter(({ fill }) => !fill)).toHaveLength(27); // the others are gray
    expect(new Set(mapAreas(svgOf("us-census-regions")).map(({ shade }) => shade)).size).toBe(4);
    expect(inGroup("Business regions").map(({ id }) => id)).toEqual(expect.arrayContaining(["emea", "apac", "latam", "nordics", "dach"]));
  });

  it("draw every US state with its counties, and single provinces", () => {
    expect(inGroup("US states with counties")).toHaveLength(50);
    expect(areas("us-texas-counties").size).toBe(254);
    expect(areas("us-california-counties").size).toBe(58);
    for (const id of ["canada-ontario", "mexico-jalisco", "brazil-bahia", "india-kerala", "australia-queensland", "germany-bavaria", "united-kingdom-scotland"]) expect([...maps.keys()], id).toContain(id);
  });

  it("make a valid deck that exports", async () => {
    const deck = JSON.parse(pictureSnippet("maps").replaceAll(PICTURE_NAME, "World").replace(PICTURE_SOURCE, `data:image/svg+xml;base64,${Buffer.from(svgOf("world-continents")).toString("base64")}`));
    const result = validate(deck);
    expect(result.valid, JSON.stringify(result.findings)).toBe(true);
    expect((await toPptx(deck)).byteLength).toBeGreaterThan(10_000);
  });
});

describe("coloring and naming areas", () => {
  const recolor = "#2f5d8c";
  const styled = (id: string, picks: [string, string][] = [], names = false, color = recolor) => styleMap(svgOf(id), mapAreas(svgOf(id)), { recolor, color, picks: new Map(picks), names });

  it("colors only the picked area", () => {
    const { svg } = styled("us-states", [["texas", "#d9692b"]], false, "#444444");
    expect(svg).toContain('<path id="texas" fill="#d9692b"');
    expect(svg.match(/#d9692b/g)).toHaveLength(1);
    expect(svg).toContain('fill="#444444"');
    expect(svg).not.toContain(recolor);
    expect(mapAreas(svg)).toHaveLength(51);
  });

  it("finds the area under a click, and a small one near it", () => {
    const shapes = mapAreas(svgOf("us-states")), { width, height } = mapSize(svgOf("us-states"));
    expect(areaAt(shapes, [width * 0.5, height * 0.5], 5)?.id).toBe("kansas");
    expect(areaAt(shapes, [1, 1], 5)).toBeUndefined();
    const { left, right, top } = shapes.find(({ id }) => id === "rhode-island")!.box;
    expect(areaAt(shapes, [(left + right) / 2, top], 5)).toBeDefined();
  });

  it("names every state by its code and countries in full, and says how many have no room", () => {
    const states = styled("us-states", [], true);
    expect(states.unnamed).toBe(0);
    for (const code of ["TX", "RI", "DC", "HI"]) expect(states.svg).toContain(`>${code}</text>`);
    expect(styled("africa", [], true).svg).toContain(">Algeria</text>");
    expect(styled("us-texas-counties", [], true).unnamed).toBeGreaterThan(20);
  });
});

describe("the map addresses decks use", () => {
  const pathname = "/libraries/opf-maps/us-states.svg";
  const stored = `https://media.opf.gallery/opf-maps/us-states.${list.find(({ id }) => id === "us-states")!.hash}.svg`;
  const request = (init?: RequestInit) => new Request(`https://opf.gallery${pathname}`, init);

  it("pass on the file of the store", async () => {
    const read = vi.fn(async (..._: Parameters<typeof fetch>) => new Response("<svg/>", { headers: { ETag: '"a"', "Set-Cookie": "x=1", "CF-Cache-Status": "HIT" } }));
    const answer = (await serveStoredMap(request(), pathname, read as typeof fetch))!;
    expect(read.mock.calls[0]![0]).toBe(stored);
    expect([answer.status, await answer.text(), answer.headers.get("ETag"), answer.headers.get("Set-Cookie")]).toEqual([200, "<svg/>", '"a"', null]);
  });

  it("answer 304 to a browser that has the file, and 502 when the store fails", async () => {
    const read = vi.fn(async (_: unknown, init?: RequestInit) => new Response(null, { status: new Headers(init?.headers).get("If-None-Match") ? 304 : 404 }));
    expect((await serveStoredMap(request({ headers: { "If-None-Match": '"a"' } }), pathname, read as typeof fetch))!.status).toBe(304);
    const failed = (await serveStoredMap(request(), pathname, read as typeof fetch))!;
    expect([failed.status, failed.headers.get("Cache-Control")]).toEqual([502, "no-store"]);
  });

  it("leave every other address to the site", () => {
    for (const other of ["/libraries/opf-maps/index.json", "/libraries/opf-maps/atlantis.svg", "/libraries/circle-flags/ca.svg", "/libraries/opf-maps/../us-states.svg", "/libraries/opf-maps/constructor.svg"]) expect(storedMapUrl(other), other).toBeUndefined();
  });
});
