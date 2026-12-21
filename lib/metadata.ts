import { IS_DEFAULT_SITE, galleryBrand as site } from "./gallery-site.mjs";
// Page metadata for the Astro pages (src/layouts/Base.astro). The pages describe their metadata in the same shape the
// Next.js site used (`export const metadata` / `generateMetadata`), and this module resolves it the way Next.js 16 did,
// so every page keeps the same <title>, description, canonical, Open Graph and Twitter tags:
//
// - A page's top-level field replaces the site default wholesale (no deep merge): a page with its own `openGraph`
//   loses the default `siteName`, a page without one inherits the whole site card.
// - Open Graph title and description fall back to the page's; Twitter title, description and images fall back to the
//   resolved Open Graph ones.
// - Relative URLs resolve against SITE_URL; the root resolves without a trailing slash.

export const SITE_URL = site.origin;

export interface OgImage {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

export interface PageMetadata {
  title?: string;
  description?: string;
  keywords?: string[] | string;
  alternates?: { canonical?: string };
  openGraph?: {
    title?: string;
    description?: string;
    url?: string;
    siteName?: string;
    type?: "website" | "article";
    images?: (OgImage | string)[];
    publishedTime?: string;
  };
  twitter?: {
    card?: "summary" | "summary_large_image";
    title?: string;
    description?: string;
    images?: (OgImage | string)[];
  };
}

const SITE_TITLE = `${site.name} — The reference catalog for presentation design choices`;
const SITE_DESCRIPTION =
  "The public reference catalog for OPF design choices. Browse layouts, color schemes, font schemes, narratives, charts, and more. Free and open, built for humans and AI agents.";

/** The root layout's metadata of the Next.js site (app/layout.tsx). */
export const siteMetadata: PageMetadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: site.name,
    images: IS_DEFAULT_SITE ? [{ url: "/brand/social.png", width: 1200, height: 630, alt: site.name }] : undefined,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: "The free reference catalog for OPF design choices, built for humans and AI agents.",
  },
};

export const THEME_COLOR = "#FAFAFE";

export function absoluteUrl(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  const url = new URL(value, SITE_URL);
  const text = url.toString();
  return url.pathname === "/" && !url.search && !url.hash ? text.replace(/\/$/, "") : text;
}

export type HeadTag =
  | { tag: "title"; text: string }
  | { tag: "meta"; name?: string; property?: string; content: string }
  | { tag: "link"; rel: string; href: string };

function images(list: (OgImage | string)[] | undefined): OgImage[] {
  return (list ?? []).map((image) => (typeof image === "string" ? { url: image } : image));
}

/** The head tags for a page, in the order Next.js 16 rendered them. */
export function resolveMetadata(page: PageMetadata): HeadTag[] {
  const merged: PageMetadata = { ...siteMetadata, ...page };
  const tags: HeadTag[] = [];
  if (merged.title) tags.push({ tag: "title", text: merged.title });
  if (merged.description) tags.push({ tag: "meta", name: "description", content: merged.description });
  const keywords = Array.isArray(merged.keywords) ? merged.keywords.join(",") : merged.keywords;
  if (keywords) tags.push({ tag: "meta", name: "keywords", content: keywords });
  if (merged.alternates?.canonical) tags.push({ tag: "link", rel: "canonical", href: absoluteUrl(merged.alternates.canonical) });

  // An Open Graph card without its own title or description takes the page's.
  const og = merged.openGraph && {
    ...merged.openGraph,
    title: merged.openGraph.title ?? merged.title,
    description: merged.openGraph.description ?? merged.description,
  };
  const ogImages = images(og?.images);
  if (og) {
    if (og.title) tags.push({ tag: "meta", property: "og:title", content: og.title });
    if (og.description) tags.push({ tag: "meta", property: "og:description", content: og.description });
    if (og.url) tags.push({ tag: "meta", property: "og:url", content: absoluteUrl(og.url) });
    if (og.siteName) tags.push({ tag: "meta", property: "og:site_name", content: og.siteName });
    for (const image of ogImages) {
      tags.push({ tag: "meta", property: "og:image", content: absoluteUrl(image.url) });
      if (image.width !== undefined) tags.push({ tag: "meta", property: "og:image:width", content: String(image.width) });
      if (image.height !== undefined) tags.push({ tag: "meta", property: "og:image:height", content: String(image.height) });
      if (image.alt) tags.push({ tag: "meta", property: "og:image:alt", content: image.alt });
    }
    if (og.type) tags.push({ tag: "meta", property: "og:type", content: og.type });
    if (og.type === "article" && og.publishedTime) {
      tags.push({ tag: "meta", property: "article:published_time", content: og.publishedTime });
    }
  }

  const twitter = merged.twitter;
  if (twitter) {
    const title = twitter.title ?? og?.title;
    const description = twitter.description ?? og?.description;
    const twitterImages = twitter.images ? images(twitter.images) : ogImages;
    if (twitter.card) tags.push({ tag: "meta", name: "twitter:card", content: twitter.card });
    if (title) tags.push({ tag: "meta", name: "twitter:title", content: title });
    if (description) tags.push({ tag: "meta", name: "twitter:description", content: description });
    for (const image of twitterImages) {
      tags.push({ tag: "meta", name: "twitter:image", content: absoluteUrl(image.url) });
      if (image.alt && twitter.images) tags.push({ tag: "meta", name: "twitter:image:alt", content: image.alt });
    }
  }
  return tags;
}

/** A JSON-LD payload, escaped so content can never close the script tag early. */
export function jsonLdText(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
