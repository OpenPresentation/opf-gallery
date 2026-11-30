import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { HeaderFooterPreview } from "@/components/header-footer-preview";
import { FurnitureZoneGeometry } from "@/components/furniture-zone-geometry";
import { getAllArticles } from "@/lib/articles";
import { buildOgImageMetadata } from "@/lib/og";
import { buildHeaderFooterOpfSnippet, buildPlaygroundUrl } from "@/lib/opf-snippets";
import {
  SITE_URL,
  getHeaderFooterBySlug,
  headerFooterCategories,
  headerFooterItems,
  type HeaderFooterItem,
} from "@/lib/reference-data";

export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
export function ConfigRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid gap-2 py-3 sm:grid-cols-[180px_minmax(0,1fr)]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono text-xs text-foreground">
        {value ?? "Not used"}
      </dd>
    </div>
  );
}
export function buildHeaderFooterJsonLd(item: HeaderFooterItem) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: item.name,
    description: item.description,
    termCode: item.slug,
    url: `${SITE_URL}/headers-footers/${item.slug}`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Headers & Footers`,
      url: `${SITE_URL}/headers-footers`,
    },
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "Slide number text",
        value: item.config.slideNumberText,
      },
      {
        "@type": "PropertyValue",
        name: "Date format",
        value: item.config.dateFormat ?? "Not used",
      },
      {
        "@type": "PropertyValue",
        name: "Logo position",
        value: item.config.logoPosition ?? "Not used",
      },
      {
        "@type": "PropertyValue",
        name: "Legal line",
        value: item.config.legalLine ?? "Not used",
      },
      {
        "@type": "PropertyValue",
        name: "Classification line",
        value: item.config.classificationLine ?? "Not used",
      },
    ],
  };
}
