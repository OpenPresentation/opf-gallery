// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { FontSchemeCard, FontSchemesGrid } from "@/components/font-schemes-grid";
import { FontReplacementOverview } from "@/components/font-replacement-panel";
import { exportCaveat, getSchemeFontSummaryMap } from "@/lib/font-replacements";
import {
  allFontSchemes,
  fontSchemeRules,
  fontSchemes,
  fontSchemeSizeGuide,
  getFontSchemeRouteSlug,
  legacyFontSchemes,
} from "@/lib/reference-data";

export const languageCounts = fontSchemes.reduce<Record<string, number>>((counts, scheme) => {
  counts[scheme.languageLabel] = (counts[scheme.languageLabel] ?? 0) + 1;
  return counts;
}, {});
export const fontRolesBySlug = getSchemeFontSummaryMap([...fontSchemes, ...legacyFontSchemes]);
