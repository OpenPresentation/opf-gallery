import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { PurposePreview } from "@/components/purpose-preview";
import {
  SITE_URL,
  getNarrativeBySlug,
  getPurposeBySlug,
  getToneBySlug,
  purposeItems,
  type PurposeItem,
} from "@/lib/reference-data";
import { buildPurposeOpfSnippet } from "@/lib/opf-snippets";
import { buildOgImageMetadata } from "@/lib/og";

export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="break-words text-pretty text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
    </div>
  );
}
export function ListPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-4 font-display text-2xl text-foreground">{title}</h2>
      <ol className="space-y-3">
        {items.map((item, index) => (
          <li key={item} className="flex gap-3">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs text-accent">
              {index + 1}
            </span>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
              {item}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
export function buildPurposeJsonLd(purpose: PurposeItem) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: purpose.name,
    description: purpose.summary,
    termCode: purpose.id,
    url: `${SITE_URL}/purposes/${purpose.id}`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Purposes`,
      url: `${SITE_URL}/purposes`,
    },
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "OPF field",
        value: "purpose",
      },
      {
        "@type": "PropertyValue",
        name: "Outcome",
        value: purpose.outcome,
      },
      {
        "@type": "PropertyValue",
        name: "Success criteria",
        value: purpose.successCriteria.join("; "),
      },
      {
        "@type": "PropertyValue",
        name: "Recommended narratives",
        value: purpose.recommendedNarratives.join(", "),
      },
      {
        "@type": "PropertyValue",
        name: "Recommended tones",
        value: purpose.recommendedTones.join(", "),
      },
      {
        "@type": "PropertyValue",
        name: "Tags",
        value: purpose.keywords.join(", "),
      },
    ],
  };
}
