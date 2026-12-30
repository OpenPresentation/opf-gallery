import { expect, test } from "@playwright/test";

test("the gallery loads Figtree headings and Inter body text from local files", async ({ page }) => {
  const fonts = new Set<string>();
  page.on("response", response => {
    if (response.request().resourceType() === "font" && response.ok()) fonts.add(response.url());
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".intro h1")).toHaveCSS("font-family", /^"?Figtree"?,/i);
  await expect(page.locator(".intro > p").first()).toHaveCSS("font-family", /^"?Inter"?,/i);
  await expect(page.locator("#layouts h2")).toHaveCSS("font-family", /^"?Figtree"?/i);
  await expect(page.locator(".cover strong")).toHaveCSS("font-family", /fraunces/i);
  const origin = new URL(page.url()).origin;
  for (const family of ["figtree", "inter"]) {
    const preload = page.locator(`link[rel="preload"][as="font"][href*="${family}-latin-"]`);
    const href = new URL((await preload.getAttribute("href"))!, origin);
    expect(href.origin).toBe(origin);
    expect(fonts.has(href.href)).toBe(true);
  }
  expect([...fonts].some(url => url.includes("inter-tight"))).toBe(false);

  for (const width of [320, 390, 821, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const lines = await page.locator(".intro h1").evaluate(el =>
      el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    expect(Math.round(lines), `headline at ${width}px`).toBeLessThanOrEqual(3);
  }
});

test("gallery pages and guides use the same headline and body families", async ({ page }) => {
  for (const route of ["/layouts", "/layouts/timeline", "/docs", "/how-to/type-hierarchy-sizing-presentations"]) {
    await page.goto(route);
    await expect(page.locator("main h1").first()).toHaveCSS("font-family", /^"?Figtree"?/i);
    await expect(page.locator("main h2").first()).toHaveCSS("font-family", /^"?Figtree"?/i);
    await expect(page.locator("main p").first()).toHaveCSS("font-family", /^"?Inter"?,/i);
  }
});
