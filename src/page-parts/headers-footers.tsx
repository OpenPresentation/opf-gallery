// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { ArrowRight, PanelBottom } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { HeaderFooterPreview } from "@/components/header-footer-preview";
import { FurnitureZoneGeometry } from "@/components/furniture-zone-geometry";
import { SlideCard } from "@/components/slide-card";
import {
  headerFooterBestPractices,
  headerFooterCategories,
  headerFooterItems,
} from "@/lib/reference-data";

export function categoryNameFor(slug: string) {
  return headerFooterCategories.find((category) => category.slug === slug)?.name ?? slug;
}
