import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { LayoutExplorer } from "@/components/layout-explorer";
import { getLayoutExplorerItem } from "@/lib/layout-examples";
import { DynamicCompositionPreview } from "@/components/dynamic-composition-preview";
import {
  SITE_URL,
  getLayoutDescription,
  getLayoutDetails,
  getLayoutBySlug,
  getLayoutRouteSlug,
  getLayoutContent,
  getLayoutKindLabel,
  getLayoutTags,
  getLayoutTitle,
  layouts,
  type LayoutItem,
  type LayoutZone,
} from "@/lib/reference-data";
import { layoutEntries, layoutStructure } from "@openpresentation/opf/composition";
import { buildOgImageMetadata } from "@/lib/og";
import { regionTree } from "@/lib/region-tree";

export function buildLayoutSeoDescription(layout: LayoutItem) {
  const description = getLayoutDescription(layout).replace(/\s+/g, " ").trim();
  const suffix =
    "Includes OPF zones, layout fields, and copyable configuration.";

  return description.length > 145 ? description : `${description} ${suffix}`;
}
export function humanize(value: string) {
  return value
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
export function getLayoutZones(layout: LayoutItem): LayoutZone[] {
  return (
    layout.zones ??
    layoutEntries(layout).flatMap(({ name, region }) =>
      region
        ? [{ role: region.role, placeholder: `${name}: ${region.accepts.join(", ")}` }]
        : [],
    )
  );
}
export function getRelatedLayouts(layout: LayoutItem, limit = 6) {
  const routeSlug = getLayoutRouteSlug(layout);
  const tags = new Set(getLayoutTags(layout).map((tag) => tag.toLowerCase()));
  const contentTypeTags = new Set(
    (layout.contentTypeTags ?? []).map((tag) => tag.toLowerCase()),
  );
  const content = getLayoutContent(layout);

  return layouts
    .filter((item) => getLayoutRouteSlug(item) !== routeSlug)
    .map((item) => {
      let score = 0;
      if (item.category === layout.category) score += 4;
      const itemContent = getLayoutContent(item);
      if (itemContent.kind === content.kind) score += 3;
      if (itemContent.count === content.count) score += 2;
      if (
        item.spatialCategory &&
        item.spatialCategory === layout.spatialCategory
      )
        score += 2;

      for (const tag of getLayoutTags(item)) {
        if (tags.has(tag.toLowerCase())) score += 1;
      }

      for (const tag of item.contentTypeTags ?? []) {
        if (contentTypeTags.has(tag.toLowerCase())) score += 1;
      }

      return { item, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;

      return getLayoutRouteSlug(a.item).localeCompare(
        getLayoutRouteSlug(b.item),
      );
    })
    .slice(0, limit)
    .map(({ item }) => item);
}
export function buildLayoutJsonLd(layout: LayoutItem, snippet: string) {
  const routeSlug = getLayoutRouteSlug(layout);
  const title = getLayoutTitle(layout);

  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: `${title} Layout`,
    description: buildLayoutSeoDescription(layout),
    identifier: routeSlug,
    url: `${SITE_URL}/layouts/${routeSlug}`,
    isPartOf: {
      "@type": "CreativeWorkSeries",
      name: `${site.name} Layouts`,
      url: `${SITE_URL}/layouts`,
    },
    keywords: [
      ...getLayoutTags(layout),
      getLayoutKindLabel(layout),
      ...(layout.contentTypeTags ?? []),
    ],
    encodingFormat: "application/json",
    text: snippet,
  };
}
export function OpfField({
  label,
  value,
  numeric = false,
}: {
  label: string;
  value: string;
  numeric?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={`mt-1 truncate text-foreground ${
          numeric ? "tabular-nums" : label === "ID" ? "font-mono text-xs" : ""
        }`}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}
