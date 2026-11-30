import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { ContentBlockPreview } from "@/components/content-block-preview";
import { buildOgImageMetadata } from "@/lib/og";
import { buildContentBlockOpfSnippet, buildPlaygroundUrl } from "@/lib/opf-snippets";
import {
  SITE_URL,
  contentBlockCategories,
  contentBlockItems,
  getBackgroundBySlug,
  getColorBySlug,
  getColorRouteSlug,
  getContentBlockBySlug,
  getFontSchemeBySlug,
  getFontSchemeRouteSlug,
  getLayoutBySlug,
  getLayoutDescription,
  getLayoutTitle,
  getNarrativeBySlug,
  type ContentBlockItem,
} from "@/lib/reference-data";

export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
export function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-widest text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-mono text-xs text-foreground">{value}</dd>
    </div>
  );
}
export function buildContentBlockJsonLd(
  item: ContentBlockItem,
  references: {
    label: string;
    title: string;
    slug: string;
    href: string;
    description?: string;
  }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: item.name,
    description: item.description,
    url: `${SITE_URL}/blocks/${item.slug}`,
    identifier: item.slug,
    isPartOf: {
      "@type": "DefinedTermSet",
      name: `${site.name} Content Blocks`,
      url: `${SITE_URL}/blocks`,
    },
    keywords: ["OPF", "content block", "presentation section", item.category, item.slug],
    hasPart: references.map((reference) => ({
      "@type": "CreativeWork",
      name: reference.title,
      identifier: reference.slug,
      url: `${SITE_URL}${reference.href}`,
      description: reference.description,
    })),
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "Slide count",
        value: item.slideCount,
      },
      {
        "@type": "PropertyValue",
        name: "Density",
        value: item.density,
      },
      {
        "@type": "PropertyValue",
        name: "Tone",
        value: item.tone,
      },
    ],
  };
}
