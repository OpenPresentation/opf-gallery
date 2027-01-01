import { galleryBrand as site } from "./gallery-site.mjs";
import { getReferenceItemPath, referenceDimensions } from "@/lib/reference-dimensions";
import {
  getCatalogItemRouteSlug,
  CATALOG_API_VERSION,
} from "@/lib/reference-data";
import { OTHER_LAYOUT_NAMES } from "@/lib/layout-names";
import { starterDecks, translatedDecks } from "@/lib/starter-decks";
import { getAllArticles } from "@/lib/articles";

export interface SearchRecord {
  /** Display title, e.g. "Hero Split" or an article headline. */
  title: string;
  /** Site-relative href, e.g. "/layouts/hero-split". */
  href: string;
  /** Group label shown next to the result, e.g. "Layouts" or "How-to". */
  group: string;
  /** Short supporting text. */
  description: string;
  /** Extra match terms (tags, slug) not shown in the UI. */
  keywords: string;
}

export interface SearchIndex {
  version: string;
  records: SearchRecord[];
}

const DESCRIPTION_MAX = 140;

function truncate(value: string | undefined | null): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= DESCRIPTION_MAX) return text;
  return `${text.slice(0, DESCRIPTION_MAX - 1)}…`;
}

function titleForItem(item: {
  label?: string;
  name?: string;
  title?: string;
  style?: string;
  slug?: string;
  id?: string;
}): string {
  return item.label ?? item.name ?? item.title ?? item.style ?? getCatalogItemRouteSlug(item);
}

function keywordsForItem(item: { keywords?: string[]; tags?: string[]; id?: string; slug?: string }): string {
  return [getCatalogItemRouteSlug(item), ...(item.keywords ?? item.tags ?? [])].join(" ");
}

/** Designs, pages and articles. Every picture of the libraries is found by /api/pictures, which the site search asks too. */
export function buildSearchIndex(): SearchIndex {
  const records: SearchRecord[] = [];

  for (const dimension of referenceDimensions) {
    records.push({
      title: dimension.name,
      href: dimension.pagePath,
      group: "Dimensions",
      description: truncate(dimension.description),
      keywords: dimension.slug,
    });

    // Legacy items (e.g. the four curated font-scheme slugs) still have live
    // detail pages, so they belong in search alongside the canonical catalog.
    const legacyItems = "legacyItems" in dimension ? dimension.legacyItems : [];

    for (const item of [...dimension.items, ...legacyItems]) {
      const candidate = item as {
        label?: string;
        name?: string;
        title?: string;
        style?: string;
        slug?: string;
        id?: string;
        keywords?: string[];
        tags?: string[];
        summary?: string;
        description?: string;
      };

      records.push({
        title: titleForItem(candidate),
        href: getReferenceItemPath(dimension, candidate),
        group: dimension.name,
        description: truncate(candidate.summary ?? candidate.description),
        keywords: [keywordsForItem(candidate), ...(dimension.slug === "layouts" ? [OTHER_LAYOUT_NAMES[candidate.id ?? ""] ?? ""] : [])].join(" ").trim(),
      });
    }
  }

  for (const deck of [...starterDecks, ...translatedDecks]) {
    records.push({ title: deck.name, href: `/decks/${deck.id}`, group: "Decks", description: deck.summary, keywords: `${deck.id} deck template presentation ${deck.occasion} ${deck.narrative}${deck.language.code === "en" ? "" : ` ${deck.language.own}`}`.toLowerCase() });
  }
  for (const [title, href, description, keywords] of [
    ["Decks", "/decks", "Finished decks by occasion, as PowerPoint files.", "templates presentation starter"],
    ["Kits", "/kits", "Backgrounds, graphics and icons that match a theme.", "pack bundle template matching"],
    ["Infographics", "/infographics", "Timelines, processes, funnels and org charts, by job.", "infographic roadmap"],
  ] as const) records.push({ title, href, group: "Pages", description, keywords });

  for (const article of getAllArticles()) {
    records.push({
      title: article.title,
      href: `/how-to/${article.slug}`,
      group: "How-to",
      description: truncate(article.description),
      keywords: [article.slug, ...article.tags].join(" "),
    });
  }

  records.push({
    title: "How it works",
    href: "/docs",
    group: "Docs",
    description: `How to browse the OPF catalog, publish an organization collection at ${site.host}, and use the editor and JSON endpoints.`,
    keywords: "docs documentation about",
  });

  records.push({
    title: "API & registry reference",
    href: "/docs/api",
    group: "Docs",
    description: "JSON endpoints, the OPF registry format, llms.txt, and the stable-slug contract.",
    keywords: "api registry json llms openapi endpoints",
  });

  return {
    version: CATALOG_API_VERSION,
    records,
  };
}
