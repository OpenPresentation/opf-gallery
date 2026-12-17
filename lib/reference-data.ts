import { galleryBrand as site, galleryAssetUrl } from "./gallery-site.mjs";
import { layoutContent } from "@openpresentation/opf/composition";
import type { Layout } from "@openpresentation/opf/types";
import layoutsData from "@/data/layouts.json";
import colorSchemesData from "@/data/color-schemes.json";
import fontSchemesData from "@/data/font-schemes.json";
import backgroundsData from "@/data/backgrounds.json";
import narrativesData from "@/data/narratives.json";
import chartsData from "@/data/charts.json";
import themesData from "@/data/themes.json";
import audiencesData from "@/data/audiences.json";
import tonesData from "@/data/tones.json";
import purposesData from "@/data/purposes.json";
import languagesData from "@/data/languages.json";
import socialsData from "@/data/socials.json";
import headersFootersData from "@/data/headers-footers.json";
import blocksData from "@/data/blocks.json";
import imageTreatmentsData from "@/data/image-treatments.json";
import diagramsData from "@/data/diagrams.json";

export const SITE_URL = site.origin;
export const OPF_SCHEMA_URL = "https://openpresentation.org/schema/opf/v1";
export const CATALOG_API_VERSION = "1.0";

/** The layout record's design hints (opf-layout/v2 `design`): the deck's design vocabulary. */
export type LayoutDesign = NonNullable<Layout["design"]>;

export interface LayoutItem {
  $schema: "https://openpresentation.org/schema/opf-layout/v2";
  id: string;
  slug?: string;
  name: string;
  label: string;
  title?: string;
  summary?: string;
  description: string;
  tags: string[];
  master: string;
  masterSlideIndex: number;
  groupHash: string;
  groupDefault: boolean;
  design?: LayoutDesign;
  preview: {
    src?: string;
    thumbnailSrc?: string;
    vectorSrc?: string;
  };
  details?: string;
  category: string;
  zones?: LayoutZone[];
  spatialCategory?: string;
  contentTypeTags?: string[];
  direction?: Layout["direction"];
  anchor?: Layout["anchor"];
  regions: Layout["regions"];
  overflowRegion?: Layout["overflowRegion"];
  composition?: Layout["composition"];
}

export interface LayoutZone {
  role: string;
  placeholder: string;
}

export interface ColorPalette {
  $schema: "https://openpresentation.org/schema/opf-color-scheme/v1";
  id: string;
  name: string;
  summary?: string;
  description: string;
  accent1: string;
  accent2: string;
  accent3: string;
  accent4: string;
  accent5: string;
  accent6: string;
  dark1: string;
  dark2: string;
  light1: string;
  light2: string;
  hyperlink: string;
  followedHyperlink: string;
  /** OPF 0.38 named colors: a hex color or the name of a slot or role. Unset ones take the defaults. */
  good?: string;
  bad?: string;
  neutral?: string;
  highlight?: string;
  muted?: string;
  tags: string[];
  usage: string;
  psychology: string;
  moodTags: string[];
  industryFit: string[];
  wcagAaCompliant: boolean;
  contrastLevel: "AA" | "AAA";
  contrastNote: string;
}

export interface ColorTokens {
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
  background: string;
  textPrimary: string;
  textSecondary: string;
}

export interface ColorSwatch {
  label: string;
  hex: string;
}

export interface FontScheme {
  $schema?: "https://openpresentation.org/schema/opf-font-scheme/v1";
  id?: string;
  slug?: string;
  name: string;
  app?: string;
  major: string;
  minor: string;
  heading: string;
  body: string;
  style: string;
  description: string;
  type: string;
  typeLabel: string;
  scriptGroup: string;
  languageLabel: string;
  languages: string[];
  sampleText: string;
  headingWeight: number;
  bodyWeight: number;
  headingStack: string;
  bodyStack: string;
  license: string;
  webFontFamilies: string[];
  /** Deprecated (FF-31): always null. The upstream font CDN stylesheet URL is no longer mirrored; kept so API consumers that read the field keep working. */
  webFontUrl: null;
  /** FF-31: bundled, pinned sources for webFontFamilies (`@fontsource/roboto@5.3.0`, or `google/fonts/ofl/raleway@<commit>` for unmodified upstream files); the additive replacement for webFontUrl. */
  webFontPackages: string[];
  readabilityScore: number;
  scope: string;
  sourceApp: string;
  textSample?: string;
  whenToUse: string;
  avoid: string;
  legacy?: boolean;
}

