// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { ArrowRight, Quote } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { SlideCard } from "@/components/slide-card";
import { TonePreview } from "@/components/tone-preview";
import { toneItems } from "@/lib/reference-data";

export const allTags = new Set(toneItems.flatMap((tone) => tone.keywords ?? []));
export const narrativeReferenceCount = new Set(
  toneItems.flatMap((tone) => tone.recommendedNarratives ?? []),
).size;
