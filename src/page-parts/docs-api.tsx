// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { SITE_URL } from "@/lib/reference-data";
import {
  getRegistryCategoryConfigs,
  getRegistryIndexUrl,
  REGISTRY_OPF_VERSION,
  REGISTRY_SCHEMA_URL,
} from "@/lib/registry";
import { OPF_CATALOG_KINDS } from "@/lib/opf-catalog.mjs";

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
