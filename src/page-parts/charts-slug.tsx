import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { ChartSeriesColors } from "@/components/chart-series-colors";
import { ChartPreview } from "@/components/chart-preview";
import {
  SITE_URL,
  allFontSchemes,
  chartCategories,
  chartItems,
  getChartBySlug,
  getColorAccentSwatches,
  getColorBySlug,
  getColorRouteSlug,
  getFontSchemeRouteSlug,
  type ChartItem,
} from "@/lib/reference-data";
import { buildChartOpfSnippet } from "@/lib/opf-snippets";
import { buildOgImageMetadata } from "@/lib/og";

export const FONT_RECOMMENDATIONS: Record<string, string[]> = {
  column: ["modern-professional", "classic-editorial"],
  bar: ["modern-professional", "classic-editorial"],
  line: ["modern-professional", "classic-editorial"],
  pie: ["classic-editorial", "warm-storytelling"],
  area: ["classic-editorial", "warm-storytelling"],
  scatter: ["modern-professional", "bold-impact"],
  radar: ["modern-professional", "bold-impact"],
  treemap: ["classic-editorial", "warm-storytelling"],
  histogram: ["modern-professional", "classic-editorial"],
  map: ["classic-editorial", "warm-storytelling"],
  other: ["modern-professional", "classic-editorial"],
};
export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
export function buildChartJsonLd(chart: ChartItem) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: chart.name,
    description: chart.description,
    termCode: chart.id,
    url: `${SITE_URL}/charts/${chart.id}`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Charts`,
      url: `${SITE_URL}/charts`,
    },
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "OPF chart preset type",
        value: chart.type,
      },
      {
        "@type": "PropertyValue",
        name: "Complexity",
        value: chart.complexity,
      },
      {
        "@type": "PropertyValue",
        name: "Data requirements",
        value: chart.data_requirements,
      },
    ],
  };
}
