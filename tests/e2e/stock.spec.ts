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
  await page.goto("/graphics/disc-peak");
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.locator("[data-artwork-scheme]").selectOption("cool-horizon");
  await page.getByText("Dark 1", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.locator("[data-graphic-download]").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("disc-peak-cool-horizon-dark1.svg");
  const svg = await readFile(await file.path(), "utf8");
  expect(svg).toContain("#36567E");
  await page.getByRole("button", { name: "Copy OPF config snippet to clipboard" }).click();
  const deck = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(validate(deck).valid).toBe(true);
  expect(deck.design).toMatchObject({ colorScheme: "cool-horizon", variant: "dark1" });
  const { src, drawing } = deck.assets["disc-peak"];
  expect(src).toMatch(/^https:\/\/media\.opf\.gallery\/opf-graphics\/disc-peak-dark\.[0-9a-f]{12}\.svg$/);
  // The deck names the colors that the download has filled in, so the drawing follows the deck.
  expect(drawing.dark).toContain("var(--accent1)");
  const shapes = (text: string) => text.replace(/<metadata>.*?<\/metadata>/, "").replace(/#[0-9a-f]{6}|var\(--\w+\)/gi, "COLOR");
  expect(shapes(drawing.dark)).toBe(shapes(svg));
  expect(drawing.light).toContain("var(--accent1)");
});

test("graphics and backgrounds can be searched, and a graphic gives its credit line", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/graphics");
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.locator("[data-graphic-search]").fill("time deadline");
  await expect(page.locator('[data-graphic="disc-hourglass"]')).toBeVisible();
  await expect(page.locator('[data-graphic="disc-peak"]')).toHaveCount(0);
  await page.goto("/backgrounds");
  await page.locator("[data-artwork-ground]").scrollIntoViewIfNeeded();
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  const picture = page.locator('[data-graphic="wave-lines"] img'), light = await picture.getAttribute("src");
  await page.getByText("Dark 2", { exact: true }).click();
  await expect(picture).not.toHaveAttribute("src", light!);
  await expect(page.locator("[data-graphic-count]")).toHaveText("106 backgrounds");
  await page.goto("/graphics/disc-hourglass");
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.getByRole("button", { name: "Copy credit" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Disc hourglass, from OPF Graphics: https://opf.gallery/graphics/disc-hourglass");
});

test("PowerPoint's own patterns copy as a slide in the picked colors", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/backgrounds");
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.locator("[data-graphic-search]").fill("brick");
  await expect(page.locator("[data-graphic-count]")).toHaveText("2 backgrounds");
  await page.getByText("Dark 1", { exact: true }).click();
  await page.locator('[data-pattern="horzBrick"]').getByRole("button", { name: "Copy a slide with Horizontal brick" }).click();
  const deck = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(validate(deck).valid).toBe(true);
  expect(deck.design.variant).toBe("dark1");
  expect(deck.slides[0].design.background.pattern).toMatchObject({ preset: "horzBrick", backgroundColor: "dark1" });
});

test("a ready-made background opens under /backgrounds", async ({ page }) => {
  await page.goto("/backgrounds");
  await page.locator('[data-graphic="wave-lines"] a').first().click();
  await expect(page).toHaveURL(/\/backgrounds\/wave-lines$/);
  await expect(page.locator("main h1")).toHaveText("Wave lines");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/backgrounds\/wave-lines$/);
  expect((await page.request.get("/graphics/wave-lines")).status()).toBe(404);
});

test("the page of a replaced drawing leads to the new one", async ({ request }) => {
  const answer = await request.get("/graphics/corner-wave", { maxRedirects: 0 });
  expect(answer.status()).toBe(308);
  expect(answer.headers().location).toContain("/graphics/sheet-fold-corner");
});

test("stock pages fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/photos", "/photos/sea-and-sky", "/graphics", "/graphics/disc-peak", "/backgrounds/soft-folds", "/backgrounds"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
  }
});

test("a device frame takes a screenshot and downloads it as a PNG", async ({ page }) => {
  await page.goto("/graphics/phone");
  await expect(page.locator("[data-graphics-ready]")).toBeVisible();
  await page.locator("[data-screenshot-file]").setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: await page.screenshot() });
  const download = page.waitForEvent("download");
  await page.locator("[data-screenshot-download]").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("phone.png");
  expect((await readFile(await file.path())).subarray(1, 4).toString()).toBe("PNG");
});
