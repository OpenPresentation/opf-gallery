import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import type { CSSProperties } from "react";
import { FontReplacementPanel } from "@/components/font-replacement-panel";
import {
  allFontSchemes,
  fontSchemeRules,
  fontSchemeSizeGuide,
  getFontSchemeBySlug,
  getFontSchemeRouteSlug,
  getLanguageByTag,
  SITE_URL,
  type FontScheme,
} from "@/lib/reference-data";
import { exportCaveat } from "@/lib/font-replacements";
import { buildOpfSnippet } from "@/lib/opf-snippets";
import { buildOgImageMetadata } from "@/lib/og";
import { previewFontStack } from "@/lib/preview-fonts";

export function fontStyle(stack: string, weight: number): CSSProperties {
  return {
    fontFamily: previewFontStack(stack),
    fontWeight: weight,
  };
}
export function DetailRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border-t border-border/60 py-3">
      <dt className="text-xs uppercase tracking-widest text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{value}</dd>
    </div>
  );
}
export function structuredDataForScheme(scheme: FontScheme) {
  const routeSlug = getFontSchemeRouteSlug(scheme);

  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: scheme.name,
    termCode: routeSlug,
    description: scheme.description,
    url: `${SITE_URL}/font-schemes/${routeSlug}`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Font Schemes`,
      url: `${SITE_URL}/font-schemes`,
    },
    additionalType: "https://openpresentation.org/schema/opf/v1#/$defs/FontScheme",
  };
}
