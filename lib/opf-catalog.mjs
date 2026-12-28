import { galleryBrand as site } from "./gallery-site.mjs";
// Package catalog routes, display-field allowlists and canonical hashing; no record authoring.
import { createHash } from "node:crypto";

export const SITE_URL = site.origin;
export const CATALOG_INDEX_SCHEMA_ID = "https://openpresentation.org/schema/opf-catalog-index/v1";
export const CATALOG_FORMAT_VERSION = "1";
export const GALLERY_EXTENSION_KEY = "x-gallery";

/**
 * @typedef {object} OpfCatalogKind
 * @property {string} kind URL segment and core `spec/catalogs/<kind>` directory.
 * @property {string} catalogKey Property name under an OPF document's `catalogs`.
 * @property {string} schemaName Core schema name (`@openpresentation/opf/schemas`).
 * @property {string} schemaFile Core schema file under `spec/schemas/`.
 * @property {string} recordSchemaId Record `$schema` value.
 * @property {string | null} dataFile Gallery data file under `data/` (without `.json`).
 * @property {string | null} pagePath Gallery HTML route, when one exists.
 * @property {string[]} indexFields Record fields copied into each index entry.
 * @property {string[]} galleryFields Presentation-only item fields moved into `x-gallery`.
 * @property {Record<string, string>} [excluded] Gallery item ids that are not OPF records, with the reason.
 * @property {(item: Record<string, unknown>) => Record<string, unknown>} [transform] Maps a gallery item to OPF field shapes.
 * @property {string} description Index description.
 */

