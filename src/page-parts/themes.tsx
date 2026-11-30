// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { ArrowRight } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { ThemeSlideMock } from "@/components/theme-slide-mock";
import {
  getThemeRouteSlug,
  themeBestPractices,
  themeItems,
  type ThemeItem,
} from "@/lib/reference-data";

export function ThemePreview({ theme }: { theme: ThemeItem }) {
  return (
    <div className="aspect-[16/9] overflow-hidden rounded-t-lg border-b border-border">
      <ThemeSlideMock theme={theme} />
    </div>
  );
}