export interface FontSchemeRule {
  rule: string;
  explanation: string;
}

export interface FontSchemeSizeGuide {
  element: string;
  size: string;
  purpose: string;
}

export interface BackgroundItem {
  slug: string;
  name: string;
  description: string;
  usage: string;
  preview: string;
  tips: string[];
}

export interface BestPractice {
  title: string;
  description: string;
}

export interface NarrativeBeat {
  id: string;
  name: string;
  description: string;
  /** Gallery and core beats carry these; the core catalog leaves some of them out. */
  instructions?: string;
  /** The beat's slide: Slide.type and Slide.layout (one beat is one slide). */
  type?: string;
  layout?: string;
  options?: {
    multiple?: "1x" | "2x" | "3x" | "4x" | "5x" | "6x";
    showLabel?: boolean;
    showDescription?: boolean;
  };
}

export interface NarrativeItem {
  $schema: string;
  id: string;
  name: string;
  summary: string;
  description: string;
  /** Talk length this narrative suits, in minutes. */
  duration: {
    min: number;
    max: number;
  };
  audienceFit: string[];
  tags: string[];
  beats: NarrativeBeat[];
  /**
   * Gallery presentation fields. The narratives that exist only in the OPF core
   * catalog carry none of them, and their pages leave the matching panels out.
   */
  bestFor?: string;
  slideCountRange?: string;
  rhetoricalTone?: string;
  exampleDeckTypes?: string[];
  recommendedLayouts?: string[];
  recommendedColorSchemes?: string[];
  example?: string;
}

export interface ChartCategory {
  slug: string;
  name: string;
  description: string;
}

export interface ChartCatalogNote {
  title: string;
  detail: string;
}

export type ChartComplexity = "simple" | "calculated" | "hierarchical" | "normalized";

export interface ChartDataColumn {
  name: string;
  role: "categoryLabel" | "series" | "helper";
  type: "string" | "number";
  position?: string;
}

export interface ChartSampleData {
  headers: string[];
  rows: (string | number)[][];
  /** Optional OPF number format per series row (a DataColumn format in the snippet), aligned with `rows`. */
  formats?: (string | null)[];
}

export interface ChartItem {
  $schema: "https://openpresentation.org/schema/opf-chart-type/v1";
  id: string;
  /** Human display name (core's chart-type `name`). */
  name: string;
  description: string;
  type: string;
  group: string;
  groupSort: number;
  complexity: ChartComplexity;
  series: number;
  categories: number;
  seriesGroups: number;
  useSecondaryCategories: boolean;
  workbookRange: string;
  columns: string[];
  dataColumns: ChartDataColumn[];
  helperColumns?: string[];
  sampleData: ChartSampleData;
  /** Optional OPF chart fields the snippet sets beside type and data (FA-15: a combo chart's `lineSeries` and `secondaryAxis`). */
  opfChart?: Record<string, unknown>;
  preview?: {
    src?: string;
    thumbnailSrc?: string;
    vectorSrc?: string;
  };
  use_case: string;
  data_requirements: string;
  recommended_color_schemes: string[];
  when_to_use: string;
  when_to_avoid: string;
  best_practices: string[];
}

/** A theme's variant: the value of `design.variant` (OPF core 0.23.0), a map over the theme's one color scheme. */
export type ThemeVariantValue =
  | "light1" | "light2" | "dark1" | "dark2"
  | { background: "light1" | "light2" | "dark1" | "dark2"; accents?: string[] };

export interface ThemeVariant {
  id: string;
  name: string;
  variant: ThemeVariantValue;
}

export interface ThemeItem {
  $schema: "https://openpresentation.org/schema/opf-theme/v1";
  id: string;
  name: string;
  description: string;
  colorScheme: string;
  fontScheme: string;
  background: "light1" | "light2" | "dark1" | "dark2";
  dimensions: string;
  mood: string;
  bestFor: string[];
  avoid: string[];
  references: {
    defaultLayoutSlug: string;
  };
  /** From gallery 4.0.0: the values of design.variant this theme offers (OPF core 0.23.0). */
  variants?: ThemeVariant[];
}

export interface ToneItem {
  $schema: "https://openpresentation.org/schema/opf-tone/v1";
  id: string;
  name: string;
  summary?: string;
  description?: string;
  voiceCues?: string[];
  avoid?: string[];
  samplePhrases?: string[];
  recommendedNarratives?: string[];
  tags?: string[];
  preview?: {
    src?: string;
    thumbnailSrc?: string;
    vectorSrc?: string;
  };
}

