import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { topics } from "@/data/picture-topics.json";
import { picturesByName, readPictureIndex, searchPictures } from "@/lib/picture-search";

const index = readPictureIndex(readFileSync("public/libraries/search.txt", "utf8"));
const find = (query: Parameters<typeof searchPictures>[1]) => searchPictures(index, query, "https://opf.gallery").pictures;

describe("the search over every picture", () => {
  it("finds a picture by its words, the thing before the company of that name", () => {
    expect(find({ query: "sales regions" })[0]!.name).toBe("opf-maps:sales-regions");
    expect(find({ query: "rocket" })[0]!.gallery).not.toBe("logos");
    expect(find({ query: "toyota logo" })[0]!.gallery).toBe("logos");
  });
  it("follows few exact finds with pictures for some of the words", () => {
    const found = find({ query: "team meeting", limit: 20 });
    expect(found.length).toBe(20);
    expect(found.some(({ gallery }) => gallery === "photos")).toBe(true);
    // "logo" names a kind of picture, so it brings no other logos.
    expect(find({ query: "toyota logo", limit: 50 }).every(({ title }) => /toyota/i.test(title))).toBe(true);
  });
  it("shows pictures that fit a common word, which few pictures carry in their names", () => {
    for (const { word, also, pictures } of topics) for (const term of [word, ...also]) expect(find({ query: term, limit: pictures.length }).map(({ name }) => name), term).toEqual(pictures);
    const photos = find({ query: "growth photo", limit: 3 });
    expect(photos.every(({ gallery }) => gallery === "photos")).toBe(true);
    expect(find({ query: "innovation", library: "lucide", limit: 3 }).every(({ name }) => name!.startsWith("lucide:"))).toBe(true);
    // More words ask for something else.
    expect(find({ query: "team meeting" })[0]!.name).toBe("opf-graphics:team-meeting");
  });
  it("gives pictures by their names, in the order asked for", () => {
    const named = picturesByName(index, ["lucide:rocket", "nothing:here", "unsplash:coffee-meeting", "lucide:rocket"], "https://opf.gallery");
    expect(named.map(({ name }) => name)).toEqual(["lucide:rocket", "unsplash:coffee-meeting"]);
  });
  it("keeps to the filters asked for", () => {
    const found = find({ query: "chart", library: "lucide", limit: 5 });
    expect(found.length).toBeGreaterThan(0);
    for (const picture of found) expect(picture.name).toMatch(/^lucide:/);
    expect(find({ query: "zzzz qqqq" })).toEqual([]);
  });
});
