// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { SITE_URL } from "@/lib/reference-data";
import {
  getRegistryCategoryConfigs,
  getRegistryIndexUrl,
  REGISTRY_OPF_VERSION,
  REGISTRY_SCHEMA_URL,
} from "@/lib/registry";
import { OPF_CATALOG_KINDS } from "@/lib/opf-catalog.mjs";

export const pictureSearchExample = `GET ${SITE_URL}/api/pictures?q=sales+regions&limit=1

{
  "query": "sales regions",
  "total": 6,
  "count": 1,
  "pictures": [{
    "name": "opf-maps:sales-regions",
    "title": "Sales regions: NA, LATAM, EMEA, APAC",
    "gallery": "maps",
    "license": "CC0-1.0",
    "use": "Free, also for client work",
    "file": "${SITE_URL}/libraries/opf-maps/sales-regions.svg",
    "page": "${SITE_URL}/maps/opf-maps/sales-regions"
  }]
}`;
export const pictureSearchFields = [
  ["q", "What the picture shows: \"sales regions\", \"rocket\", \"slack logo\"."],
  ["gallery", "photos, icons, logos, maps, flags, backgrounds, graphics, illustrations, stickers or motion."],
  ["library", "One library by its id, for example lucide or opf-maps."],
  ["shape", "wide, tall or square."],
  ["colors", "one or many. One-color pictures can take a color of the deck."],
  ["license", "For example CC0-1.0, when no notice may be needed."],
  ["limit, offset", "Up to 100 at a time; 20 if you ask for none."],
  ["per_gallery", "At most this many from each gallery, for a mixed list."],
];
export const envelopeExample = `{
  "version": "1.0",
  "dimension": "color-schemes",
  "items": [ ... ],
  "name": "Color Schemes",
  "description": "...",
  "routes": {
    "web": "${SITE_URL}/colors",
    "api": "${SITE_URL}/api/color-schemes.json"
  },
  "opfSchema": {
    "name": "design.colorScheme",
    "url": "https://openpresentation.org/schema/opf/v1#/$defs/Design/properties/colorScheme"
  }
}`;
export const registryIndexExample = `{
  "$schema": "${REGISTRY_SCHEMA_URL}",
  "opf_version": "${REGISTRY_OPF_VERSION}",
  "items": [
    {
      "name": "two-column",
      "type": "registry:layout",
      "registry_url": "${SITE_URL}/registry/layouts/two-column.json",
      "dependencies": [],
      "opf_version": "${REGISTRY_OPF_VERSION}"
    }
  ]
}`;
export const descriptorFields = [
  ["name", "Stable item name; matches the gallery slug."],
  ["type", "Registry item type, e.g. registry:layout or registry:color-scheme."],
  ["registry_url", "Canonical URL of this descriptor."],
  ["slug / category", "Route slug and registry category."],
  ["description", "Human-readable summary of the design choice."],
  ["web_url", "The browsable gallery page for the item."],
  ["opf", "Copyable OPF snippet(s) — the same JSON shown on the gallery page."],
  ["copy_targets", "Pre-rendered copy payloads (e.g. raw OPF JSON) with content types."],
  ["metadata", "Dimension-specific metadata such as tags, categories, or source info."],
  ["dependencies", "Slugs of other registry items this item references."],
  ["opf_version", "Catalog API version the descriptor was generated against."],
];
export function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-border bg-card px-4 py-4 text-xs font-mono leading-relaxed text-foreground">
      <code>{code}</code>
    </pre>
  );
}
