import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
});

test("collapsed narrative details do not receive keyboard focus and expanded actions remain usable", async ({ page }) => {
  await page.goto("/narratives");
  const buttons = page.locator('button[aria-controls^="narrative-panel-"]');
  const second = buttons.nth(1), third = buttons.nth(2);
  await expect(second).toHaveAttribute("aria-expanded", "false");
  await second.focus();
  await page.keyboard.press("Tab");
  await expect(third).toBeFocused();
  await second.focus();
  await page.keyboard.press("Enter");
  await expect(second).toHaveAttribute("aria-expanded", "true");
  const panel = page.locator("#narrative-panel-1");
  const detail = panel.getByRole("link", { name: "View full detail page" });
  await expect(detail).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(detail).toBeFocused();
  await second.focus();
  await page.keyboard.press("Enter");
  await expect(second).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Tab");
  await expect(third).toBeFocused();
});
