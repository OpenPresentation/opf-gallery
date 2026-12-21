import { expect, test } from "@playwright/test";

test("the gallery links its logo, sharing image and install icons", async ({ page, request }) => {
  await page.goto("/");
  const logo = page.locator(".wordmark img");
  await expect(logo).toHaveCount(2);
  for (const image of await logo.all()) {
    await expect(image).toHaveAttribute("alt", "OPF.gallery");
    await image.evaluate((img: HTMLImageElement) => img.decode());
  }
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://opf.gallery/brand/social.png");
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", "/favicon.svg");
  await expect(page.locator('link[rel="apple-touch-icon"][sizes="180x180"]')).toHaveAttribute("href", "/apple-touch-icon.png");

  const manifestUrl = await page.locator('link[rel="manifest"]').getAttribute("href");
  const response = await request.get(manifestUrl!);
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.name).toBe("OPF.gallery");
  for (const purpose of ["any", "maskable"]) {
    for (const size of [192, 512]) {
      const icon = manifest.icons.find((entry: { purpose: string; sizes: string }) =>
        entry.purpose === purpose && entry.sizes === `${size}x${size}`);
      const dimensions = await page.evaluate(async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }, icon.src);
      expect(dimensions).toEqual([size, size]);
    }
  }
});
