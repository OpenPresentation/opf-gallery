import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
});

test("search contains keyboard focus and Escape from Close restores its opener", async ({ page }) => {
  await page.goto("/layouts");
  const opener = page.getByRole("button", { name: "Search the catalog", exact: true });
  await expect(opener).toHaveAttribute("data-shortcut-ready", "true");
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Search the catalog" });
  const input = dialog.getByRole("combobox", { name: "Search query" });
  const close = dialog.getByRole("button", { name: "Close search" });
  await expect(input).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  // A native modal may hand focus to browser chrome, but never to the page behind it.
  expect(await page.evaluate(() => !document.hasFocus() || !!document.querySelector("dialog:modal")?.contains(document.activeElement))).toBe(true);
  await input.focus();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.locator('header a[href="/"]').first().evaluate((link: HTMLElement) => link.focus());
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  await opener.click();
  await input.fill("two-column");
  await expect(dialog.getByRole("option").first()).toContainText(/two.column/i);
  await input.press("Enter");
  await expect(page).toHaveURL(/\/how-to\/two-column-comparison-layouts$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
