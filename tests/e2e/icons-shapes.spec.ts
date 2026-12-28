import { test, expect, type Page } from "@playwright/test";
import { catalogIndexes } from "@openpresentation/gallery";
import { validate } from "@openpresentation/opf";
import { PREVIEW_PER_SET } from "../../src/page-parts/icons";
import { holdIslands } from "./helpers/early-input";

const totalIcons = catalogIndexes.iconSets.records.reduce((sum, set) => sum + Number(set.icons ?? 0), 0).toLocaleString("en-US");
const setCount = catalogIndexes.iconSets.records.length;
const previewIcons = setCount * PREVIEW_PER_SET;
const lucideIcons = Number(catalogIndexes.iconSets.records.find((set) => set.id === "lucide")!.icons).toLocaleString("en-US");

// The browsers are React islands: an interaction that lands before hydration reaches server HTML with no handler. Each
// flow waits for the island's ready marker first (as the copy, search and editor buttons do).
const iconsReady = (page: Page) => expect(page.locator("[data-icon-search]")).toHaveAttribute("data-icons-ready", "true");
const shapesReady = (page: Page) => expect(page.locator("[data-shape-search]")).toHaveAttribute("data-shapes-ready", "true");

// These flows use the normal production build and the browser's actual clipboard.
test("icons stay idle until search focus, then show real loading and all results", async ({ page }) => {
  const requests: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/icon-sets/*.json", async (route) => { requests.push(route.request().url()); await gate; await route.continue(); });
  await page.goto("/icons");
  await iconsReady(page);
  await expect(page.locator("[data-icon-count]")).toContainText("Search to browse every icon");
  await expect(page.locator("[data-icon-grid] button")).toHaveCount(previewIcons);
  expect(requests).toEqual([]);
  try {
    await page.getByRole("searchbox", { name: "Search icons by name or tag" }).focus();
    await expect.poll(() => requests.length).toBe(setCount);
    await expect(page.locator("[data-icon-count]")).toHaveText("Loading the icons…");
  } finally { release(); }
  await expect(page.locator("[data-icon-count]")).toContainText(`${totalIcons} icons`);
  await expect(page.locator("[data-icon-grid] button")).toHaveCount(240);
});

test("icon search matches keywords in every set and copies the exact reference by keyboard", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/icons");
  await iconsReady(page);
  await page.locator("[data-icon-search]").fill("launch");
  await expect(page.locator('[data-icon="lucide:rocket"]')).toBeVisible();
  await expect(page.locator('[data-icon="tabler:rocket"]')).toBeVisible();
  const icon = page.getByRole("button", { name: "Copy lucide:rocket", exact: true });
  await icon.focus();
  await page.keyboard.press("Enter");
  await expect(icon).toContainText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("lucide:rocket");
});

test("set pagination reveals later icons and search resets the page size", async ({ page }) => {
  await page.goto("/icons/lucide");
  await iconsReady(page);
  await expect(page.locator("[data-icon-count]")).toContainText(`${lucideIcons} icons`);
  await expect(page.locator("[data-icon-grid] button")).toHaveCount(240);
  await page.getByRole("button", { name: /^Show more/ }).click();
  await expect(page.locator("[data-icon-grid] button")).toHaveCount(720);
  await page.locator("[data-icon-search]").fill("shield check");
  await expect(page.locator('[data-icon="lucide:shield-check"]')).toBeVisible();
  await page.locator("[data-icon-search]").fill("");
  await expect(page.locator("[data-icon-grid] button")).toHaveCount(240);
  await expect(page.getByRole("heading", { name: "License" })).toBeVisible();
});

// A visitor can focus the search field before the island hydrates; the icons must still load, without a second focus.
test("a search field focused before hydration still loads the icons", async ({ page }) => {
  const requests: string[] = [];
  const hold = await holdIslands(page);
  await page.route("**/icon-sets/*.json", (route) => { requests.push(route.request().url()); return route.fulfill({ status: 503, body: "Unavailable" }); });
  await page.goto("/icons", { waitUntil: "domcontentloaded" });
  await page.locator("[data-icon-search]").focus();
  hold.release();
  await iconsReady(page);
  await expect(page.locator("[data-icon-search]")).toBeFocused();
  await expect.poll(() => requests.length).toBe(setCount);
  await expect(page.locator("[data-icon-count]")).toHaveText("The icon files could not be loaded. Reload the page to try again.");
});

test("failed icon requests leave a clear error and usable preview tiles", async ({ page }) => {
  await page.route("**/icon-sets/*.json", (route) => route.fulfill({ status: 503, body: "Unavailable" }));
  await page.goto("/icons");
  await iconsReady(page);
  await page.locator("[data-icon-search]").focus();
  await expect(page.locator("[data-icon-count]")).toHaveText("The icon files could not be loaded. Reload the page to try again.");
  await expect(page.locator("[data-icon-grid] button")).toHaveCount(previewIcons);
  await expect(page.locator("[data-icon-count]")).not.toContainText("Loading");
});

for (const route of ["/icons/lucide", "/icons/tabler", "/shapes/wedgeRectCallout"]) {
  test(`the copied portable OPF from ${route} validates without host catalogs`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(route);
    const copyButton = page.getByRole("button", { name: "Copy OPF config snippet to clipboard", exact: true });
    await expect(copyButton).toHaveAttribute("data-copy-ready", "true");
    await copyButton.click();
    const document = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
    expect(validate(document).findings.filter((finding) => finding.severity === "error" || finding.severity === "warning")).toEqual([]);
    if (route.startsWith("/icons/")) {
      const id = route.split("/").pop()!;
      expect(Object.keys(document.catalogs.default.iconSets[id].icons).sort()).toEqual(["rocket", "shield-check", "users"]);
    } else expect(document.slides[0].blocks[0].shape).toBe("wedgeRectCallout");
  });
}

test("shape search finds common words and opens the engine-derived adjustment reference", async ({ page }) => {
  await page.goto("/shapes");
  await shapesReady(page);
  await expect(page.locator("a[data-shape]")).toHaveCount(187);
  await page.getByRole("searchbox", { name: "Search shapes by name or word" }).fill("speech bubble");
  const callout = page.locator('a[data-shape="wedgeRectCallout"]');
  await callout.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/shapes\/wedgeRectCallout$/);
  await expect(page.locator('[data-shape-preview="wedgeRectCallout"] svg')).toBeVisible();
  await expect(page.locator("[data-shape-adjust] tbody tr")).toHaveCount(2);
});

test("global keyboard search discovers new shape detail pages", async ({ page }) => {
  await page.goto("/icons");
  // The shortcut listener attaches on hydration; a key pressed earlier is lost.
  await expect(page.locator('button.search[data-shortcut-ready="true"]')).toBeAttached();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search the catalog" });
  const query = dialog.getByRole("combobox", { name: "Search query" });
  await expect(query).toBeFocused();
  await query.fill("wedgeRectCallout");
  await expect(dialog.getByRole("option").first()).toContainText("Wedge rect callout");
  await query.press("Enter");
  await expect(page).toHaveURL(/\/shapes\/wedgeRectCallout$/);
});

for (const width of [320, 390]) {
  test.describe(`browser references at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: true });
    for (const route of ["/icons", "/icons/lucide", "/shapes", "/shapes/wedgeRectCallout", "/how-to/use-icons-and-shapes-in-opf"]) {
      test(`${route} fits and keeps its primary control usable`, async ({ page }) => {
        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const control = page.locator("[data-icon-search], [data-shape-search], [data-shape-preview], article").first();
        await expect(control).toBeVisible();
        if (route === "/icons" || route === "/shapes") expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      });
    }
  });
}
