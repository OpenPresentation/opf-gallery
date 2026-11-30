import { expect, test } from "@playwright/test";

for (const pathname of ["/colors", "/backgrounds", "/narratives"]) {
  test(`${pathname} declares its own canonical in HTTP HTML`, async ({ request }) => {
    const response = await request.get(pathname);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<link rel="canonical" href="https://opf.gallery${pathname}"`);
    expect(html).toMatch(/<h1[ >]/);
    expect(html).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
    expect(response.headers()["x-robots-tag"] ?? "").not.toMatch(/noindex/);
  });
}

test("sitemap advertises canonical pages while legacy aliases still redirect", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const xml = await response.text();
  expect(xml).not.toMatch(/<loc>https:\/\/opf\.gallery\/(color-schemes|typography)(\/|<)/);
  for (const pathname of ["/colors", "/font-schemes", "/backgrounds", "/narratives"]) {
    expect(xml).toContain(`<loc>https://opf.gallery${pathname}</loc>`);
  }
  for (const [alias, destination] of [["/color-schemes", "/colors"], ["/typography", "/font-schemes"]]) {
    const redirect = await request.get(alias, { maxRedirects: 0 });
    expect([307, 308]).toContain(redirect.status());
    expect(redirect.headers().location).toBe(destination);
  }
});
