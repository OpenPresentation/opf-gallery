import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { validate } from "@openpresentation/opf";

test("a flag is found, opened, downloaded and copied into a deck", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/flags");
  await expect(page.locator("[data-library-ready]")).toBeVisible();
  await page.locator("[data-library-search]").fill("canada");
  await expect(page.locator("[data-library-count]")).toHaveText(/^3 flags/);
  await page.locator("[data-library-filter]").selectOption("circle-flags");
  await page.locator('[data-picture="circle-flags/ca"]').click();
  await expect(page).toHaveURL(/\/flags#circle-flags\/ca$/);
  const dialog = page.locator("[data-picture-dialog]");
  await expect(dialog.getByRole("heading")).toHaveText("Canada");
  await expect.poll(() => dialog.locator("img").evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  const download = page.waitForEvent("download");
  await dialog.locator("[data-picture-download]").click();
  expect((await download).suggestedFilename()).toBe("ca.svg");
  await dialog.getByRole("button", { name: "Copy OPF config snippet to clipboard" }).click();
  const deck = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(validate(deck).valid).toBe(true);
  expect(deck.slides[0].title).toBe("Canada");
  expect(deck.slides[0].blocks[0].image.src).toMatch(/\/libraries\/circle-flags\/ca\.svg$/);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/flags$/);
});

test("a map takes the picked color in its download", async ({ page }) => {
  await page.goto("/maps/opf-maps#opf-maps/us-states");
  const dialog = page.locator("[data-picture-dialog]");
  await expect(dialog.getByRole("heading")).toHaveText("United States with states");
  await dialog.locator("[data-picture-color]").fill("#c46a2b");
  await expect(dialog.locator("img")).toHaveAttribute("src", /^data:/);
  const download = page.waitForEvent("download");
  await dialog.locator("[data-picture-download]").click();
  const svg = await readFile(await (await download).path(), "utf8");
  expect(svg).toContain('fill="#c46a2b"');
  expect(svg).not.toContain("#2f5d8c");
});

test("a 3D sticker downloads as a PNG", async ({ page }) => {
  await page.goto("/stickers/fluent-emoji-3d#fluent-emoji-3d/rocket");
  const dialog = page.locator("[data-picture-dialog]");
  await expect(dialog.getByRole("heading")).toHaveText("Rocket");
  const download = page.waitForEvent("download");
  await dialog.locator("[data-picture-download]").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("rocket.png");
  expect((await readFile(await file.path())).subarray(1, 4).toString()).toBe("PNG");
});

test("stickers filter by kind and a missing picture is a 404", async ({ page }) => {
  await page.goto("/stickers");
  await expect(page.locator("[data-library-ready]")).toBeVisible();
  await page.locator("[data-library-filter]").selectOption("fluent-emoji");
  await page.locator("[data-library-group]").selectOption("Food and Drink");
  await expect(page.locator("[data-library-count]")).toHaveText(/^136 stickers/);
  expect((await page.request.get("/libraries/fluent-emoji/middle-finger.svg")).status()).toBe(404);
  expect((await page.request.get("/flags/open-peeps")).status()).toBe(404);
});
