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
  await expect(page).toHaveURL(/\/flags\/circle-flags\/ca$/);
  const dialog = page.locator("main");
  await expect(page.locator("[data-picture-page=ready]")).toBeVisible();
  await expect(dialog.getByRole("heading", { level: 1 })).toHaveText("Canada");
  await expect.poll(() => dialog.locator("[data-picture-image]").evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  const download = page.waitForEvent("download");
  await dialog.locator("[data-picture-download]").click();
  expect((await download).suggestedFilename()).toBe("ca.svg");
  await dialog.getByRole("button", { name: "Copy OPF config snippet to clipboard" }).click();
  const deck = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(validate(deck).valid).toBe(true);
  expect(deck.slides[0].title).toBe("Canada");
  expect(deck.slides[0].blocks[0].image.src).toMatch(/\/libraries\/circle-flags\/ca\.svg$/);
  await dialog.getByRole("button", { name: "Copy the name circle-flags:ca" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("circle-flags:ca");
  await expect(dialog.locator("[data-rights]")).toHaveAttribute("data-rights", "notice");
  await page.goBack();
  await expect(page.locator("[data-library-search]")).toBeVisible();
});

test("a map takes the picked color in its download", async ({ page }) => {
  await page.goto("/maps/opf-maps#opf-maps/us-states");
  const dialog = page.locator("main");
  await expect(page.locator("[data-picture-page=ready]")).toBeVisible();
  await expect(dialog.getByRole("heading", { level: 1 })).toHaveText("United States with states");
  await dialog.locator("[data-picture-color]").fill("#c46a2b");
  await expect(dialog.locator("[data-picture-image]")).toHaveAttribute("src", /^data:/);
  const download = page.waitForEvent("download");
  await dialog.locator("[data-picture-download]").click();
  const svg = await readFile(await (await download).path(), "utf8");
  expect(svg).toContain('fill="#c46a2b"');
  expect(svg).not.toContain("#2f5d8c");
});

test("a map switches to the borders another country sees", async ({ page }) => {
  await page.goto("/maps#opf-maps/india");
  const dialog = page.locator("main");
  await expect(page.locator("[data-picture-page=ready]")).toBeVisible();
  await dialog.locator("[data-picture-view]").selectOption({ label: "Pakistan" });
  await expect(page).toHaveURL(/\/opf-maps\/india-view-pak$/);
  await expect(dialog.getByRole("heading", { level: 1 })).toHaveText("India, as seen by Pakistan");
  await expect(dialog.locator("[data-picture-image]")).toHaveAttribute("src", /^https:\/\/media\.opf\.gallery\/opf-maps\/india-view-pak\.[0-9a-f]{12}\.svg$/);
  await expect.poll(() => dialog.locator("[data-picture-image]").evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  await page.goto("/maps");
  await expect(page.locator("[data-library-ready]")).toBeVisible();
  await page.locator("[data-library-search]").fill("india");
  await page.locator("[data-library-group]").selectOption("Countries");
  // The versions are not maps of their own in the list.
  await expect(page.locator("[data-library-count]")).toHaveText(/^1 map/);
});

test("maps are found by what people call them", async ({ page }) => {
  await page.goto("/maps");
  await expect(page.locator("[data-library-ready]")).toBeVisible();
  for (const [query, first] of [["continents", "world-continents"], ["canadian provinces", "canada-regions"], ["us and canada", "us-canada"], ["emea", "emea"], ["india", "india"], ["texas counties", "us-texas-counties"]]) {
    await page.locator("[data-library-search]").fill(query!);
    await expect(page.locator("[data-picture]").first(), query).toHaveAttribute("data-picture", `opf-maps/${first}`);
  }
});

test("single areas of a map take a color and show their names", async ({ page }) => {
  await page.goto("/maps#opf-maps/us-states");
  const dialog = page.locator("main");
  await expect(page.locator("[data-picture-page=ready]")).toBeVisible();
  const image = dialog.locator("[data-picture-image]");
  await expect(dialog.locator("[data-map-areas]")).toBeVisible();
  await dialog.locator("[data-map-find]").fill("Texas");
  await expect(dialog.locator("[data-map-picks] button")).toHaveText(["Texas"]);
  // The middle of the map is Kansas; a second click takes its color away.
  const box = (await image.boundingBox())!;
  const middle = { position: { x: box.width * 0.5, y: box.height * 0.5 } };
  await image.click(middle);
  await expect(dialog.locator("[data-map-picks] button")).toHaveCount(2);
  await image.click(middle);
  await expect(dialog.locator("[data-map-picks] button")).toHaveText(["Texas"]);
  await dialog.locator("[data-map-names]").check();
  const download = page.waitForEvent("download");
  await dialog.locator("[data-picture-download]").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("us-states.svg");
  const svg = await readFile(await file.path(), "utf8");
  expect(svg).toMatch(/<path id="texas" fill="#d9692b"/);
  expect(svg.includes(">CA</text>")).toBe(true);
});

test("the address decks use for a map answers with the file of the store", async ({ request }) => {
  const answer = await request.get("/libraries/opf-maps/us-states.svg", { maxRedirects: 0 });
  expect(answer.status()).toBe(200);
  expect(answer.headers()["content-type"]).toBe("image/svg+xml");
  expect(answer.headers()["access-control-allow-origin"]).toBe("*");
  expect(await answer.text()).toContain('id="texas"');
  expect((await request.get("/libraries/opf-maps/atlantis.svg")).status()).toBe(404);
});

test("a 3D sticker downloads as a PNG", async ({ page }) => {
  await page.goto("/stickers/fluent-emoji-3d#fluent-emoji-3d/rocket");
  const dialog = page.locator("main");
  await expect(page.locator("[data-picture-page=ready]")).toBeVisible();
  await expect(dialog.getByRole("heading", { level: 1 })).toHaveText("Rocket");
  const download = page.waitForEvent("download");
  await dialog.locator("[data-picture-png]").click();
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

test("every kind of picture has a page, and a drawing downloads as a PNG", async ({ page, request }) => {
  await page.goto("/icons/lucide/rocket");
  await expect(page.locator("[data-picture-page=ready]")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.locator("[data-picture-png]").click();
  expect((await readFile(await (await download).path())).subarray(1, 4).toString()).toBe("PNG");
  for (const path of ["/logos/simple-icons/github", "/maps/lucide/rocket", "/icons/lucide/no-such-icon"]) {
    expect((await request.get(path)).status(), path).toBe(path.startsWith("/logos") ? 200 : 404);
  }
});

test("the search of the header finds single pictures", async ({ page }) => {
  await page.goto("/layouts");
  await expect(page.locator("button.search")).toHaveAttribute("data-shortcut-ready", "true");
  await page.getByRole("button", { name: "Search the catalog", exact: true }).click();
  await page.getByRole("combobox", { name: "Search query" }).fill("rocket");
  await expect(page.getByRole("option", { name: /rocket/i }).first()).toBeVisible();
  const icon = page.locator('[role="option"] img[src="/icon-sets/lucide/rocket.svg"]');
  await icon.scrollIntoViewIfNeeded();
  await expect.poll(() => icon.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
});

test("a starter deck downloads as PowerPoint and opens in the editor", async ({ page, request }) => {
  await page.goto("/decks");
  await expect(page.locator("[data-deck]")).toHaveCount(19);
  await page.locator('[data-deck="startup-pitch"] a').click();
  await expect(page).toHaveURL(/\/decks\/startup-pitch$/);
  const pptx = await request.get((await page.locator("[data-deck-pptx]").getAttribute("href"))!);
  expect(pptx.headers()["content-type"]).toBe("application/vnd.openxmlformats-officedocument.presentationml.presentation");
  expect((await pptx.body()).subarray(0, 2).toString()).toBe("PK");
  await page.locator("[data-deck-editor]").click();
  await expect(page.frameLocator('iframe[title="OPF visual presentation editor"]').locator("#preview")).toContainText("Fresh food", { timeout: 20_000 });
});

test("a deck in another language is one click away and opens in the editor", async ({ page }) => {
  await page.goto("/decks");
  await page.locator('[data-deck="lesson"] a[hreflang="ar"]').click();
  await expect(page).toHaveURL(/\/decks\/lesson-arabic$/);
  await expect(page.locator("[data-deck-languages] a")).toHaveCount(5);
  await page.locator("[data-deck-editor]").click();
  await expect(page.frameLocator('iframe[title="OPF visual presentation editor"]').locator("#preview")).toContainText("المطر", { timeout: 20_000 });
});

test("the layouts start with the most used and are found by what people call them", async ({ page }) => {
  await page.goto("/layouts");
  const cards = page.locator('main a[href^="/layouts/"]');
  await expect(cards.first()).toHaveAttribute("href", "/layouts/timeline");
  for (const [words, layout] of [["thank you", "closing"], ["roadmap", "timeline"], ["Q&A", "faq"], ["references", "list"]]) {
    await page.getByLabel("Find a layout").fill(words);
    await expect(page.locator(`[data-layouts] a[href="/layouts/${layout}"]`).first(), words).toBeVisible();
  }
});

test("a kit hands over a PowerPoint template and a layout its slide", async ({ page, request }) => {
  await page.goto("/kits");
  await expect(page.locator("[data-kit]")).toHaveCount(6);
  for (const link of await page.locator("[data-kit-template]").all()) expect((await request.get((await link.getAttribute("href"))!)).status()).toBe(200);
  await page.goto("/layouts/timeline");
  expect((await request.get((await page.locator("[data-layout-pptx]").getAttribute("href"))!)).status()).toBe(200);
});
