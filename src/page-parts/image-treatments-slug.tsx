import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { ExternalLink } from "lucide-react";
import { ImageTreatmentPreview } from "@/components/image-treatment-preview";
import { getAllArticles } from "@/lib/articles";
import {
  SITE_URL,
  getImageTreatmentBySlug,
  imageTreatmentBestPractices,
  imageTreatmentItems,
  type ImageTreatmentItem,
} from "@/lib/reference-data";
import { buildImageTreatmentOpfSnippet } from "@/lib/image-treatment-snippets";
import { buildPlaygroundUrl } from "@/lib/opf-snippets";
import { buildOgImageMetadata } from "@/lib/og";

export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
export function buildImageTreatmentJsonLd(treatment: ImageTreatmentItem) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: treatment.name,
    description: treatment.description,
    termCode: treatment.slug,
    url: `${SITE_URL}/image-treatments/${treatment.slug}`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Image Treatments`,
      url: `${SITE_URL}/image-treatments`,
    },
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "Best-fit content type",
        value: treatment.bestFitContentType,
      },
      {
        "@type": "PropertyValue",
        name: "Photography guidance",
        value: treatment.photographyGuidance,
      },
    ],
  };
}
