// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { ArrowRight, Users } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { AudiencePreview } from "@/components/audience-preview";
import { SlideCard } from "@/components/slide-card";
import { audienceBestPractices, audienceItems } from "@/lib/reference-data";

export const densityCounts = audienceItems.reduce<Record<string, number>>((counts, audience) => {
  counts[audience.recommendedChartDensity] = (counts[audience.recommendedChartDensity] ?? 0) + 1;
  return counts;
}, {});
