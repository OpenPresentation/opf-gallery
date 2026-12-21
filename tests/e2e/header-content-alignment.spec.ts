import { expect, test, type Page } from "@playwright/test";

// The site header and every page share one container (`.wrap`: max width 1280px plus a responsive gutter),
// so the header logo lines up with the page content and the right-hand header buttons with its right edge.
const routes = ["/", "/charts", "/charts/bar", "/layouts", "/layouts/three-column", "/font-schemes", "/docs"];
const widths = [375, 1280, 1920];

async function fits(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
}

for (const width of widths) {
  for (const route of routes) {
    test(`header and content align at ${width}px on ${route}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);

      const logo = await page.locator("header .wordmark").first().boundingBox();
      const heading = await page.locator("main h1").first().boundingBox();
      expect(logo).not.toBeNull();
      expect(heading).not.toBeNull();
      expect(Math.abs(logo!.x - heading!.x), "logo left vs first heading left").toBeLessThanOrEqual(1);

      // Right edge: the content container's inner right edge equals the header's right-hand controls.
      const right = await page.evaluate(() => {
        const wrap = document.querySelector("main .wrap") as HTMLElement | null;
        const controls = document.querySelector("header .header-right")?.getBoundingClientRect();
        if (!wrap || !controls) return null;
        const rect = wrap.getBoundingClientRect();
        const gutter = parseFloat(getComputedStyle(wrap).paddingRight);
        return { content: rect.right - gutter, controls: controls.right };
      });
      expect(right).not.toBeNull();
      expect(Math.abs(right!.content - right!.controls), "content right vs header controls right").toBeLessThanOrEqual(1);

      expect(await fits(page), "no horizontal scroll").toBe(true);
    });
  }

  test(`editor bar aligns with the shared container at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    expect((await page.goto("/editor"))?.status()).toBe(200);
    const logo = await page.getByRole("link", { name: "OPF.gallery", exact: true }).boundingBox();
    const gutter = width <= 720 ? 20 : 32;
    const expected = Math.max(0, (width - 1280) / 2) + gutter;
    expect(Math.abs(logo!.x - expected)).toBeLessThanOrEqual(1);
    expect(await fits(page), "no horizontal scroll").toBe(true);
  });
}
