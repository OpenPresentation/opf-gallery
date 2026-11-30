// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { ArrowRight, Blocks } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { ContentBlockPreview } from "@/components/content-block-preview";
import { SlideCard } from "@/components/slide-card";
import {
  contentBlockBestPractices,
  contentBlockCategories,
  contentBlockItems,
  getColorBySlug,
} from "@/lib/reference-data";

export const categoryCounts = contentBlockCategories.map((category) => ({
  ...category,
  count: contentBlockItems.filter((item) => item.category === category.slug).length,
}));
export function categoryNameFor(slug: string) {
  return contentBlockCategories.find((category) => category.slug === slug)?.name ?? slug;
}
