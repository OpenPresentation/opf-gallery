import { expect, test } from "@playwright/test";

// Owner decision 2026-09-30: no public support or progress status on opf.gallery.
const routes = [
  "/charts", "/charts/bar", "/layouts", "/layouts/three-column", "/font-schemes", "/themes",
  "/colors", "/audiences", "/audiences/candidates", "/tones", "/purposes", "/purposes/decide", "/narratives", "/narratives/qbr", "/languages", "/backgrounds", "/blocks",
  "/headers-footers", "/image-treatments", "/socials", "/docs",
];
const forbidden = /Measured support|Perfect in preview and PowerPoint|Carried into PowerPoint export|supportStatus|support-status|measured parity|extension pending|not (yet )?measured|\bFF-\d+\b|OPF extension|OPF native|Native OPF|Composed OPF|\d+ native, \d+ extension/i;

for (const route of routes) {
  test(`${route} shows no support status`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(forbidden);
    await expect(page.locator("#support-status, [data-support], [aria-label*='support status' i]")).toHaveCount(0);
  });
}
