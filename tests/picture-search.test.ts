import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readPictureIndex, searchPictures } from "@/lib/picture-search";

const index = readPictureIndex(readFileSync("public/libraries/search.txt", "utf8"));
const find = (query: Parameters<typeof searchPictures>[1]) => searchPictures(index, query, "https://opf.gallery").pictures;

describe("the search over every picture", () => {
  it("finds a picture by its words, the thing before the company of that name", () => {
    expect(find({ query: "sales regions" })[0]!.name).toBe("opf-maps:sales-regions");
    expect(find({ query: "rocket" })[0]!.gallery).not.toBe("logos");
    expect(find({ query: "github logo" })[0]!.gallery).toBe("logos");
  });
  it("keeps to the filters asked for", () => {
    const found = find({ query: "chart", library: "lucide", limit: 5 });
    expect(found.length).toBeGreaterThan(0);
    for (const picture of found) expect(picture.name).toMatch(/^lucide:/);
    expect(find({ query: "zzzz qqqq" })).toEqual([]);
  });
});