export interface LanguageItem {
  $schema: "https://openpresentation.org/schema/opf-language/v1";
  id: string;
  name: string;
  code?: string;
  bcp47: string;
  direction?: "ltr" | "rtl";
  script?: string;
  fontScheme?: string;
  googleFontScheme?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  preview?: {
    src?: string;
    thumbnailSrc?: string;
    vectorSrc?: string;
  };
}

export interface SocialPlatformItem {
  $schema: "https://openpresentation.org/schema/opf-social-platform/v1";
  id: string;
  name: string;
  summary?: string;
  description?: string;
  baseUrl?: string;
  profileUrlPattern?: string;
  companyUrlPattern?: string;
  handlePrefix?: string;
  handleExample?: string;
  brandColor?: string;
  tags?: string[];
  preview?: {
    src?: string;
    thumbnailSrc?: string;
    vectorSrc?: string;
  };
}

export interface PurposeItem {
  $schema: "https://openpresentation.org/schema/opf-purpose/v1";
  id: string;
  name: string;
  summary: string;
  description: string;
  outcome: string;
  successCriteria: string[];
  recommendedNarratives: string[];
  recommendedTones: string[];
  tags: string[];
}

export type ChartDensity = "low" | "medium" | "high";
export type AudienceSeniority = "ic" | "manager" | "director" | "vp" | "c-suite" | "mixed";
export type AudienceTechnicalFluency = "low" | "medium" | "high" | "mixed";
export type AudienceDecisionPower = "informational" | "advisory" | "decision-maker";

export interface AudienceItem {
  $schema: string;
  id: string;
  name: string;
  summary: string;
  description: string;
  seniority: AudienceSeniority;
  technicalFluency: AudienceTechnicalFluency;
  decisionPower: AudienceDecisionPower;
  attentionBudgetMinutes: number;
  recommendedNarratives: string[];
  recommendedTones: string[];
  tags: string[];
  preview: {
    src?: string;
    thumbnailSrc?: string;
    vectorSrc?: string;
  };
  recommendedChartDensity: ChartDensity;
  recommendedColorSchemeSlugs: string[];
  recommendedLayoutSlugs: string[];
  slideCountGuidance: string;
  keyDesignPrinciples: string[];
  industries: string[];
}

export interface HeaderFooterCategory {
  slug: string;
  name: string;
  description: string;
}

export interface HeaderFooterItem {
  slug: string;
  name: string;
  description: string;
  useCase: string;
  category: string;
  /**
   * The pattern's settings. `slideNumberText`, `headerContent` and `footerContent` are zone texts: OPF `{{ }}`
   * variables ({{slide.number}}, {{deck.slideCount}}, {{slide.section}}, {{organization.name}}) are written
   * into the OPF zone `text` as they are; the single-brace tokens ({date}, {legalLine}, ...) are the pattern's own
   * sample values (lib/opf-snippets.ts).
   */
  config: {
    slideNumbers: boolean;
    slideNumberText: string;
    dateFormat: string | null;
    logoPosition: string | null;
    legalLine: string | null;
    classificationLine: string | null;
    headerContent: string | null;
    footerContent: string | null;
    hideOnTitleSlide: boolean;
  };
  preview: {
    headerLeft: string | null;
    headerCenter: string | null;
    headerRight: string | null;
    footerLeft: string | null;
    footerCenter: string | null;
    footerRight: string | null;
    badge: string | null;
  };
  whenToUse: string;
  whenToAvoid: string;
  bestPractices: string[];
  relatedHowTos: string[];
}

export interface ContentBlockCategory {
  slug: string;
  name: string;
  description: string;
}

export interface ContentBlockItem {
  slug: string;
  name: string;
  category: string;
  description: string;
  useCase: string;
  whenToUse: string;
  whenToAvoid: string;
  slideCount: number;
  density: "minimal" | "balanced" | "dense";
  tone: "formal" | "casual" | "inspirational" | "technical" | "persuasive";
  references: {
    layoutSlug: string;
    colorSchemeSlug: string;
    fontSchemeSlug: string;
    backgroundSlug: string;
    narrativeSlug: string;
  };
  preview: {
    kind: string;
    eyebrow: string;
    headline: string;
    body: string;
    chips: string[];
  };
  opf: {
    purpose: string;
    keyMessages: string[];
    slides: {
      id: string;
      layoutSlug?: string;
      kind: string;
      eyebrow?: string;
      title: string;
      subtitle?: string;
      bullets?: string[];
      metrics?: string[];
      chartType?: "bar" | "column" | "line" | "pie" | "donut" | "area" | "scatter" | "radar" | "waterfall" | "funnel" | "treemap" | "combo";
      table?: {
        headers: string[];
        rows: string[][];
      };
    }[];
  };
  bestPractices: string[];
  opfSnippet?: Record<string, unknown>;
}


