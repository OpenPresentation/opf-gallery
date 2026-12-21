import { expect, test } from "@playwright/test";

for (const javaScriptEnabled of [true, false]) {
  test.describe(`Narrative disclosures with JavaScript ${javaScriptEnabled ? "enabled" : "disabled"}`, () => {
    test.use({ javaScriptEnabled });

    test("only the open story exposes its actions and outline to keyboard users", async ({ page }) => {
      await page.goto("/narratives");
      const stories = page.locator('details[name="narrative"]');
      const second = stories.nth(1).locator("summary");
      const third = stories.nth(2).locator("summary");
      const detail = stories.nth(1).getByRole("link", { name: "View full detail page" });
      await expect(stories.first()).toHaveAttribute("open", "");
      await expect(detail).toBeHidden();
      await second.focus();
      await page.keyboard.press("Tab");
      await expect(third).toBeFocused();
      await second.press("Enter");
      await expect(stories.first()).not.toHaveAttribute("open", "");
      await expect(detail).toBeVisible();
      await expect(stories.nth(1).getByRole("list")).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(detail).toBeFocused();
      await second.press("Enter");
      await expect(detail).toBeHidden();
      await page.keyboard.press("Tab");
      await expect(third).toBeFocused();
    });
  });
}

test("long narrative summaries wrap at double text size on narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/narratives");
  await page.addStyleTag({ content: "html { font-size: 32px !important }" });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
