import { galleryBrand as site } from "./gallery-site.mjs";
import {
  CATALOG_API_VERSION,
  SITE_URL,
  catalogDimensions,
  getCatalogItemRouteSlug,
  type CatalogDimensionSlug,
  type FontScheme,
  type ThemeItem,
} from "@/lib/reference-data";
import { buildCatalogItemOpfSnippet } from "@/lib/opf-item-snippets";
import { buildSchemeFontReplacements } from "@/lib/font-replacements";
import { buildPlaygroundUrl, type OpfDimension } from "@/lib/opf-snippets";

export const REGISTRY_SCHEMA_URL = "https://pptx.dev/schema/registry.schema.json";
export const REGISTRY_OPF_VERSION = CATALOG_API_VERSION;

export const REGISTRY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  "Access-Control-Allow-Origin": "*",
  "X-Content-Type-Options": "nosniff",
} as const;

export type RegistryCategory =
  | "layouts"
  | "color-schemes"
  | "font-schemes"
  | "backgrounds"
  | "narratives"
  | "charts"
  | "themes";

export type RegistryItemType =
  | "registry:layout"
  | "registry:color-scheme"
  | "registry:font-scheme"
  | "registry:background"
  | "registry:narrative"
  | "registry:chart"
  | "registry:theme";

type CatalogDimension = (typeof catalogDimensions)[number];
type CatalogItem = CatalogDimension["items"][number];

interface RegistryCategoryConfig {
  sourceSlug: CatalogDimensionSlug;
  category: RegistryCategory;
  type: RegistryItemType;
  opfDimension: OpfDimension;
}

export interface RegistryIndexItem {
  name: string;
  type: RegistryItemType;
  registry_url: string;
  dependencies: string[];
  opf_version: string;
}

export interface RegistryOpfSnippet {
  name: "default";
  label: string;
  language: "json";
  source: string;
  value: unknown;
}

export interface RegistryCopyTarget {
  name: string;
  label: string;
  content_type: string;
  value: string;
}

export interface RegistryDescriptor extends RegistryIndexItem {
  $schema: string;
  slug: string;
  category: RegistryCategory;
  description: string;
  web_url: string;
  opf: RegistryOpfSnippet[];
  copy_targets: RegistryCopyTarget[];
  metadata: Record<string, unknown>;
}

const REGISTRY_CATEGORIES = [
  {
    sourceSlug: "layouts",
    category: "layouts",
    type: "registry:layout",
    opfDimension: "layouts",
  },
  {
    sourceSlug: "color-schemes",
    category: "color-schemes",
    type: "registry:color-scheme",
    opfDimension: "color-schemes",
  },
  {
    sourceSlug: "font-schemes",
    category: "font-schemes",
    type: "registry:font-scheme",
    opfDimension: "font-schemes",
  },
  {
    sourceSlug: "backgrounds",
    category: "backgrounds",
    type: "registry:background",
    opfDimension: "backgrounds",
  },
  {
    sourceSlug: "narratives",
    category: "narratives",
    type: "registry:narrative",
    opfDimension: "narratives",
  },
  {
    sourceSlug: "charts",
    category: "charts",
    type: "registry:chart",
    opfDimension: "charts",
  },
  {
    sourceSlug: "themes",
    category: "themes",
    type: "registry:theme",
    opfDimension: "themes",
  },
] as const satisfies readonly RegistryCategoryConfig[];

export function buildRegistryUrl(category: RegistryCategory, slug: string) {
  return `${SITE_URL}/registry/${category}/${slug}.json`;
}

export function getRegistryIndexUrl() {
  return `${SITE_URL}/registry.json`;
}

export function getRegistryCategoryConfigs() {
  return REGISTRY_CATEGORIES;
}

export function getRegistryCategoryForSourceSlug(sourceSlug: string) {
  return REGISTRY_CATEGORIES.find((config) => config.sourceSlug === sourceSlug)?.category;
}

export function getRegistryStaticParams() {
  return REGISTRY_CATEGORIES.flatMap((config) =>
    getRegistryDimension(config).items.map((item) => ({
      category: config.category,
      slug: getCatalogItemRouteSlug(item),
    })),
  );
}

export function getRegistryItemUrls() {
  return getRegistryStaticParams().map(({ category, slug }) => buildRegistryUrl(category, slug));
}

export function buildRegistryIndex() {
  return {
    $schema: REGISTRY_SCHEMA_URL,
    name: `${site.name} OPF Registry`,
    registry_url: getRegistryIndexUrl(),
    opf_version: REGISTRY_OPF_VERSION,
    items: REGISTRY_CATEGORIES.flatMap((config) =>
      getRegistryDimension(config).items.map((item) => buildRegistryIndexItem(config, item)),
    ),
  };
}

