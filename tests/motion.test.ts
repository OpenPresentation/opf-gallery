import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf";
import * as drawn from "../scripts/motion/clips.mjs";
import { list } from "../scripts/motion/list.mjs";
import { motionCategories, motionClips, type MotionGround } from "@/lib/motion";
import { getMotionSnippet } from "@/lib/motion-snippet";
import { buildSearchIndex } from "@/lib/search-index";
import sitemapEntries from "@/lib/sitemap";
import { stockGraphics } from "@/lib/stock-items";

const grounds: MotionGround[] = ["light", "dark"];

describe("motion graphics", () => {
  it("holds ten clips of each kind, as the list names them", () => {
    expect(motionClips.map((clip) => clip.id)).toEqual(list.map((clip) => clip.id));
    expect(new Set(motionClips.map((clip) => clip.id)).size).toBe(30);
    for (const category of Object.keys(motionCategories)) expect(motionClips.filter((clip) => clip.category === category), category).toHaveLength(10);
  });

  it("names every file by its hash, small enough for the web export", () => {
    for (const clip of motionClips) for (const ground of grounds) {
      const name = `opf-motion-graphics/${clip.id}${ground === "dark" ? "-dark" : ""}.${clip.files[ground].video.sha256.slice(0, 12)}`;
      expect([clip.files[ground].video.key, clip.files[ground].still.key]).toEqual([`${name}.mp4`, `${name}.png`]);
      for (const file of Object.values(clip.files[ground])) expect(file.bytes, file.key).toBeLessThan(8 * 1024 * 1024);
    }
  });

  it("films concepts and openers for as long as they are drawn", () => {
    for (const clip of motionClips.filter((item) => item.category !== "objects")) {
      const source = (drawn as unknown as Record<string, { seconds: number; loop: boolean; ends?: string }>)[clip.id.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())]!;
      expect([clip.seconds, clip.loop, clip.endsOn], clip.id).toEqual([source.seconds, source.loop, source.ends]);
    }
  });

  it("ends every opener on a background of the gallery", () => {
    const backgrounds = new Set(stockGraphics.filter((graphic) => graphic.kind === "background").map((graphic) => graphic.id));
    for (const clip of motionClips) {
      expect(Boolean(clip.endsOn), clip.id).toBe(clip.category === "openers");
      if (clip.endsOn) expect(backgrounds.has(clip.endsOn), clip.endsOn).toBe(true);
    }
  });

  it("copies a valid deck for a light and a dark slide", () => {
    for (const clip of motionClips) for (const ground of grounds) {
      const snippet = JSON.parse(getMotionSnippet(clip, ground));
      expect(validate(snippet).valid, `${clip.id} ${ground}`).toBe(true);
      expect(snippet.assets[clip.id].src).toBe(`https://media.opf.gallery/${clip.files[ground].video.key}`);
      expect(snippet.slides).toHaveLength(clip.endsOn ? 2 : 1);
    }
  });

  it("can be found by search and by the sitemap", () => {
    const search = buildSearchIndex().records.map((record) => record.href), pages = sitemapEntries().map((entry) => entry.url.replace("https://opf.gallery", ""));
    for (const path of ["/motion", ...motionClips.map((clip) => `/motion/${clip.id}`)]) { expect(search).toContain(path); expect(pages).toContain(path); }
  });
});
