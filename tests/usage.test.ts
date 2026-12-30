import { describe, expect, it } from "vitest";
import { countPictureSearch, countUsage, readUsage, searchWords } from "@/cloudflare/usage";

const dataset = () => {
  const points: { blobs?: string[]; doubles?: number[]; indexes?: string[] }[] = [];
  return { points, writeDataPoint: (point: (typeof points)[number]) => void points.push(point) };
};
const post = (body: string, origin = "https://opf.gallery") => new Request("https://opf.gallery/api/usage", { method: "POST", body, headers: { origin, "user-agent": "Someone", "cf-connecting-ip": "192.0.2.1" } });

describe("usage counts", () => {
  it("leaves out what could name a person", () => {
    expect(searchWords("  Sales   Map jane@example.com https://example.com/a +1 (555) 010-9999 ")).toBe("sales map");
    expect(searchWords("roadmap 2027")).toBe("roadmap 2027");
    expect(searchWords("x".repeat(200))).toHaveLength(60);
  });

  it("writes the page, the item and the results, and nothing about the visitor", async () => {
    const store = dataset();
    const response = await countUsage(post(JSON.stringify({ kind: "search", page: "/icons", item: "Rocket", results: 0, extra: "x" })), store);
    expect(response.status).toBe(204);
    expect(store.points).toEqual([{ blobs: ["/icons", "rocket", "site"], doubles: [0], indexes: ["use:search"] }]);
  });

  it("ignores other sites, other methods and wrong bodies", async () => {
    const store = dataset();
    const good = JSON.stringify({ kind: "download", page: "/decks/pitch", item: "pitch.pptx" });
    expect((await countUsage(post(good, "https://example.com"), store)).status).toBe(403);
    expect((await countUsage(new Request("https://opf.gallery/api/usage"), store)).status).toBe(405);
    for (const body of ["", "null", "{", JSON.stringify({ kind: "other", page: "/", item: "abc" }), `${good}${" ".repeat(2000)}`]) await countUsage(post(body), store);
    expect(store.points).toEqual([]);
    expect(readUsage({ kind: "download", page: "https://example.com", item: "a.svg" })).toBeUndefined();
    expect((await countUsage(post(good), undefined)).status).toBe(204);
  });

  it("counts the search of an agent, not the site's own request", async () => {
    const store = dataset();
    const ask = (headers = {}) => new Request("https://opf.gallery/api/pictures?q=Sales+regions", { headers });
    await countPictureSearch(ask(), Response.json({ total: 7 }), store);
    await countPictureSearch(ask({ "sec-fetch-site": "same-origin" }), Response.json({ total: 7 }), store);
    expect(store.points).toEqual([{ blobs: ["/api/pictures", "sales regions", "api"], doubles: [7], indexes: ["use:search"] }]);
  });
});
