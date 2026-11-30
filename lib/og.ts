import { SITE_URL } from "@/lib/reference-data";

export interface OgImageInput {
  /** Main card headline, e.g. the gallery item name. */
  title: string;
  /** Small uppercase label above the title, e.g. the dimension name. */
  eyebrow?: string;
  description?: string;
}

/**
 * Absolute URL for the generated social card. Use in `openGraph.images` and
 * `twitter.images` so every catalog page shares a branded preview.
 */
export function buildOgImageUrl({ title, eyebrow, description }: OgImageInput): string {
  const params = new URLSearchParams({ title });
  if (eyebrow) params.set("eyebrow", eyebrow);
  if (description) params.set("description", description);
  return `${SITE_URL}/api/og?${params.toString()}`;
}

/**
 * Metadata fragments shared by detail pages: a 1200x630 Open Graph image plus
 * the matching Twitter card. Spread into the result of `generateMetadata`.
 */
export function buildOgImageMetadata(input: OgImageInput) {
  const url = buildOgImageUrl(input);

  return {
    ogImages: [{ url, width: 1200, height: 630, alt: input.title }],
    twitter: {
      card: "summary_large_image" as const,
      images: [url],
    },
  };
}
