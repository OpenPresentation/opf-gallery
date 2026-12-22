// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import {
  getLayoutBySlug,
  getLayoutDescription,
  getLayoutRouteSlug,
  getLayoutTitle,
  layouts,
  type LayoutItem,
} from "@/lib/reference-data";
import { LayoutsGrid } from "@/components/layouts-grid";
import { getLayoutExamples } from "@/lib/layout-examples";

export const FEATURED_LAYOUT_SLUGS = ["two-column", "chart", "quote"];
export const featuredLayouts = FEATURED_LAYOUT_SLUGS.map((slug) => getLayoutBySlug(slug)).filter(
  (layout): layout is LayoutItem => Boolean(layout),
);
export function FeaturedLayoutLink({ layout }: { layout: LayoutItem }) {
  const routeSlug = getLayoutRouteSlug(layout);

  return (
    <a
      href={`/layouts/${routeSlug}`}
      className="group block rounded-lg border border-border bg-card p-5 transition-colors hover:border-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
    >
      <p className="text-xs uppercase tracking-widest text-accent">{routeSlug}</p>
      <h3 className="mt-3 font-display text-xl text-foreground transition-colors group-hover:text-accent">
        {getLayoutTitle(layout)}
      </h3>
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
        {getLayoutDescription(layout)}
      </p>
    </a>
  );
}
