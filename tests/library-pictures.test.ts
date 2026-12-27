import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prepareDrawn, prepareLibrary } from "../scripts/prepare-library-pictures.mjs";

const work = fs.mkdtempSync(path.join(os.tmpdir(), "library-pictures-"));
const out = path.join(work, "store");
const picture = (name: string, width: number, height: number, alpha = 1) =>
  sharp({ create: { width, height, channels: 4, background: { r: 11, g: 110, b: 95, alpha } } }).png().toFile(path.join(work, name));
const list = (...items: object[]) => fs.writeFileSync(path.join(work, "pictures.json"), JSON.stringify(items));
const team = { id: "team-walking", name: "Team walking", alt: "Four colleagues walk & talk.", group: "Teams and people", tags: ["team"] };

beforeAll(async () => {
  await Promise.all([picture("team-walking.png", 1672, 941), picture("team-walking-tall.png", 941, 1672), picture("rocket.png", 1024, 1024, 0), picture("boxed.png", 1024, 1024), picture("square.png", 1200, 1200)]);
});
afterAll(() => fs.rmSync(work, { recursive: true, force: true }));

// Making AVIF files takes seconds on a busy machine.
describe("pictures for the public store", { timeout: 60_000 }, () => {
  it("writes a JPEG, an AVIF, a thumbnail and the tall version, with the credit and the AI mark inside", async () => {
    list(team);
    const { items: [item] } = await prepareLibrary({ library: "opf-photos", from: work, out }) as any;
    expect(item.files.jpg.key).toMatch(/^opf-photos\/team-walking\.[0-9a-f]{12}\.jpg$/);
    expect(item.files.avif.key).toBe(item.files.jpg.key.replace(".jpg", ".avif"));
    expect(item.tall.files.jpg.key).toMatch(/^opf-photos\/team-walking-tall\./);
    expect(item.width / item.height).toBeCloseTo(16 / 9, 2);
    const inside = (await sharp(path.join(out, item.files.jpg.key)).metadata()).xmp!.toString();
    for (const text of ["Team walking", "https://opf.gallery/photos/team-walking", "trainedAlgorithmicMedia", "Made with AI", "publicdomain/zero"]) expect(inside).toContain(text);
  });

  it("keeps a graphic transparent as PNG and refuses one on a solid ground", async () => {
    list({ ...team, id: "rocket" });
    const { items: [item] } = await prepareLibrary({ library: "opf-graphics", from: work, out }) as any;
    expect((await sharp(path.join(out, item.files.png.key)).stats()).isOpaque).toBe(false);
    list({ ...team, id: "boxed" });
    await expect(prepareLibrary({ library: "opf-graphics", from: work, out })).rejects.toThrow("no transparent ground");
  });

  it("refuses a wrong shape, a missing alt text and an id that a drawing already has", async () => {
    list({ ...team, id: "square" });
    await expect(prepareLibrary({ library: "opf-photos", from: work, out })).rejects.toThrow("expected 16:9");
    list({ ...team, alt: "" });
    await expect(prepareLibrary({ library: "opf-photos", from: work, out })).rejects.toThrow("alt text");
    list({ ...team, id: "disc-peak" });
    await expect(prepareLibrary({ library: "opf-graphics", from: work, out })).rejects.toThrow("already has this id");
  });

  it("puts a 2,000 px PNG beside each drawing's SVG, for light and for dark slides", async () => {
    const [{ items: [item] }] = await prepareDrawn({ out, only: ["disc-peak"] }) as any;
    expect(item.dark.files.svg.key).toMatch(/^opf-graphics\/disc-peak-dark\./);
    expect(item.files.png.key).toBe(item.files.svg.key.replace(".svg", ".png"));
    expect((await sharp(path.join(out, item.files.png.key)).metadata()).width).toBe(2000);
  });
});