export interface ImageTreatmentItem {
  slug: string;
  name: string;
  description: string;
  bestFitContentType: string;
  photographyGuidance: string;
  preview: string;
  bestPractices: string[];
  avoid: string;
  relatedArticleSlugs: string[];
}

export type DiagramSyntax = "mermaid" | "dot" | "plantuml";

/** A representative diagram sample. IDs identify examples; syntax selects the reader, and families may be shared. */
export interface DiagramItem {
  id: string;
  name: string;
  /** Source reader and Markdown fence; omission in an OPF document defaults to Mermaid. */
  syntax: DiagramSyntax;
  /** The language family or shared renderer family; several samples may use the same family. */
  family: string;
  /** When to use this family, in one sentence. */
  description: string;
  /** The sample's text alternative (`diagram.alt`). */
  alt: string;
  /** The sample's source (`diagram.source`), interpreted by `syntax`. */
  source: string;
}

export const layouts = layoutsData.items as unknown as LayoutItem[];

export const colorPalettes = colorSchemesData.items as ColorPalette[];
export const colorBestPractices = colorSchemesData.bestPractices as BestPractice[];
export const colorLegacyAliases = colorSchemesData.legacyAliases as Record<string, string>;

export const fontSchemes = fontSchemesData.items as FontScheme[];
export const legacyFontSchemes = fontSchemesData.legacyItems as FontScheme[];
export const allFontSchemes = [...fontSchemes, ...legacyFontSchemes];
export const fontSchemeRules = fontSchemesData.rules as FontSchemeRule[];
export const fontSchemeSizeGuide = fontSchemesData.sizeGuide as FontSchemeSizeGuide[];

export const backgroundItems = backgroundsData.items as BackgroundItem[];
export const backgroundBestPractices = backgroundsData.bestPractices as BestPractice[];

// Core narratives may omit `description`; their `summary` is the prose the pages and API show in its place.
export const narrativeItems = (narrativesData.items as (Omit<NarrativeItem, "description"> & { description?: string })[]).map(
  (item): NarrativeItem => ({ ...item, description: item.description ?? item.summary }),
);

export const chartItems = chartsData.items.map(item => {
  const preview = {
    ...item.preview,
    src: galleryAssetUrl(item.preview.src),
    vectorSrc: galleryAssetUrl(item.preview.vectorSrc),
  };
  return { ...item, pagePreview: preview, preview, description: item.description ?? item.name };
}) as unknown as ChartItem[];
export const chartCategories = chartsData.categories as ChartCategory[];
export const chartNotes = chartsData.notes as ChartCatalogNote[];

export const themeItems = themesData.items.map(item => ({...item, background: item.background.slot})) as ThemeItem[];
export const themeBestPractices = themesData.bestPractices as BestPractice[];

export const audienceItems = audiencesData.items as AudienceItem[];
export const audienceBestPractices = audiencesData.bestPractices as BestPractice[];

export const toneItems = tonesData.items as ToneItem[];

export const purposeItems = purposesData.items as PurposeItem[];

export const languageItems = languagesData.items as LanguageItem[];

export const socialPlatformItems = socialsData.items as SocialPlatformItem[];

export const headerFooterItems = headersFootersData.items as HeaderFooterItem[];
export const headerFooterCategories = headersFootersData.categories as HeaderFooterCategory[];
export const headerFooterBestPractices = headersFootersData.bestPractices as BestPractice[];

// OPF snippets are built on the server (lib/catalog-api.ts, detail pages), not at
// import: client components import this module for catalog data.
export const contentBlockItems = blocksData.items as ContentBlockItem[];
export const contentBlockCategories = blocksData.categories as ContentBlockCategory[];
export const contentBlockBestPractices = blocksData.bestPractices as BestPractice[];

// The OPF snippet is built on demand by lib/image-treatment-snippets.ts (server only).
export const imageTreatmentItems = imageTreatmentsData.items as ImageTreatmentItem[];
export const imageTreatmentBestPractices = imageTreatmentsData.bestPractices as BestPractice[];

export const diagramItems = diagramsData.items as DiagramItem[];
export const diagramBestPractices = diagramsData.bestPractices as BestPractice[];

