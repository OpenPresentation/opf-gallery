import { expect, test } from "@playwright/test";

// The content of every page template is as wide as the header and the footer.
const pages = [
  "/audiences", "/audiences/board", "/backgrounds", "/backgrounds/solid-color", "/backgrounds/far-hills", "/blocks", "/blocks/pitch-deck-intro",
  "/charts", "/charts/bar", "/collection", "/decks", "/decks/startup-pitch", "/kits", "/infographics", "/maps/opf-maps/us-states", "/icons/lucide/rocket", "/colors", "/colors/bold-red", "/diagrams", "/diagrams/flowchart", "/docs", "/docs/api",
  "/font-schemes", "/font-schemes/consolas", "/graphics", "/graphics/disc-peak", "/motion", "/motion/growth", "/headers-footers", "/headers-footers/slide-number-only",
  "/how-to", "/how-to/use-icons-and-shapes-in-opf", "/icons", "/icons/lucide", "/image-treatments", "/image-treatments/full-bleed",
  "/languages", "/languages/afrikaans", "/layouts", "/layouts/cover", "/narratives", "/narratives/problem-solution", "/photos",
  "/purposes", "/purposes/inform", "/saved", "/shapes", "/shapes/line", "/socials", "/socials/linkedin", "/themes", "/themes/studio",
  "/tones", "/tones/formal", "/maps", "/maps/opf-maps", "/flags", "/flags/circle-flags", "/logos", "/illustrations", "/stickers",
];

for (const width of [1440, 390]) {
  test(`page content is as wide as the header at ${width}px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 900 });
    for (const path of pages) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const [header, footer, content] = await page.evaluate(() => {
        const inner = (element: Element) => {
          const box = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return [Math.round(box.left + parseFloat(style.paddingLeft)), Math.round(box.right - parseFloat(style.paddingRight))];
        };
        const main = document.querySelector("main")!;
        const title = main.querySelector("h1")!;
        // The block of the page that holds the title: a child of .wrap, or .wrap itself.
        let intro: Element = title;
        while (!intro.classList.contains("wrap") && !intro.parentElement!.classList.contains("wrap")) intro = intro.parentElement!;
        return [document.querySelector(".header > .wrap")!, document.querySelector(".foot .wrap")!, intro].map(inner);
      });
      const capped = await page.locator("main h1, main h1 ~ p").evaluateAll((items) => items.filter((item) => getComputedStyle(item).maxWidth !== "none").length);
      expect(capped, path).toBe(0);
      expect(footer, path).toEqual(header);
      expect(content, path).toEqual(header);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
    }
  });
}
