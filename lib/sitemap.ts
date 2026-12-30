import { galleryBrand as site } from "./gallery-site.mjs";
// The sitemap (was app/sitemap.ts, a Next.js metadata route). `sitemap()` returns the entries in the same shape and order;
// `renderSitemap()` writes the XML exactly as Next.js did. Served at /sitemap.xml by src/pages/sitemap.xml.ts.
import { getAllArticles } from "@/lib/articles";
import maps from "@/data/maps/list.json";
import { starterDecks } from "@/lib/starter-decks";
import { getReferenceItemPath, referenceDimensions } from "@/lib/reference-dimensions";

const BASE = site.origin;

export interface SitemapEntry {
  url: string;
  lastModified?: Date;
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
}

export default function sitemap(): SitemapEntry[] {
  const articles = getAllArticles();

  const articleEntries: SitemapEntry[] = articles.map((article) => ({
    url: `${BASE}/how-to/${article.slug}`,
    ...(article.publishedAt ? { lastModified: new Date(article.publishedAt) } : {}),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const dimensionEntries: SitemapEntry[] = referenceDimensions.flatMap((dimension) => {
    const legacyItems = "legacyItems" in dimension ? dimension.legacyItems : [];
    const items = [...dimension.items, ...legacyItems] as { id?: string; slug?: string }[];

    return [
      { url: `${BASE}${dimension.pagePath}`, changeFrequency: "weekly" as const, priority: 0.8 },
      ...items.map((item) => ({
        url: `${BASE}${getReferenceItemPath(dimension, item)}`,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
    ];
  });

  // Each map has a page. The versions as other countries see them name their base map as the canonical page.
  const mapEntries: SitemapEntry[] = (maps as { id: string; of?: string }[]).filter((map) => !map.of).map((map) => ({ url: `${BASE}/maps/opf-maps/${map.id}`, changeFrequency: "monthly", priority: 0.6 }));

  // Redirect aliases stay routable but are not canonical sitemap destinations.

  return [
    { url: `${BASE}/decks`, changeFrequency: "weekly", priority: 0.9 },
    ...starterDecks.map((deck) => ({ url: `${BASE}/decks/${deck.id}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: `${BASE}/kits`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE}/infographics`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE}/collection`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE}/spec`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/editor`, changeFrequency: "monthly", priority: 0.8 },
    { url: BASE, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/docs`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE}/docs/api`, changeFrequency: "monthly", priority: 0.85 },
    { url: `${BASE}/how-to`, changeFrequency: "weekly", priority: 0.8 },
    ...dimensionEntries,
    ...mapEntries,
    ...articleEntries,
  ];
}

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/'/g, "&apos;").replace(/"/g, "&quot;").replace(/>/g, "&gt;").replace(/</g, "&lt;");

/** The XML Next.js wrote for a metadata sitemap. */
export function renderSitemap(entries: SitemapEntry[] = sitemap()): string {
  let content = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  for (const entry of entries) {
    content += "<url>\n";
    content += `<loc>${escapeXml(entry.url)}</loc>\n`;
    if (entry.lastModified) content += `<lastmod>${entry.lastModified.toISOString()}</lastmod>\n`;
    if (entry.changeFrequency) content += `<changefreq>${entry.changeFrequency}</changefreq>\n`;
    if (typeof entry.priority === "number") content += `<priority>${entry.priority}</priority>\n`;
    content += "</url>\n";
  }
  return `${content}</urlset>\n`;
}

/** robots.txt as app/robots.ts produced it. */
export function renderRobots(): string {
  return `User-Agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`;
}