export const catalogDimensions = [
  {
    slug: "layouts",
    name: "Layouts",
    description: "Slide layout templates: one ordered list of regions, nested splits, and content flow.",
    pagePath: "/layouts",
    apiPath: "/api/layouts.json",
    opfSchemaName: "Slide.layout",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Slide/properties/layout`,
    category: layoutsData.category,
    source: layoutsData.source,
    items: layouts,
  },
  {
    slug: "color-schemes",
    name: "Color Schemes",
    description: "Presentation color schemes: primary, secondary, accent, background, and supporting tones.",
    pagePath: "/colors",
    apiPath: "/api/color-schemes.json",
    opfSchemaName: "design.colorScheme",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Design/properties/colorScheme`,
    category: colorSchemesData.category,
    source: colorSchemesData.source,
    items: colorPalettes,
    bestPractices: colorBestPractices,
    legacyAliases: colorLegacyAliases,
  },
  {
    slug: "font-schemes",
    name: "Font Schemes",
    description: "Heading and body type pairings that OPF documents can reference by scheme name.",
    pagePath: "/font-schemes",
    apiPath: "/api/font-schemes.json",
    opfSchemaName: "design.fontScheme",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Design/properties/fontScheme`,
    category: fontSchemesData.category,
    items: fontSchemes,
    legacyItems: legacyFontSchemes,
    rules: fontSchemeRules,
    sizeGuide: fontSchemeSizeGuide,
  },
  {
    slug: "backgrounds",
    name: "Backgrounds",
    description: "Slide background styles including solid, gradient, geometric, photographic, abstract, and textured treatments.",
    pagePath: "/backgrounds",
    apiPath: "/api/backgrounds.json",
    opfSchemaName: "design.background",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Background`,
    category: backgroundsData.category,
    items: backgroundItems,
    bestPractices: backgroundBestPractices,
  },
  {
    slug: "narratives",
    name: "Narratives",
    description: "Story structures and frameworks for sequencing slides around a persuasive arc.",
    pagePath: "/narratives",
    apiPath: "/api/narratives.json",
    opfSchemaName: "narrative",
    opfSchemaUrl: "https://openpresentation.org/schema/opf-narrative/v1",
    category: narrativesData.category,
    items: narrativeItems,
  },
  {
    slug: "charts",
    name: "Charts",
    description: "Chart type definitions, data requirements, OPF base-type coverage, and usage guidance for presentation data stories.",
    pagePath: "/charts",
    apiPath: "/api/charts.json",
    opfSchemaName: "OPF Chart Preset",
    opfSchemaUrl: "https://openpresentation.org/schema/opf-chart-type/v1",
    category: chartsData.category,
    items: chartItems,
    categories: chartCategories,
    notes: chartNotes,
    inventoryNote: chartsData.inventoryNote,
    lastResearched: chartsData.lastResearched,
  },
  {
    slug: "themes",
    name: "Themes",
    description: "Complete OPF design themes that bundle color, font, background, and default layout references.",
    pagePath: "/themes",
    apiPath: "/api/themes.json",
    opfSchemaName: "design.theme",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Design/properties/theme`,
    category: themesData.category,
    items: themeItems,
    bestPractices: themeBestPractices,
    source: themesData.source,
  },
  {
    slug: "audiences",
    name: "Audiences",
    description: "Audience profiles that guide OPF generation hints, recommended tones, density, narrative, color, and layout choices.",
    pagePath: "/audiences",
    apiPath: "/api/audiences.json",
    opfSchemaName: "audience",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Audience`,
    category: audiencesData.category,
    items: audienceItems,
    bestPractices: audienceBestPractices,
    lastResearched: audiencesData.lastResearched,
    note: audiencesData.note,
  },
  {
    slug: "tones",
    name: "Tones",
    description: "Presentation voice profiles that shape OPF generation cues, anti-patterns, sample phrasing, and narrative fit.",
    pagePath: "/tones",
    apiPath: "/api/tones.json",
    opfSchemaName: "tone",
    opfSchemaUrl: "https://openpresentation.org/schema/opf-tone/v1",
    category: tonesData.category,
    items: toneItems,
    lastResearched: tonesData.lastResearched,
    note: tonesData.note,
    source: tonesData.source,
  },
  {
    slug: "purposes",
    name: "Purposes",
    description: "Presentation purposes that state what a deck should achieve, with its outcome, success criteria, and the narratives and tones that fit.",
    pagePath: "/purposes",
    apiPath: "/api/purposes.json",
    opfSchemaName: "purpose",
    opfSchemaUrl: "https://openpresentation.org/schema/opf-purpose/v1",
    category: purposesData.category,
    items: purposeItems,
    lastResearched: purposesData.lastResearched,
    note: purposesData.note,
    source: purposesData.source,
  },
  {
    slug: "languages",
    name: "Languages",
    description:
      "The languages OPF knows: the BCP-47 tag a deck's language field takes, its script, direction and default font-scheme hints.",
    pagePath: "/languages",
    apiPath: "/api/languages.json",
    opfSchemaName: "language",
    opfSchemaUrl: "https://openpresentation.org/schema/opf-language/v1",
    category: languagesData.category,
    items: languageItems,
    lastResearched: languagesData.lastResearched,
    note: languagesData.note,
    source: languagesData.source,
  },
  {
    slug: "socials",
    name: "Socials",
    description:
      "Social platform records that resolve OPF Organization.socials and Speaker.socials keys into brand colors, handle prefixes, and URL patterns.",
    pagePath: "/socials",
    apiPath: "/api/socials.json",
    opfSchemaName: "catalogs.socialPlatforms",
    opfSchemaUrl: "https://openpresentation.org/schema/opf-social-platform/v1",
    category: socialsData.category,
    items: socialPlatformItems,
    lastResearched: socialsData.lastResearched,
    note: socialsData.note,
    source: socialsData.source,
  },
  {
    slug: "headers-footers",
    name: "Headers & Footers",
    description:
      "Header and footer configurations for slide numbers, dates, logos, legal lines, and classification markers.",
    pagePath: "/headers-footers",
    apiPath: "/api/headers-footers.json",
    opfSchemaName: "design.header / design.footer",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/HeaderFooter`,
    category: headersFootersData.category,
    items: headerFooterItems,
    categories: headerFooterCategories,
    bestPractices: headerFooterBestPractices,
    inventoryNote: headersFootersData.inventoryNote,
    lastResearched: headersFootersData.lastResearched,
  },
  {
    slug: "blocks",
    name: "Content Blocks",
    description: "Pre-composed OPF slide sections such as pitch intros, KPI dashboards, comparisons, timelines, quote slides, and closing CTAs.",
    pagePath: "/blocks",
    apiPath: "/api/blocks.json",
    opfSchemaName: "Presentation.slides[]",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Slide`,
    category: blocksData.category,
    items: contentBlockItems,
    categories: contentBlockCategories,
    bestPractices: contentBlockBestPractices,
    inventoryNote: blocksData.inventoryNote,
    lastResearched: blocksData.lastResearched,
  },
  {
    slug: "image-treatments",
    name: "Image Treatments",
    description: "Image placement, crop, overlay, mask, caption, and filter patterns for OPF slides.",
    pagePath: "/image-treatments",
    apiPath: "/api/image-treatments.json",
    opfSchemaName: "Image blocks and image backgrounds",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Slide/properties/image`,
    category: imageTreatmentsData.category,
    items: imageTreatmentItems,
    bestPractices: imageTreatmentBestPractices,
    lastResearched: imageTreatmentsData.lastResearched,
    note: imageTreatmentsData.note,
  },
  {
    slug: "diagrams",
    name: "Diagrams",
    description: "Mermaid, Graphviz DOT and PlantUML samples as OPF diagrams, drawn by the shared engine in the deck's own fonts and colors.",
    pagePath: "/diagrams",
    apiPath: "/api/diagrams.json",
    opfSchemaName: "diagram",
    opfSchemaUrl: `${OPF_SCHEMA_URL}#/$defs/Diagram`,
    category: diagramsData.category,
    items: diagramItems,
    bestPractices: diagramBestPractices,
    lastResearched: diagramsData.lastResearched,
    note: diagramsData.note,
  },
] as const;

