// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { ArrowRight, Target } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { PurposePreview } from "@/components/purpose-preview";
import { SlideCard } from "@/components/slide-card";
import { purposeItems } from "@/lib/reference-data";

export const allTags = new Set(purposeItems.flatMap((purpose) => purpose.keywords));
export const narrativeReferenceCount = new Set(
  purposeItems.flatMap((purpose) => purpose.recommendedNarratives),
).size;
