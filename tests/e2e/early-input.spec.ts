import { test, expect, type Page } from "@playwright/test";
import { earlyAndLate, holdIslands, islandHydrated, type EarlyInputCase } from "./helpers/early-input";

// What a visitor types, picks or ticks before an island hydrates must be kept and applied (components/use-early-input.ts):
// the island must end up exactly as if the same input had come after hydration.
const type = (text: string) => (field: import("@playwright/test").Locator) => field.pressSequentially(text, { delay: 20 });
const composition = async (page: Page) => page.locator("summary", { hasText: "How automatic composition differs" }).click();
const compositionBox = (label: string) => (page: Page) => page.locator("label", { hasText: label }).locator('input[type="checkbox"]');

const cases: Record<string, EarlyInputCase> = {
  "layouts search": { path: "/layouts", field: (p) => p.getByRole("searchbox", { name: "Find a layout" }), act: type("chart") },
  "languages search": { path: "/languages", field: (p) => p.locator("#language-search"), act: type("arab") },
  "spec field search": { path: "/spec", field: (p) => p.getByRole("searchbox", { name: "Find a field" }), act: type("font") },
  "spec schema select": { path: "/spec", field: (p) => p.getByRole("combobox", { name: "Schema" }), act: (f) => f.selectOption({ index: 2 }).then(() => {}) },
  "social handle": { path: "/socials/linkedin", field: (p) => p.locator("#linkedin-handle-input"), act: async (f) => { await f.fill(""); await f.pressSequentially("acme", { delay: 20 }); } },
  "icons search": { path: "/icons", field: (p) => p.locator("[data-icon-search]"), act: type("rocket") },
  "shapes search": { path: "/shapes", field: (p) => p.locator("[data-shape-search]"), act: type("arrow") },
  "layout regions toggle": { path: "/layouts/cover", field: (p) => p.locator("label", { hasText: "Show regions" }).locator('input[type="checkbox"]'), act: (f) => f.check() },
  "composition arrangement (client:visible)": { path: "/layouts/cover", open: composition, field: (p) => p.getByRole("combobox", { name: "Arrangement" }), act: (f) => f.selectOption("grid").then(() => {}) },
  "composition block count (client:visible)": { path: "/layouts/cover", open: composition, field: (p) => p.getByRole("combobox", { name: "Content blocks" }), act: (f) => f.selectOption("5").then(() => {}) },
  "composition portrait (client:visible)": { path: "/layouts/cover", open: composition, field: compositionBox("Portrait canvas"), act: (f) => f.check() },
  "composition wider first track (client:visible)": { path: "/layouts/cover", open: composition, field: compositionBox("Wider first track"), act: (f) => f.check() },
  "composition grouped details (client:visible)": { path: "/layouts/cover", open: composition, field: compositionBox("Group supporting details"), act: (f) => f.check() },
};

for (const [name, c] of Object.entries(cases)) {
  test(`${name}: input made before hydration is kept and applied`, async ({ browser, baseURL }) => {
    const { early, late } = await earlyAndLate(browser, baseURL, c);
    expect(late.value, "the interaction changed the field").not.toBe("");
    expect(early.value, "the field keeps the visitor's input").toBe(late.value);
    expect(early.island, "the island shows the result of that input").toBe(late.island);
  });
}

// Site search lives in a closed dialog: before hydration its opener and Ctrl+K do nothing (there is no field to type
// into yet). Neither may leave a broken state: once hydrated, the opener works and typing searches.
test("site search: an opener click before hydration leaves search working afterwards", async ({ page }) => {
  const hold = await holdIslands(page);
  await page.goto("/layouts", { waitUntil: "domcontentloaded" });
  const opener = page.getByRole("button", { name: "Search the catalog", exact: true });
  await opener.click();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search the catalog" });
  await expect(dialog).toBeHidden();
  hold.release();
  await expect(page.locator('button.search[data-shortcut-ready="true"]')).toBeAttached({ timeout: 30_000 });
  await opener.click();
  const query = dialog.getByRole("combobox", { name: "Search query" });
  await expect(query).toBeFocused();
  await query.pressSequentially("two-column", { delay: 20 });
  await expect(dialog.getByRole("option").first()).toContainText(/two.column/i);
});

// The editor entry hands the requested deck to the editor once its island hydrates. A visitor who already edited the
// editor's starting deck keeps that work: the editor refuses to replace it, and the page says the deck was not opened.
test("editor entry: edits made before hydration are kept, and the page says the requested deck was not opened", async ({ page }) => {
  test.setTimeout(90_000);
  const hold = await holdIslands(page);
  await page.goto(`/editor?config=${encodeURIComponent("layouts:cover")}`, { waitUntil: "domcontentloaded" });
  const frame = page.frameLocator('iframe[title="OPF visual presentation editor"]');
  const title = frame.locator('#preview [data-canvas-target][data-opf-path="slides.0.title"]');
  await expect(title).toBeVisible({ timeout: 30_000 });
  await title.click();
  await page.keyboard.type("ZZQ");
  await expect(frame.locator("#preview")).toContainText("ZZQ");
  hold.release();
  await expect(page.getByRole("status")).toHaveText("The presentation could not be opened. Reload the editor and try again.", { timeout: 30_000 });
  await expect(frame.locator("#preview")).toContainText("ZZQ");
});

// Without an early edit, the requested deck opens (the control for the test above).
test("editor entry: the requested deck opens when nothing was edited first", async ({ page }) => {
  await page.goto(`/editor?config=${encodeURIComponent("layouts:cover")}`);
  const frame = page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(frame.locator("#preview")).toContainText("Cover", { timeout: 30_000 });
  await expect(page.getByRole("status")).toHaveCount(0);
  await islandHydrated(page.locator('iframe[title="OPF visual presentation editor"]'));
});