export type CatalogDimensionSlug = (typeof catalogDimensions)[number]["slug"];

export function getColorRouteSlug(palette: ColorPalette) {
  return getCatalogItemRouteSlug(palette);
}

export function getFontSchemeRouteSlug(scheme: FontScheme) {
  return getCatalogItemRouteSlug(scheme);
}

export function getThemeRouteSlug(theme: ThemeItem) {
  return getCatalogItemRouteSlug(theme);
}

export function getCatalogDimensionByEndpoint(endpoint: string) {
  if (!endpoint.endsWith(".json")) {
    return undefined;
  }

  const slug = endpoint.slice(0, -5);

  return catalogDimensions.find((dimension) => dimension.slug === slug);
}

export function buildCatalogEnvelope<T extends {
  slug: string; name: string; description: string; pagePath: string; apiPath: string;
  opfSchemaName: string; opfSchemaUrl: string; category: string; items: readonly unknown[];
}>(dimension: T) {
  const {
    slug,
    name,
    description,
    pagePath,
    apiPath,
    opfSchemaName,
    opfSchemaUrl,
    category,
    items,
    ...supportingData
  } = dimension;

  return {
    version: CATALOG_API_VERSION,
    dimension: slug,
    items,
    name,
    description,
    category,
    routes: {
      web: `${SITE_URL}${pagePath}`,
      api: `${SITE_URL}${apiPath}`,
    },
    opfSchema: {
      name: opfSchemaName,
      url: opfSchemaUrl,
    },
    ...supportingData,
  };
}

