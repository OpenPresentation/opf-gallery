import { expect, test } from "@playwright/test";

// RR-41: pages for the catalog-only narratives, the real audiences and the purposes.
test("purposes index lists every purpose card with editor links", async ({ page }) => {
  const response = await page.goto("/purposes");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Decide What the Deck Is For");
  await expect(page.locator('a[href^="/purposes/"]')).toHaveCount(9);
  await expect(page.locator('a[href="/editor?config=purposes%3Adecide"]')).toHaveCount(1);
});

test("a purpose page shows outcome, criteria, links and the OPF snippet", async ({ page }) => {
  const response = await page.goto("/purposes/decide");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Drive a Decision");
  await expect(page.getByRole("heading", { name: "Success Criteria" })).toBeVisible();
  await expect(page.locator('a[href="/narratives/scqa"]')).toBeVisible();
  await expect(page.locator('a[href="/tones/formal"]')).toBeVisible();
  await expect(page.locator("body")).toContainText('"purpose": "decide"');
});

test("browsers get the purposes page and JSON requests keep the record", async ({ page, request }) => {
  const html = await request.get("/purposes", { headers: { accept: "text/html" } });
  expect(html.status()).toBe(200);
  expect(html.headers()["content-type"]).toContain("text/html");
  const json = await request.get("/purposes", { headers: { accept: "application/json" } });
  expect(json.headers()["content-type"]).toContain("json");
  expect((await json.json()).kind).toBe("purposes");
  const record = await request.get("/purposes/decide.json");
  expect((await record.json()).id).toBe("decide");
  await page.goto("/purposes/decide");
  expect(new URL(page.url()).pathname).toBe("/purposes/decide");
});

test("a catalog-only narrative gets the full narrative page", async ({ page }) => {
  const response = await page.goto("/narratives/qbr");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Quarterly Business Review");
  await expect(page.getByRole("heading", { name: "Beat Diagram" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Beat-by-Beat Guide" })).toBeVisible();
  await expect(page.locator("body")).toContainText('"narrative": "qbr"');
});

test("the narratives index lists all narratives", async ({ page }) => {
  await page.goto("/narratives");
  await expect(page.locator('a[href^="/narratives/"]:has-text("View full detail page")')).toHaveCount(50);
});

test("the new audiences have pages", async ({ page }) => {
  for (const [id, name] of [["candidates", "Candidates"], ["engineering-team", "Engineering Team"]]) {
    const response = await page.goto(`/audiences/${id}`);
    expect(response?.status(), id).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(page.locator("body")).toContainText(`"audience": [`);
  }
  await page.goto("/audiences");
  await expect(page.locator('a[href="/audiences/candidates"]')).toBeVisible();
  await expect(page.locator('a[href="/audiences/engineering-team"]')).toBeVisible();
});
