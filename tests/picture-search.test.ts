import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readPictureIndex, searchPictures } from "@/lib/picture-search";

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
  it("keeps to the filters asked for", () => {
    const found = find({ query: "chart", library: "lucide", limit: 5 });
    expect(found.length).toBeGreaterThan(0);
    for (const picture of found) expect(picture.name).toMatch(/^lucide:/);
    expect(find({ query: "zzzz qqqq" })).toEqual([]);
  });
});
