import {gallery} from '@openpresentation/gallery';
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  audienceItems,
  backgroundItems,
  chartItems,
  colorLegacyAliases,
  colorPalettes,
  contentBlockItems,
  allFontSchemes,
  getCatalogItemRouteSlug,
  languageItems,
  layouts,
  narrativeItems,
  themeItems,
  toneItems,
} from "@/lib/reference-data";

// Gallery-side equivalent of the upstream OPF validator's catalog
// cross-link warnings (OpenPresentation/opf#5): every slug one catalog
// record recommends must resolve in the catalog it points at, so agents
// composing OPF from gallery responses never receive a dangling reference.

const narrativeIds = new Set(narrativeItems.map((item) => item.id));
const toneIds = new Set(toneItems.map((item) => item.id));
const layoutSlugs = new Set(layouts.map((item) => getCatalogItemRouteSlug(item)));
const backgroundSlugs = new Set(backgroundItems.map((item) => item.slug));
const fontSchemeSlugs = new Set(allFontSchemes.map((item) => getCatalogItemRouteSlug(item)));
const colorSlugs = new Set([
  ...colorPalettes.map((item) => item.id),
  ...Object.keys(colorLegacyAliases),
]);

// Tone records come verbatim from the upstream OPF tone catalog, and their
// recommendedNarratives reference the upstream narrative catalog (39 ids) —
// not the gallery's narratives dimension. Validate against the catalog
// shipped in the @openpresentation/opf package.
const upstreamNarrativeIds = new Set(Object.keys(gallery.narratives));

function expectResolvable(values: string[] | undefined, target: Set<string>, label: string) {
  for (const value of values ?? []) {
    expect(target.has(value), `${label} references unknown id "${value}"`).toBe(true);
  }
}

describe("catalog cross-references", () => {
  it("tone recommendedNarratives resolve in the upstream OPF narrative catalog", () => {
    expect(upstreamNarrativeIds.size).toBeGreaterThan(0);
    for (const tone of toneItems) {
      expectResolvable(
        tone.recommendedNarratives,
        upstreamNarrativeIds,
        `tone ${tone.id}.recommendedNarratives`
      );
    }
  });

  it("audience recommendations resolve in the gallery catalogs", () => {
    for (const audience of audienceItems) {
      expectResolvable(audience.recommendedNarratives, narrativeIds, `audience ${audience.id}.recommendedNarratives`);
      expectResolvable(audience.recommendedTones, toneIds, `audience ${audience.id}.recommendedTones`);
      expectResolvable(audience.recommendedColorSchemeSlugs, colorSlugs, `audience ${audience.id}.recommendedColorSchemeSlugs`);
      expectResolvable(audience.recommendedLayoutSlugs, layoutSlugs, `audience ${audience.id}.recommendedLayoutSlugs`);
    }
  });

  it("theme references resolve", () => {
    for (const theme of themeItems) {
      expectResolvable([theme.colorScheme], colorSlugs, `theme ${theme.id}.colorScheme`);
      expectResolvable([theme.fontScheme], fontSchemeSlugs, `theme ${theme.id}.fontScheme`);
      expectResolvable(
        [theme.references.defaultLayoutSlug],
        layoutSlugs,
        `theme ${theme.id}.references.defaultLayoutSlug`
      );
    }
  });

  it("content block references resolve", () => {
    for (const block of contentBlockItems) {
      const refs = block.references;
      expectResolvable([refs.layoutSlug], layoutSlugs, `block ${block.slug}.references.layoutSlug`);
      expectResolvable([refs.colorSchemeSlug], colorSlugs, `block ${block.slug}.references.colorSchemeSlug`);
      expectResolvable([refs.fontSchemeSlug], fontSchemeSlugs, `block ${block.slug}.references.fontSchemeSlug`);
      expectResolvable([refs.backgroundSlug], backgroundSlugs, `block ${block.slug}.references.backgroundSlug`);
      expectResolvable([refs.narrativeSlug], narrativeIds, `block ${block.slug}.references.narrativeSlug`);
    }
  });

  it("narrative recommendations resolve", () => {
    for (const narrative of narrativeItems) {
      expectResolvable(narrative.recommendedLayouts ?? [], layoutSlugs, `narrative ${narrative.id}.recommendedLayouts`);
      expectResolvable(narrative.recommendedColorSchemes ?? [], colorSlugs, `narrative ${narrative.id}.recommendedColorSchemes`);
    }
  });

  it("language default font schemes resolve", () => {
    for (const language of languageItems) {
      expectResolvable(
        language.fontScheme ? [language.fontScheme] : [],
        fontSchemeSlugs,
        `language ${language.id}.fontScheme`
      );
    }
  });

  it("chart recommended color schemes resolve", () => {
    for (const chart of chartItems) {
      expectResolvable(
        chart.recommended_color_schemes,
        colorSlugs,
        `chart ${chart.id}.recommended_color_schemes`
      );
    }
  });
});
