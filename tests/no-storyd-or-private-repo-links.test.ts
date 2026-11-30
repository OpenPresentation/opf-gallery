import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import HomePage from "@/src/pages/index.astro";
import ThemeDetailPage from "@/src/pages/themes/[slug].astro";
import { renderAstro } from "./helpers/astro";
import { getThemeRouteSlug, themeItems } from "@/lib/reference-data";

// Pages should link visitors to public project resources and the gallery collection.

const FORBIDDEN = [/storydapp\.com/i, /storyd\.ai/i, /\bSTORYD\b/, /github\.com\/data-advantage\/(?:opf|pptx)-gallery/i];

function expectClean(html: string) {
  for (const pattern of FORBIDDEN) expect(html).not.toMatch(pattern);
}

describe("no STORYD call to action and no private repo link", () => {
  it("renders the homepage without them", async () => {
    const html = await renderAstro(HomePage);
    expect(html).toContain("/collection");
    expectClean(html);
  });

  it("renders an item page without them", async () => {
    const slug = getThemeRouteSlug(themeItems[0]!);
    expect(slug).toBeTruthy();
    const html = await renderAstro(ThemeDetailPage, { params: { slug: slug! } });
    expect(html).toContain("OPF Config");
    expect(html).toContain("/collection");
    expectClean(html);
  });

  it("keeps the components, source and public machine surfaces free of them", () => {
    const root = path.resolve(import.meta.dirname, "..");
    for (const dir of ["src", "components", "lib"]) {
      const walk = (d: string): string[] =>
        fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? walk(path.join(d, e.name)) : /\.(tsx?|mjs|astro)$/.test(e.name) ? [path.join(d, e.name)] : [],
        );
      for (const file of walk(path.join(root, dir))) {
        const text = fs.readFileSync(file, "utf8");
        expect(text, file).not.toMatch(/storydapp\.com|storyd-cta|StorydCta/i);
        expect(text, file).not.toMatch(/github\.com\/data-advantage\/(?:opf|pptx)-gallery/i);
      }
    }
  });
});
