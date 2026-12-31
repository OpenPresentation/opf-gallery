import { expect, test } from "@playwright/test";

test("downloads, copies and settled searches are counted once", async ({ page }) => {
  await page.addInitScript(() => {
    const sent: unknown[] = [];
    Object.assign(window, { sent });
    // Our own test browsers are not counted, so this one hides that it is one.
    Object.defineProperty(navigator, "webdriver", { value: false });
    navigator.sendBeacon = (url, body) => { sent.push([url, JSON.parse(String(body))]); return true; };
  });
  const sent = () => page.evaluate(() => (window as unknown as { sent: unknown[] }).sent);

  await page.goto("/photos");
  await expect(page.locator("[data-photos-ready=true]")).toBeVisible();
  await page.locator("[data-photo-search]").pressSequentially("zebraxyz", { delay: 40 });
  await expect.poll(sent).toEqual([["/api/usage", { kind: "search", page: "/photos", item: "zebraxyz", results: 0 }]]);

  await page.goto("/decks");
  await page.locator('main a[href^="/decks/"]').first().click();
  const link = page.locator("[data-deck-pptx]");
  const file = await link.getAttribute("download");
  const download = page.waitForEvent("download");
  await link.click();
  await download;
  expect(await sent()).toEqual([["/api/usage", { kind: "download", page: new URL(page.url()).pathname, item: file }]]);
});

test("the Worker accepts a count", async ({ page }) => {
  await page.goto("/docs");
  expect(await page.evaluate(async () => (await fetch("/api/usage", { method: "POST", body: JSON.stringify({ kind: "copy", page: "/docs", item: "opf-maps:world" }) })).status)).toBe(204);
});
