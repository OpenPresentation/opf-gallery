import { expect, test } from "@playwright/test";

for (const [path, html] of [
  ["/languages/armenian.json", "/languages/armenian"],
  ["/languages/index.json", "/languages"],
  ["/chart-types/column.json", "/charts/column"],
  ["/color-schemes/black-and-white.json", "/colors/black-and-white"],
  ["/registry/narratives/problem-solution.json", "/narratives/problem-solution"],
  ["/api/languages.json", "/languages"],
  ["/api/backgrounds.json", "/backgrounds"],
]) {
  test(`${path} identifies its HTML search destination`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers().link).toContain(`<https://opf.gallery${html}>; rel="canonical"`);
    expect(response.headers()["content-type"]).toContain("application/json");
    expect(response.headers()["x-robots-tag"] ?? "").not.toContain("noindex");
    await response.json();
    expect((await request.get(html)).status()).toBe(200);
  });
}

test("negotiated JSON preserves canonical, CORS and Vary headers", async ({ request }) => {
  const response = await request.get("/chart-types/column", { headers: { Accept: "application/json" } });
  expect(response.headers().link).toContain('<https://opf.gallery/charts/column>; rel="canonical"');
  expect(response.headers().vary).toContain("Accept");
  expect(response.headers()["access-control-allow-origin"]).toBe("*");
  expect(response.headers()["content-type"]).toContain("application/json");
});

test("API alternate discovery links remain available", async ({ request }) => {
  const response = await request.get("/api/languages.json");
  expect(response.headers().link).toContain('<https://opf.gallery/languages/index.json>; rel="alternate"');
});
