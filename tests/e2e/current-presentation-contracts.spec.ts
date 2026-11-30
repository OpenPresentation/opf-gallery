import { expect, test, type Locator, type Page } from "@playwright/test";
import fontSchemes from "../../data/font-schemes.json";
import themes from "../../data/themes.json";
import colors from "../../data/color-schemes.json";

const getFontSchemeBySlug = (id: string) => [...fontSchemes.items, ...fontSchemes.legacyItems].find(item => ("id" in item ? item.id : item.slug) === id);
import { previewFontReplacement, previewFontStack } from "../../lib/preview-fonts";

async function fontRole(page: Page, node: Locator, selected: string, stack: string, weight: number) {
  await expect(node).toHaveCSS("font-weight", String(weight));
  const actual = await node.evaluate(element => getComputedStyle(element).fontFamily);
  expect(actual.replaceAll('"', "")).toBe(previewFontStack(stack).replaceAll('"', ""));
  const family = previewFontReplacement(selected)?.family;
  if (family) {
    const loaded = await page.evaluate(async ({ family, weight }) => {
      await document.fonts.load(`${weight} 16px "${family}"`);
      await document.fonts.ready;
      return [...document.fonts].some(face => face.family.replaceAll('"', "") === family && face.status === "loaded");
    }, { family, weight });
    expect(loaded, `Pinned ${family} face is actually loadable, not merely named in CSS`).toBe(true);
  }
}

test("homepage commands, six real font specimens and Minimal surfaces agree with current records", async ({ page }, info) => {
  const externalFonts: string[] = [];
  page.on("request", request => {
    if (request.resourceType() === "font" && new URL(request.url()).origin !== new URL(info.project.use.baseURL as string).origin) externalFonts.push(request.url());
  });
  await page.setViewportSize({ width: 1920, height: 1100 });
  await page.goto("/");
  await expect(page.locator("#agents .codeblock")).toContainText("opf convert deck.opf.json deck.pptx");
  for (const id of ["aptos", "tenorite", "seaford", "impact", "calibri", "consolas"]) {
    const card = page.locator(`[data-font-scheme="${id}"]`), scheme = getFontSchemeBySlug(id)!;
    await expect(card.getByRole("link", { name: scheme.name, exact: true })).toHaveAttribute("href", `/font-schemes/${id}`);
    await fontRole(page, card.locator('[data-font-role="heading"]'), scheme.heading, scheme.headingStack, scheme.headingWeight);
    await fontRole(page, card.locator('[data-font-role="body"]'), scheme.body, scheme.bodyStack, scheme.bodyWeight);
  }
  const theme = themes.items.find(item => item.id === "minimal")!;
  const colorsForTheme = colors.items.find(item => item.id === theme.colorScheme)!;
  const palette = { background: colorsForTheme[theme.background.slot as keyof typeof colorsForTheme], text: colorsForTheme.light1 };
  const surfaces = await page.locator(".s-minimal").evaluateAll(nodes => nodes.map(node => ({ background: getComputedStyle(node).backgroundColor, text: getComputedStyle(node).color })));
  expect(surfaces).toHaveLength(4);
  const rgb = (hex: string) => `rgb(${hex.slice(1).match(/../g)!.map(value => parseInt(value, 16)).join(", ")})`;
  for (const surface of surfaces) expect(surface).toEqual({ background: rgb(String(palette.background)), text: rgb(palette.text) });
  await expect(page.locator("#themes")).toContainText("Background: dark2");
  await page.locator("#type").screenshot({ path: info.outputPath("font-specimens-desktop.png") });
  await page.locator("#themes .theme-row").first().screenshot({ path: info.outputPath("minimal-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator("#type").screenshot({ path: info.outputPath("font-specimens-mobile.png") });
  expect(externalFonts).toEqual([]);
});

test("Soft Backdrop preview and copied/API recipe use the same overlay and panel", async ({ page, request, context }, info) => {
  await page.goto("/image-treatments/background-blur");
  await expect(page.getByRole("heading", { name: "Soft Backdrop", exact: true })).toBeVisible();
  const preview = page.getByRole("img", { name: "Soft Backdrop image treatment preview" });
  expect(await preview.locator("div").evaluateAll(nodes => nodes.some(node => getComputedStyle(node).filter.includes("blur(")))).toBe(false);
  await expect(preview.locator(".bg-background\\/40")).toHaveCount(1);
  const response = await request.get("/api/image-treatments.json");
  expect(response.ok()).toBe(true);
  const item = (await response.json()).items.find((item: { slug: string }) => item.slug === "background-blur");
  expect(item.name).toBe("Soft Backdrop");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const copyButton = page.getByRole("button", { name: "Copy OPF config snippet to clipboard" });
  await expect(copyButton).toHaveAttribute("data-copy-ready", "true");
  await copyButton.click();
  const copied = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  const displayed = JSON.parse(await page.locator("#opf-snippet-heading").locator("..").locator("..").locator("pre code").innerText());
  expect(copied).toEqual(displayed);
  const expectedImagePath = "/samples/image-treatment-hero.png";
  expect(item.opfSnippet.assets.hero.src).toBe(`https://opf.gallery${expectedImagePath}`);
  expect(copied.assets.hero.src).toMatch(/^data:image\/png;base64,/);
  const actualSample = await request.get(expectedImagePath);
  expect(actualSample.ok()).toBe(true);
  expect(Buffer.from(copied.assets.hero.src.split(",")[1], "base64")).toEqual(await actualSample.body());
  // The builder documents inline images on detail pages and URL images in the API.
  // Replace only this independently byte-verified transport field; all other values must be exact.
  expect(copied).toEqual({ ...item.opfSnippet, assets: { ...item.opfSnippet.assets, hero: { ...item.opfSnippet.assets.hero, src: copied.assets.hero.src } } });
  expect(item.opfSnippet.slides[0].design).toMatchObject({ contentBox: true, background: { type: "image", overlay: { color: "light1", opacity: 0.4 } } });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await preview.screenshot({ path: info.outputPath("soft-backdrop-mobile.png") });
});

test("language samples apply their actual scheme roles and preserve writing direction", async ({ page }) => {
  for (const id of ["arabic", "japanese"]) {
    await page.goto(`/languages/${id}`);
    const sample = page.locator("aside[data-font-scheme]");
    const scheme = getFontSchemeBySlug((await sample.getAttribute("data-font-scheme"))!)!;
    const heading = sample.locator('[data-font-role="heading"]'), body = sample.locator('[data-font-role="body"]');
    await fontRole(page, heading, scheme.heading, scheme.headingStack, scheme.headingWeight);
    await fontRole(page, body, scheme.body, scheme.bodyStack, scheme.bodyWeight);
    await expect(heading).toHaveAttribute("dir", id === "arabic" ? "rtl" : "ltr");
    await expect(heading).toHaveAttribute("lang", id === "arabic" ? "ar" : "ja");
    await expect(sample).toContainText("Font sample:");
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
