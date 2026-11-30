import { describe, expect, it } from "vitest";
import rawThemes from "@/data/themes.json";
import { validate } from "@openpresentation/opf";
import { buildCatalogItemOpfSnippet } from "@/lib/opf-item-snippets";
import { buildRegistryDescriptor, getRegistryCategoryConfigs, getRegistryStaticParams } from "@/lib/registry";
import {
  buildAudienceOpfSnippet,
  buildChartOpfSnippet,
  buildContentBlockOpfSnippet,
  buildDiagramOpfSnippet,
  buildHeaderFooterOpfSnippet,
  buildLanguageOpfSnippet,
  buildOpfSnippet,
  buildPurposeOpfSnippet,
  buildSocialPlatformOpfSnippet,
  buildThemeOpfSnippet,
  buildToneOpfSnippet,
  type OpfDimension,
} from "@/lib/opf-snippets";
import { buildImageTreatmentOpfSnippet } from "@/lib/image-treatment-snippets";
import {
  audienceItems,
  backgroundItems,
  chartItems,
  colorPalettes,
  contentBlockItems,
  diagramItems,
  fontSchemes,
  getColorRouteSlug,
  getFontSchemeRouteSlug,
  getLayoutRouteSlug,
  getThemeRouteSlug,
  headerFooterItems,
  imageTreatmentItems,
  languageItems,
  layouts,
  narrativeItems,
  purposeItems,
  socialPlatformItems,
  themeItems,
  toneItems,
} from "@/lib/reference-data";

// Mirrors the `snippet` each app/<dimension>/[slug]/page.tsx passes to <OpfSnippet>.
const detailPageSnippets: Record<OpfDimension, () => Array<[string, string]>> = {
  layouts: () => layouts.map((item) => [getLayoutRouteSlug(item), buildOpfSnippet("layouts", getLayoutRouteSlug(item))]),
  "color-schemes": () => colorPalettes.map((item) => [getColorRouteSlug(item), buildOpfSnippet("color-schemes", getColorRouteSlug(item))]),
  "font-schemes": () => fontSchemes.map((item) => [getFontSchemeRouteSlug(item), buildOpfSnippet("font-schemes", getFontSchemeRouteSlug(item))]),
  backgrounds: () => backgroundItems.map((item) => [item.slug, buildOpfSnippet("backgrounds", item.slug)]),
  narratives: () => narrativeItems.map((item) => [item.id, buildOpfSnippet("narratives", item.id)]),
  charts: () => chartItems.map((item) => [item.id, buildChartOpfSnippet(item)]),
  themes: () => themeItems.map((item) => [getThemeRouteSlug(item), buildThemeOpfSnippet(item)]),
  audiences: () => audienceItems.map((item) => [item.id, buildAudienceOpfSnippet(item)]),
  tones: () => toneItems.map((item) => [item.id, buildToneOpfSnippet(item)]),
  purposes: () => purposeItems.map((item) => [item.id, buildPurposeOpfSnippet(item)]),
  languages: () => languageItems.map((item) => [item.id, buildLanguageOpfSnippet(item)]),
  socials: () => socialPlatformItems.map((item) => [item.id, buildSocialPlatformOpfSnippet(item)]),
  "headers-footers": () => headerFooterItems.map((item) => [item.slug, buildHeaderFooterOpfSnippet(item)]),
  blocks: () => contentBlockItems.map((item) => [item.slug, buildContentBlockOpfSnippet(item)]),
  "image-treatments": () => imageTreatmentItems.map((item) => [item.slug, buildImageTreatmentOpfSnippet(item)]),
  diagrams: () => diagramItems.map((item) => [item.id, buildDiagramOpfSnippet(item)]),
};

describe("catalog item OPF snippets (visual editor deep links)", () => {
  it("builds the editor snapshot from raw package-backed theme records without nesting the background slot", () => {
    for (const theme of rawThemes.items) {
      const before = structuredClone(theme);
      const document = JSON.parse(buildThemeOpfSnippet(theme as Parameters<typeof buildThemeOpfSnippet>[0]));
      expect(document.design.background, theme.id).toEqual(theme.background);
      expect(validate(document, { only: ["format"] }).valid, theme.id).toBe(true);
      expect(theme).toEqual(before);
    }
  });
  for (const [dimension, pageSnippets] of Object.entries(detailPageSnippets) as Array<
    [OpfDimension, () => Array<[string, string]>]
  >) {
    it(`loads the detail-page snippet for every ${dimension} item`, () => {
      const pairs = pageSnippets();
      expect(pairs.length).toBeGreaterThan(0);
      for (const [slug, pageSnippet] of pairs) {
        expect(buildCatalogItemOpfSnippet(dimension, slug), `${dimension}:${slug}`).toBe(pageSnippet);
      }
    });
  }

  it("emits a distinct document for every header/footer, content block and image treatment", () => {
    for (const dimension of ["headers-footers", "blocks", "image-treatments"] as const) {
      const snippets = detailPageSnippets[dimension]().map(([slug]) => buildCatalogItemOpfSnippet(dimension, slug));
      expect(new Set(snippets).size, dimension).toBe(snippets.length);
    }
  });

  it("carries the selected content block's slides instead of a placeholder slide", () => {
    const block = contentBlockItems.find((item) => item.slug === "market-opportunity")!;
    const doc = JSON.parse(buildCatalogItemOpfSnippet("blocks", block.slug)!) as {
      slides: Array<{ id?: string; title?: string }>;
    };
    expect(doc.slides.map((slide) => slide.title)).toEqual(block.opf.slides.map((slide) => slide.title));
  });

  it("returns null for an unknown item in every dimension, without throwing", () => {
    for (const dimension of Object.keys(detailPageSnippets) as OpfDimension[]) {
      expect(() => buildCatalogItemOpfSnippet(dimension, "not-a-real-item"), dimension).not.toThrow();
      expect(buildCatalogItemOpfSnippet(dimension, "not-a-real-item"), dimension).toBeNull();
    }
    // The slug-only layout builder throws for an unknown id; the editor must not.
    expect(() => buildOpfSnippet("layouts", "not-a-real-item")).toThrow();
  });

  it("gives registry descriptors the same snippet as the detail page and editor", () => {
    const categories = new Map(getRegistryCategoryConfigs().map((config) => [config.category, config]));
    for (const { category, slug } of getRegistryStaticParams()) {
      const descriptor = buildRegistryDescriptor(category, slug.replace(/.json$/, ""))!;
      const config = categories.get(category as never)!;
      expect(descriptor.opf[0].source, `${category}:${slug}`).toBe(
        buildCatalogItemOpfSnippet(config.opfDimension, slug.replace(/.json$/, "")),
      );
    }
  });
});