export function getCatalogItemRouteSlug(item: { slug?: string; id?: string }) {
  const routeSlug = item.slug ?? item.id;

  if (!routeSlug) {
    throw new Error("Catalog item is missing a route identifier.");
  }

  return routeSlug;
}

export function getCanonicalColorSlug(slug: string) {
  return colorLegacyAliases[slug] ?? slug;
}

export function getColorSwatches(palette: ColorPalette): ColorSwatch[] {
  return [
    { label: "accent1", hex: palette.accent1 },
    { label: "accent2", hex: palette.accent2 },
    { label: "accent3", hex: palette.accent3 },
    { label: "accent4", hex: palette.accent4 },
    { label: "accent5", hex: palette.accent5 },
    { label: "accent6", hex: palette.accent6 },
    { label: "dark1", hex: palette.dark1 },
    { label: "dark2", hex: palette.dark2 },
    { label: "light1", hex: palette.light1 },
    { label: "light2", hex: palette.light2 },
    { label: "hyperlink", hex: palette.hyperlink },
    { label: "followedHyperlink", hex: palette.followedHyperlink },
  ];
}

export const NAMED_COLOR_NAMES = ["good", "bad", "neutral", "highlight", "muted"] as const;
export type NamedColorName = (typeof NAMED_COLOR_NAMES)[number];

/** OPF's defaults for a named color the scheme leaves unset (core `NAMED_COLOR_DEFAULTS`). */
export const NAMED_COLOR_DEFAULTS: Record<Exclude<NamedColorName, "muted">, string> = {
  good: "accent5",
  bad: "accent4",
  neutral: "accent6",
  highlight: "accent1",
};

export interface NamedColorSwatch extends ColorSwatch {
  /** What the scheme says (a slot, a role or a hex), or the default it falls back to. */
  takes: string;
  /** True when the scheme sets the name itself. */
  explicit: boolean;
}

