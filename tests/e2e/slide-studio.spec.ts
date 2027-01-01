import { expect, test } from "@playwright/test";

for (const width of [320, 1280]) {
  test(`Slide design choices update independently at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator("astro-island").filter({ has: page.locator(".studio") })).not.toHaveAttribute("ssr", "");
    const cover = page.locator(".cover");
    const title = cover.locator("strong");
    const selection = page.getByRole("group", { name: "Slide design" });
    await cover.scrollIntoViewIfNeeded();
    const initial = await cover.boundingBox();
    await expect(cover).toBeInViewport({ ratio: 1 });
    await expect(cover).toHaveCSS("background-color", "rgb(238, 232, 223)");
    await selection.getByLabel("Theme").selectOption("Dark");
    await expect(cover).toHaveCSS("background-color", "rgb(32, 59, 53)");
    await selection.getByLabel("Palette").selectOption("Cool Horizon");
    await expect(cover).toHaveCSS("background-color", "rgb(35, 54, 87)");
    const font = await title.evaluate(el => getComputedStyle(el).fontFamily);
    await selection.getByLabel("Type").selectOption("Sans");
    await expect(title).not.toHaveCSS("font-family", font);
    await selection.getByLabel("Type").press("Tab");
    await expect(selection.getByLabel("Layout")).toBeFocused();
    await selection.getByLabel("Layout").selectOption("Stacked");
    await expect(selection.getByLabel("Layout")).toBeFocused();
    await expect(cover).toHaveAttribute("data-layout", "Stacked");
    await expect(title).toHaveText("Form in motion");
    await expect(page.locator(".cover-caption")).toHaveText("Form in motion · Dark · Cool Horizon · Sans · Stacked");
    expect(await cover.boundingBox()).toEqual(initial);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`Browse menu groups the destinations and restores keyboard focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    const opener = page.getByRole("button", { name: "Browse catalog" });
    const menu = page.locator("#site-navigation-menu");
    await expect(page.locator("button.search")).toHaveAttribute("data-shortcut-ready", "true");
    await opener.press("Enter");
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await expect(menu.getByRole("link")).toHaveCount(width === 320 ? 29 : 28);
    await page.keyboard.press("Tab");
    await expect(menu.getByRole("link", { name: width === 320 ? "Decks" : "Photos" }).first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test("All layout samples switch between the generated preview and the matching regions", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("checkbox", { name: "Show wireframes" });
  await toggle.check();
  await expect(page.locator("#layouts .diagram:has(.region:visible)")).toHaveCount(12);
  await expect(page.locator("#layouts .diagram img:visible")).toHaveCount(0);
  await toggle.uncheck();
  await expect(page.locator("#layouts .diagram img:visible")).toHaveCount(12);
});

test("the homepage leads with search and the stock galleries", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The source code of great slides.");
  await expect(page.locator(".relief li")).toHaveCount(4);
  for (const href of await page.locator(".piece").evaluateAll(links => links.map(link => link.getAttribute("href")!.split("#")[0]))) {
    expect((await page.request.get(href)).status(), href).toBe(200);
  }
  await expect(page.locator("#stock .stock-tile")).toHaveCount(10);
  for (const href of await page.locator("#stock .stock-tile, #jobs .cat-cell").evaluateAll(links => links.map(link => link.getAttribute("href")!.split("#")[0]))) {
    expect((await page.request.get(href)).status(), href).toBe(200);
  }
  await expect(page.locator("button.search")).toHaveAttribute("data-shortcut-ready", "true");
  await page.getByRole("button", { name: "Search the library" }).click();
  const query = page.getByRole("combobox", { name: "Search query" }).or(page.getByLabel("Search query"));
  await query.first().fill("sales regions");
  await page.getByRole("option", { name: /Sales regions/ }).first().getByRole("button").click();
  await expect(page).toHaveURL(/\/maps\/opf-maps\/sales-regions$/);
});

test("the homepage opens the timeline offered to developers as an editable slide", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Browse layouts" })).toHaveAttribute("href", "/layouts");
  const path = "/registry/layouts/timeline.json";
  await expect(page.locator("#agents .codeblock")).toContainText(path);
  const record = await (await request.get(path)).json();
  const slide = JSON.parse(record.opf[0].source).slides[0];
  expect(slide.layout).toBe("timeline");
  await page.getByRole("link", { name: "Edit a timeline" }).click();
  const frame = page.frameLocator('iframe[title="OPF visual presentation editor"]');
  const title = frame.locator('#preview [data-canvas-target][data-opf-path="slides.0.title"]');
  await expect(title).toContainText(slide.title, { timeout: 20_000 });
  await title.click();
  await page.keyboard.type("Roadmap");
  await expect(frame.locator("#preview")).toContainText("Roadmap");
});