export function buildRegistryDescriptor(category: string, slug: string) {
  const config = getRegistryCategoryConfig(category);

  if (!config) {
    return undefined;
  }

  const dimension = getRegistryDimension(config);
  const normalizedSlug = slug.endsWith(".json") ? slug.slice(0, -5) : slug;
  const item = dimension.items.find((candidate) => getCatalogItemRouteSlug(candidate) === normalizedSlug);

  if (!item) {
    return undefined;
  }

  const indexItem = buildRegistryIndexItem(config, item);
  const opf = buildRegistryOpfSnippets(config, item);
  const routeSlug = getCatalogItemRouteSlug(item);
  const webUrl = buildWebUrl(dimension, routeSlug);

  return {
    $schema: REGISTRY_SCHEMA_URL,
    ...indexItem,
    slug: routeSlug,
    category: config.category,
    description: getItemDescription(item),
    web_url: webUrl,
    opf,
    copy_targets: buildCopyTargets(indexItem.registry_url, webUrl, opf),
    metadata: buildMetadata(config, dimension, item),
  } satisfies RegistryDescriptor;
}

function getRegistryCategoryConfig(category: string) {
  return REGISTRY_CATEGORIES.find((config) => config.category === category);
}

function getRegistryDimension(config: RegistryCategoryConfig) {
  const dimension = catalogDimensions.find((candidate) => candidate.slug === config.sourceSlug);

  if (!dimension) {
    throw new Error(`Registry category ${config.category} references missing catalog dimension ${config.sourceSlug}.`);
  }

  return dimension;
}

function buildRegistryIndexItem(config: RegistryCategoryConfig, item: CatalogItem): RegistryIndexItem {
  const routeSlug = getCatalogItemRouteSlug(item);

  return {
    name: getItemName(item),
    type: config.type,
    registry_url: buildRegistryUrl(config.category, routeSlug),
    dependencies: buildDependencyUrls(config, item),
    opf_version: REGISTRY_OPF_VERSION,
  };
}

function buildDependencyUrls(config: RegistryCategoryConfig, item: CatalogItem) {
  if (config.category !== "themes") {
    return [];
  }

  const theme = item as ThemeItem;

  return [
    buildRegistryUrl("color-schemes", theme.colorScheme),
    buildRegistryUrl("font-schemes", theme.fontScheme),
    buildRegistryUrl("layouts", theme.references.defaultLayoutSlug),
  ];
}

function buildRegistryOpfSnippets(config: RegistryCategoryConfig, item: CatalogItem): RegistryOpfSnippet[] {
  // Same document as the item's detail page and the visual editor.
  const routeSlug = getCatalogItemRouteSlug(item);
  const snippet = buildCatalogItemOpfSnippet(config.opfDimension, routeSlug);
  if (!snippet) throw new Error(`No OPF snippet for registry item ${config.opfDimension}:${routeSlug}`);
  return [buildRegistryOpfSnippet(snippet)];
}

function buildRegistryOpfSnippet(source: string): RegistryOpfSnippet {
  return {
    name: "default",
    label: "Default OPF snippet",
    language: "json",
    source,
    value: JSON.parse(source) as unknown,
  };
}

function buildCopyTargets(registryUrl: string, webUrl: string, opf: RegistryOpfSnippet[]) {
  return [
    {
      name: "registry_url",
      label: "Registry URL",
      content_type: "text/plain",
      value: registryUrl,
    },
    {
      name: "web_url",
      label: "Gallery URL",
      content_type: "text/plain",
      value: webUrl,
    },
    ...opf.map((snippet) => ({
      name: `opf:${snippet.name}`,
      label: snippet.label,
      content_type: "application/json",
      value: snippet.source,
    })),
  ];
}

function buildMetadata(config: RegistryCategoryConfig, dimension: CatalogDimension, item: CatalogItem) {
  const metadata: Record<string, unknown> = {
    category: config.category,
    source_dimension: dimension.slug,
    slug: getCatalogItemRouteSlug(item),
    page_url: buildWebUrl(dimension, getCatalogItemRouteSlug(item)),
    api_url: `${SITE_URL}${dimension.apiPath}`,
    playground_url: buildPlaygroundUrl(config.opfDimension, getCatalogItemRouteSlug(item)),
    opf_schema: {
      name: dimension.opfSchemaName,
      url: dimension.opfSchemaUrl,
    },
    source: item,
  };

  if (config.category === "font-schemes") {
    // Additive: which open font a preview uses for each role; a PPTX always names the selected font.
    metadata.font_replacements = buildSchemeFontReplacements(item as FontScheme);
  }

  return metadata;
}

function buildWebUrl(dimension: CatalogDimension, slug: string) {
  return `${SITE_URL}${dimension.pagePath}/${slug}`;
}

function getItemName(item: CatalogItem) {
  const namedItem = item as { slug?: string; id?: string; label?: string; name?: string; title?: string; style?: string };

  return namedItem.label ?? namedItem.name ?? namedItem.title ?? namedItem.style ?? getCatalogItemRouteSlug(namedItem);
}

function getItemDescription(item: CatalogItem) {
  const describedItem = item as { description?: string };

  return describedItem.description ?? "";
}
