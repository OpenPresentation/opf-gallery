import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { AudiencePreview } from "@/components/audience-preview";
import {
  SITE_URL,
  audienceItems,
  getAudienceBySlug,
  getColorAccentSwatches,
  getColorBySlug,
  getColorRouteSlug,
  getLayoutRouteSlug,
  getLayoutTitle,
  layouts,
  narrativeItems,
  type AudienceItem,
} from "@/lib/reference-data";
import { buildAudienceOpfSnippet } from "@/lib/opf-snippets";
import { buildOgImageMetadata } from "@/lib/og";

export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
export function RecommendationPanel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h3 className="mb-4 text-sm font-medium text-foreground">{title}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
export function formatIndustries(industries: string[]) {
  if (industries.includes("all")) {
    return "All industries";
  }

  return industries.join(", ");
}
export function formatList(values: string[]) {
  return values.map(formatLabel).join(", ");
}
export function formatLabel(value: string) {
  if (value === "ic") {
    return "IC";
  }

  if (value === "c-suite") {
    return "C-suite";
  }

  return value
    .replace(/-/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
export function buildAudienceJsonLd(audience: AudienceItem) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: audience.name,
    description: audience.description,
    termCode: audience.id,
    url: `${SITE_URL}/audiences/${audience.id}`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Audiences`,
      url: `${SITE_URL}/audiences`,
    },
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "OPF field",
        value: "audience",
      },
      {
        "@type": "PropertyValue",
        name: "Chart density",
        value: audience.recommendedChartDensity,
      },
      {
        "@type": "PropertyValue",
        name: "Recommended tones",
        value: audience.recommendedTones.join(", "),
      },
      {
        "@type": "PropertyValue",
        name: "Seniority",
        value: audience.seniority,
      },
      {
        "@type": "PropertyValue",
        name: "Technical fluency",
        value: audience.technicalFluency,
      },
      {
        "@type": "PropertyValue",
        name: "Decision power",
        value: audience.decisionPower,
      },
      {
        "@type": "PropertyValue",
        name: "Recommended narratives",
        value: audience.recommendedNarratives.join(", "),
      },
      {
        "@type": "PropertyValue",
        name: "Recommended color schemes",
        value: audience.recommendedColorSchemeSlugs.join(", "),
      },
      {
        "@type": "PropertyValue",
        name: "Recommended layouts",
        value: audience.recommendedLayoutSlugs.join(", "),
      },
    ],
  };
}