function mixHex(from: string, to: string, amount: number): string {
  const rgb = (hex: string) => {
    const h = hex.replace("#", "");
    const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h.slice(0, 6);
    return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16));
  };
  const a = rgb(from);
  const b = rgb(to);
  return `#${a
    .map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** The hex a slot or role name stands for on a light slide (the scheme's own color map). */
function slotHex(palette: ColorPalette, ref: string): string | undefined {
  if (ref.startsWith("#")) return ref;
  // The roles a built-in scheme can name, as a theme with the default color map draws them.
  const roles: Record<string, string> = {
    background: palette.light1,
    surface: palette.light2,
    text: palette.dark1,
    textSecondary: palette.dark2,
  };
  return roles[ref] ?? (palette as unknown as Record<string, string | undefined>)[ref];
}

/**
 * The five named colors of a scheme as they show on a light slide. Muted with no value of its own
 * is the text color mixed 70% toward the background, the tint OPF draws through the color map.
 */
export function getNamedColorSwatches(palette: ColorPalette): NamedColorSwatch[] {
  return NAMED_COLOR_NAMES.map((name) => {
    const own = palette[name];
    if (name === "muted" && !own) {
      return {
        label: name,
        hex: mixHex(palette.light1, palette.dark1, 0.3),
        takes: "tint of text",
        explicit: false,
      };
    }
    const takes = own ?? NAMED_COLOR_DEFAULTS[name as Exclude<NamedColorName, "muted">];
    return { label: name, hex: slotHex(palette, takes) ?? palette.accent1, takes, explicit: own !== undefined };
  });
}

export function getColorAccentSwatches(palette: ColorPalette): ColorSwatch[] {
  return getColorSwatches(palette).slice(0, 6);
}

export function getColorTokens(palette?: ColorPalette): ColorTokens {
  if (!palette) {
    return {
      primary: "#1a202c",
      secondary: "#4a5568",
      accent: "#ed8936",
      surface: "#f7fafc",
      background: "#ffffff",
      textPrimary: "#1a202c",
      textSecondary: "#4a5568",
    };
  }

  return {
    primary: palette.accent1,
    secondary: palette.accent2,
    accent: palette.accent4,
    surface: palette.light2,
    background: palette.light1,
    textPrimary: palette.dark1,
    textSecondary: palette.dark2,
  };
}

export function getThemePreview(theme: ThemeItem) {
  const colorScheme = getColorBySlug(theme.colorScheme);
  const background = colorScheme?.[theme.background] ?? "#ffffff";
  const isDark = getRelativeLuminance(background) < 0.35;

  return {
    background,
    text: isDark ? (colorScheme?.light1 ?? "#ffffff") : (colorScheme?.dark1 ?? "#1a202c"),
    primary: colorScheme?.accent1 ?? "#1a202c",
    accent: colorScheme?.accent4 ?? colorScheme?.accent1 ?? "#ed8936",
    surface: isDark ? (colorScheme?.dark2 ?? "#2d3748") : (colorScheme?.light2 ?? "#f7fafc"),
  };
}

function getRelativeLuminance(hex: string) {
  const channels = hex
    .replace("#", "")
    .match(/.{2}/g)
    ?.map((channel) => {
      const value = parseInt(channel, 16) / 255;
      return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    });

  if (!channels) return 1;

  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function getLayoutRouteSlug(layout: LayoutItem) {
  return getCatalogItemRouteSlug(layout);
}

export function getLayoutTitle(layout: LayoutItem) {
  return layout.label ?? layout.title ?? layout.name ?? getLayoutRouteSlug(layout);
}

export function getLayoutDescription(layout: LayoutItem) {
  return layout.description ?? layout.summary ?? "";
}

export function getLayoutDetails(layout: LayoutItem) {
  return layout.details ?? getLayoutDescription(layout);
}

/** What the layout holds, derived from its regions (core layoutContent): the one content-kind vocabulary. */
export function getLayoutContent(layout: LayoutItem) {
  return layoutContent(layout);
}

/** The content kind as a display label ("metric" is "Metric"). */
export function getLayoutKindLabel(layout: LayoutItem) {
  const { kind } = layoutContent(layout);
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

export function getLayoutTags(layout: LayoutItem) {
  return [...new Set([getLayoutKindLabel(layout), ...(layout.tags ?? [])])];
}

export function getLayoutBySlug(slug: string) {
  return layouts.find((item) => getLayoutRouteSlug(item) === slug);
}

export function getColorBySlug(slug: string) {
  const canonicalSlug = getCanonicalColorSlug(slug);
  return colorPalettes.find((item) => getColorRouteSlug(item) === canonicalSlug);
}

export function getFontSchemeBySlug(slug: string) {
  return allFontSchemes.find((item) => getFontSchemeRouteSlug(item) === slug);
}

export function getBackgroundBySlug(slug: string) {
  return backgroundItems.find((item) => item.slug === slug);
}

export function getNarrativeBySlug(slug: string) {
  return narrativeItems.find((item) => item.id === slug);
}

export function getChartBySlug(slug: string) {
  return chartItems.find((item) => item.id === slug);
}

export function getThemeBySlug(slug: string) {
  return themeItems.find((item) => getThemeRouteSlug(item) === slug);
}

export function getAudienceBySlug(slug: string) {
  return audienceItems.find((item) => item.id === slug);
}

export function getToneBySlug(slug: string) {
  return toneItems.find((item) => item.id === slug);
}

export function getPurposeBySlug(slug: string) {
  return purposeItems.find((item) => item.id === slug);
}

export function getLanguageBySlug(slug: string) {
  return languageItems.find((item) => item.id === slug);
}

/** The language page for a BCP-47 tag (`en-US`), the value a document's `language` and a font scheme's languages carry. */
export function getLanguageByTag(tag: string) {
  return languageItems.find((item) => item.bcp47 === tag);
}

export function getSocialPlatformBySlug(slug: string) {
  return socialPlatformItems.find((item) => item.id === slug);
}

export function getHeaderFooterBySlug(slug: string) {
  return headerFooterItems.find((item) => item.slug === slug);
}

export function getContentBlockBySlug(slug: string) {
  return contentBlockItems.find((item) => item.slug === slug);
}

export function getImageTreatmentBySlug(slug: string) {
  return imageTreatmentItems.find((item) => item.slug === slug);
}

export function getDiagramBySlug(slug: string) {
  return diagramItems.find((item) => item.id === slug);
}
