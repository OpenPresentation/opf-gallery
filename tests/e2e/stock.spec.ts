import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { validate } from "@openpresentation/opf";

test("photos filter, open and download", async ({ page }) => {
  await page.goto("/photos");
  await expect(page.locator("[data-photos-ready]")).toBeVisible();
  await expect(page.locator("[data-photo]")).toHaveCount(79);
  await page.getByLabel("Subject").selectOption("nature");
  await page.getByLabel("Room for a title").check();
  const count = await page.locator("[data-photo]").count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(79);
  await expect(page.locator("[data-photo-count]")).toHaveText(new RegExp(`^${count} photo`));
  await page.locator("[data-photo] a").first().click();
  await expect(page).toHaveURL(/\/photos\/.+/);
  const image = page.locator("main picture img");
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(900);
  const download = page.waitForEvent("download");
  await page.locator("[data-photo-download]").click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.jpg$/);
  expect((await readFile(await file.path())).subarray(0, 2).toString("hex")).toBe("ffd8");
});

test("a graphic takes the picked color scheme in its preview, download and OPF", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/graphics/summit");
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.locator("[data-artwork-scheme]").selectOption("cool-horizon");
  const download = page.waitForEvent("download");
  await page.locator("[data-graphic-download]").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("summit-cool-horizon.svg");
  const svg = await readFile(await file.path(), "utf8");
  expect(svg).toContain("#36567E");
  await page.getByRole("button", { name: "Copy OPF config snippet to clipboard" }).click();
  const deck = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(validate(deck).valid).toBe(true);
  expect(Buffer.from(deck.assets.summit.src.split(",")[1], "base64").toString()).toBe(svg);
});

test("graphics and backgrounds can be searched, and a graphic gives its credit line", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/graphics");
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.locator("[data-graphic-search]").fill("award");
  await expect(page.locator('[data-graphic="laurel-wreath"]')).toBeVisible();
  await expect(page.locator('[data-graphic="summit"]')).toHaveCount(0);
  await page.goto("/backgrounds");
  await page.locator("[data-graphic-ground]").scrollIntoViewIfNeeded();
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.locator("[data-graphic-ground]").selectOption("dark");
  await expect(page.locator("[data-graphic-count]")).toHaveText("25 backgrounds");
  await page.goto("/graphics/laurel-wreath");
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.getByRole("button", { name: "Copy credit" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Laurel wreath, from OPF Graphics: https://opf.gallery/graphics/laurel-wreath");
});

test("a ready-made background opens under /backgrounds", async ({ page }) => {
  await page.goto("/backgrounds");
  await page.locator('[data-graphic="far-hills"] a').first().click();
  await expect(page).toHaveURL(/\/backgrounds\/far-hills$/);
  await expect(page.locator("main h1")).toHaveText("Far hills");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/backgrounds\/far-hills$/);
  expect((await page.request.get("/graphics/far-hills")).status()).toBe(404);
});

test("stock pages fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/photos", "/photos/sea-and-sky", "/graphics", "/graphics/summit", "/backgrounds/soft-light", "/backgrounds"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
  }
});
