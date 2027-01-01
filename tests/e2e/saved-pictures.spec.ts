import { expect, test } from "@playwright/test";

test("a visitor saves pictures in the browser, sees them together and removes one", async ({ page }) => {
  await page.goto("/saved");
  await expect(page.getByText("Nothing saved yet.")).toBeVisible();
  for (const path of ["/photos/coffee-meeting", "/icons/lucide/rocket"]) {
    await page.goto(path);
    const save = page.locator("[data-save-picture] button");
    // The button works once its island has loaded.
    await expect(async () => {
      if ((await save.getAttribute("aria-pressed")) !== "true") await save.click();
      await expect(save).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
    }).toPass();
  }
  await page.getByRole("link", { name: "See all 2" }).click();
  await expect(page).toHaveURL(/\/saved$/);
  await expect(page.locator("[data-saved]")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Rocket", exact: true })).toHaveAttribute("href", "/icons/lucide/rocket");
  await page.getByRole("button", { name: "Remove Rocket" }).click();
  await expect(page.locator("[data-saved]")).toHaveCount(1);
  await page.reload();
  await expect(page.locator('[data-saved="unsplash:coffee-meeting"] img')).toBeVisible();
});
