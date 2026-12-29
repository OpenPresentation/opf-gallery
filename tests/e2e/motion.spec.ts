import { expect, test } from "@playwright/test";
import { validate } from "@openpresentation/opf";

test("motion graphics can be searched, and a clip follows the background color", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/motion");
  await expect(page.locator("[data-motion-ready]")).toBeVisible();
  await expect(page.locator("[data-motion]")).toHaveCount(30);
  await page.locator("[data-motion-search]").fill("energy");
  await expect(page.locator('[data-motion="wind-turbine"]')).toBeVisible();
  await expect(page.locator('[data-motion="growth"]')).toHaveCount(0);
  await page.locator('[data-motion="wind-turbine"] a').last().click();
  await expect(page).toHaveURL(/\/motion\/wind-turbine$/);
  await expect(page.locator("[data-motion-ready]")).toBeVisible();
  const video = page.locator("main video");
  await expect(video).toHaveAttribute("src", /\/wind-turbine\.[0-9a-f]{12}\.mp4$/);
  await page.getByText("Dark", { exact: true }).click();
  await expect(video).toHaveAttribute("src", /\/wind-turbine-dark\.[0-9a-f]{12}\.mp4$/);
  await page.getByRole("button", { name: "Copy OPF config snippet to clipboard" }).click();
  const deck = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(validate(deck).valid).toBe(true);
  expect(deck.design).toEqual({ colorScheme: "studio", variant: "dark2" });
  expect(deck.assets["wind-turbine"].src).toBe(await video.getAttribute("src"));
});

test("motion pages fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/motion", "/motion/dot-globe"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
  }
});