/** @type {OpfCatalogKind[]} */
export const OPF_CATALOG_KINDS = [
  {
    kind: "audiences",
    catalogKey: "audiences",
    schemaName: "audience",
    schemaFile: "audience.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-audience/v1",
    dataFile: "audiences",
    pagePath: "/audiences",
    indexFields: ["summary"],
    galleryFields: [
      "recommendedChartDensity",
      "recommendedColorSchemeSlugs",
      "recommendedLayoutSlugs",
      "slideCountGuidance",
      "keyDesignPrinciples",
      "industries",
    ],
    description:
      "Catalog of presentation audiences available in the openpresentation.org catalog. Each entry is a lightweight summary; full audience records (seniority, technical fluency, decision power, attention budget, recommended narratives and tones) live in the per-id JSON files alongside this index. Audiences are referenced from OPF documents via audience.",
  },
  {
    kind: "chart-types",
    catalogKey: "chartTypes",
    schemaName: "chartType",
    schemaFile: "chart-type.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-chart-type/v1",
    dataFile: "charts",
    pagePath: "/charts",
    indexFields: ["group"],
    galleryFields: [
      "type",
      "categories",
      "seriesGroups",
      "useSecondaryCategories",
      "workbookRange",
      "columns",
      "dataColumns",
      "helperColumns",
      "sampleData",
      "opfChart",
      "use_case",
      "data_requirements",
      "recommended_color_schemes",
      "pagePreview",
      "pageDescription",
      "when_to_use",
      "when_to_avoid",
      "best_practices",
    ],
    description:
      `Catalog of chart types available in the ${site.host} catalog. Each entry is a lightweight summary; full chart-type records live in the per-id JSON files alongside this index.`,
  },
  {
    kind: "color-schemes",
    catalogKey: "colorSchemes",
    schemaName: "colorScheme",
    schemaFile: "color-scheme.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-color-scheme/v1",
    dataFile: "color-schemes",
    pagePath: "/colors",
    indexFields: [],
    galleryFields: ["usage", "psychology", "moodTags", "industryFit", "wcagAaCompliant", "contrastLevel", "contrastNote"],
    description:
      "Catalog of color schemes available in the openpresentation.org catalog. Each entry is a lightweight summary; full color-scheme records live in the per-id JSON files alongside this index.",
  },
  {
    kind: "font-schemes",
    catalogKey: "fontSchemes",
    schemaName: "fontScheme",
    schemaFile: "font-scheme.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-font-scheme/v1",
    dataFile: "font-schemes",
    pagePath: "/font-schemes",
    indexFields: [],
    galleryFields: [
      "heading",
      "body",
      "style",
      "typeLabel",
      "languageLabel",
      "sampleText",
      "headingWeight",
      "bodyWeight",
      "headingStack",
      "bodyStack",
      "license",
      "webFontFamilies",
      "webFontUrl",
      "webFontPackages",
      "readabilityScore",
      "scope",
      "sourceApp",
      "whenToUse",
      "avoid",
    ],
    // Only `items` are OPF records; the four `legacyItems` pairings stay
    // gallery-only (no OPF id) and are not published.
    description:
      "Catalog of font schemes available in the openpresentation.org catalog. Each entry is a lightweight summary; full font-scheme records live in the per-id JSON files alongside this index.",
  },
  {
    kind: "languages",
    catalogKey: "languages",
    schemaName: "language",
    schemaFile: "language.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-language/v1",
    dataFile: "languages",
    pagePath: "/languages",
    indexFields: ["bcp47"],
    galleryFields: [],
    description:
      "Catalog of languages available in the openpresentation.org catalog. Each entry is a lightweight summary with the canonical BCP-47 tag; full language records live in the per-id JSON files alongside this index.",
  },
  {
    kind: "layouts",
    catalogKey: "layouts",
    schemaName: "layout",
    schemaFile: "layout.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-layout/v2",
    dataFile: "layouts",
    pagePath: "/layouts",
    indexFields: [],
    galleryFields: [
      "slug",
      "label",
      "title",
      "master",
      "masterSlideIndex",
      "groupHash",
      "groupDefault",
      "details",
      "category",
      "zones",
      "spatialCategory",
      "contentTypeTags",
    ],
    description:
      "Catalog of slide layouts available in the openpresentation.org catalog. Each entry is a lightweight summary; full layout records live in the per-id JSON files alongside this index.",
  },
  {
    kind: "narratives",
    catalogKey: "narratives",
    schemaName: "narrative",
    schemaFile: "narrative.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-narrative/v1",
    dataFile: "narratives",
    pagePath: "/narratives",
    indexFields: ["summary", "audienceFit", "duration", "keywords"],
    galleryFields: [
      "bestFor",
      "slideCountRange",
      "rhetoricalTone",
      "exampleDeckTypes",
      "recommendedLayouts",
      "recommendedColorSchemes",
      "example",
    ],
    description:
      "Catalog of narrative templates available in the openpresentation.org catalog. Each entry is a lightweight summary; full beat definitions live in the per-template JSON files alongside this index. Entries are grouped by usage: foundational arcs first, then pitches, sales and GTM, strategy and consulting, storytelling, keynotes and inspiration, rhythm-of-business reviews, data-driven analyses, and workforce reviews.",
  },
  {
    kind: "purposes",
    catalogKey: "purposes",
    schemaName: "purpose",
    schemaFile: "purpose.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-purpose/v1",
    dataFile: "purposes",
    pagePath: "/purposes",
    indexFields: ["summary"],
    galleryFields: [],
    description:
      "Catalog of presentation purposes available in the openpresentation.org catalog. Each entry is a lightweight summary; full purpose records live in the per-id JSON files alongside this index. Purposes are referenced from OPF documents via purpose.",
  },
  {
    kind: "social-platforms",
    catalogKey: "socialPlatforms",
    schemaName: "socialPlatform",
    schemaFile: "social-platform.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-social-platform/v1",
    dataFile: "socials",
    pagePath: "/socials",
    indexFields: ["summary"],
    galleryFields: [],
    description:
      "Catalog of social-media platforms available in the openpresentation.org catalog. Each entry is a lightweight summary; full platform records live in the per-id JSON files alongside this index. The property keys of any Socials object on Organization or Speaker resolve to ids in this catalog.",
  },
  {
    kind: "themes",
    catalogKey: "themes",
    schemaName: "theme",
    schemaFile: "theme.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-theme/v1",
    dataFile: "themes",
    pagePath: "/themes",
    indexFields: ["description"],
    galleryFields: ["mood", "bestFor", "avoid", "references"],
    description:
      "Catalog of themes available in the openpresentation.org catalog. Each entry is a lightweight summary; full theme records live in the per-id JSON files alongside this index.",
  },
  {
    kind: "tones",
    catalogKey: "tones",
    schemaName: "tone",
    schemaFile: "tone.schema.json",
    recordSchemaId: "https://openpresentation.org/schema/opf-tone/v1",
    dataFile: "tones",
    pagePath: "/tones",
    indexFields: ["summary"],
    galleryFields: [],
    description:
      "Catalog of presentation tones available in the openpresentation.org catalog. Each entry is a lightweight summary; full tone records (voice cues, anti-patterns, sample phrases) live in the per-id JSON files alongside this index. Tones are referenced from OPF documents via tone.",
  },
];

export const OPF_CATALOG_KIND_NAMES = OPF_CATALOG_KINDS.map((entry) => entry.kind);

/** @param {string} kind */
export function getOpfCatalogKind(kind) {
  return OPF_CATALOG_KINDS.find((entry) => entry.kind === kind);
}

/**
 * JSON with object keys sorted (JavaScript default string order) and no
 * insignificant whitespace. The hashing input for `contentSha256`.
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const object = /** @type {Record<string, unknown>} */ (value);
    return `{${Object.keys(object)
      .filter((key) => object[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(object[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * Removes top-level `x-*` extension members; the result is the pure OPF record.
 * @template {Record<string, unknown>} T
 * @param {T} record
 * @returns {T}
 */
export function stripExtensions(record) {
  return /** @type {T} */ (
    Object.fromEntries(Object.entries(record).filter(([key]) => !key.startsWith("x-")))
  );
}

/**
 * SHA-256 (hex) of the canonical JSON of the records array, in index order,
 * with every top-level `x-*` member removed from each record.
 * @param {Record<string, unknown>[]} records
 */
export function catalogContentSha256(records) {
  return createHash("sha256")
    .update(canonicalJson(records.map((record) => stripExtensions(record))), "utf8")
    .digest("hex");
}

/** Stable JSON serialization for package-owned published caches. */
export function serializeCatalogJson(value) { return JSON.stringify(value, null, 2) + "\n"; }
