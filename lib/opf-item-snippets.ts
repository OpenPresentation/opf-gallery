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
  getAudienceBySlug,
  getBackgroundBySlug,
  getChartBySlug,
  getColorBySlug,
  getContentBlockBySlug,
  getDiagramBySlug,
  getFontSchemeBySlug,
  getHeaderFooterBySlug,
  getImageTreatmentBySlug,
  getLanguageBySlug,
  getLayoutBySlug,
  getNarrativeBySlug,
  getPurposeBySlug,
  getSocialPlatformBySlug,
  getThemeBySlug,
  getToneBySlug,
} from "@/lib/reference-data";

function withItem<T>(item: T | undefined, build: (item: T) => string): string | undefined {
  return item ? build(item) : undefined;
}

/**
 * One entry per dimension: look the item up by its route slug, then build the
 * exact snippet its detail page renders. Dimensions whose page uses the
 * slug-only builder still check that the item exists, so an unknown slug
 * yields nothing instead of a generic stand-in (or, for layouts, a throw).
 */
const ITEM_SNIPPETS: Record<OpfDimension, (slug: string) => string | undefined> = {
  layouts: (slug) => withItem(getLayoutBySlug(slug), () => buildOpfSnippet("layouts", slug)),
  "color-schemes": (slug) => withItem(getColorBySlug(slug), () => buildOpfSnippet("color-schemes", slug)),
  "font-schemes": (slug) => withItem(getFontSchemeBySlug(slug), () => buildOpfSnippet("font-schemes", slug)),
  backgrounds: (slug) => withItem(getBackgroundBySlug(slug), () => buildOpfSnippet("backgrounds", slug)),
  narratives: (slug) => withItem(getNarrativeBySlug(slug), () => buildOpfSnippet("narratives", slug)),
  charts: (slug) => withItem(getChartBySlug(slug), buildChartOpfSnippet),
  themes: (slug) => withItem(getThemeBySlug(slug), buildThemeOpfSnippet),
  audiences: (slug) => withItem(getAudienceBySlug(slug), buildAudienceOpfSnippet),
  tones: (slug) => withItem(getToneBySlug(slug), buildToneOpfSnippet),
  purposes: (slug) => withItem(getPurposeBySlug(slug), buildPurposeOpfSnippet),
  languages: (slug) => withItem(getLanguageBySlug(slug), buildLanguageOpfSnippet),
  socials: (slug) => withItem(getSocialPlatformBySlug(slug), buildSocialPlatformOpfSnippet),
  "headers-footers": (slug) => withItem(getHeaderFooterBySlug(slug), buildHeaderFooterOpfSnippet),
  blocks: (slug) => withItem(getContentBlockBySlug(slug), buildContentBlockOpfSnippet),
  "image-treatments": (slug) => withItem(getImageTreatmentBySlug(slug), buildImageTreatmentOpfSnippet),
  diagrams: (slug) => withItem(getDiagramBySlug(slug), buildDiagramOpfSnippet),
};

/**
 * The OPF document shown on a catalog item's detail page. The visual editor
 * (`/editor?config=<dimension>:<slug>`) and the registry descriptors
 * (lib/registry.ts) both load it, so they stay identical to the page snippet.
 * Returns null for an unknown item.
 */
export function buildCatalogItemOpfSnippet(dimension: OpfDimension, slug: string): string | null {
  return ITEM_SNIPPETS[dimension](slug) ?? null;
}
