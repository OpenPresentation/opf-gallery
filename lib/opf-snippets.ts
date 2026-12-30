import { galleryBrand as site } from "./gallery-site.mjs";
import { validate } from "@openpresentation/opf/validator";
import { toMarkdown } from "@openpresentation/opf/markdown";
import { embedGalleryRecords } from "@/lib/gallery-catalog";
import { getLayoutRecord, layoutExampleSlide, layoutNeedsLogo, SAMPLE_ORGANIZATION, sampleImage } from "@/lib/layout-contracts";
import { opfReferenceLayerEnabled } from "@/lib/opf-core-version";
import galleryFonts from "@/data/font-schemes.json";
import headersFootersData from "@/data/headers-footers.json";
import diagramsData from "@/data/diagrams.json";
import { diagramPayload } from "@/lib/diagram-content";
import galleryLanguages from "@/data/languages.json";
import { getChartBySlug, type ChartItem, type DiagramItem, type LanguageItem, type PurposeItem, type SocialPlatformItem, type ToneItem } from "@/lib/reference-data";

import type { OpfDimension } from "@/lib/opf-links";

// Link helpers live in lib/opf-links.ts so client components can import them
// without bundling the snippet builders and catalogs.
export { buildEditorUrl, buildPlaygroundUrl, isOpfDimension, parseEditorConfig, type OpfDimension } from "@/lib/opf-links";

interface ThemeSnippetInput {
  id: string;
  colorScheme: string;
  fontScheme: string;
  background: string;
  dimensions: string;
  references: {
    defaultLayoutSlug: string;
  };
}

interface AudienceSnippetInput {
  id: string;
  name: string;
  summary: string;
  recommendedChartDensity: "low" | "medium" | "high";
  recommendedNarratives: string[];
  recommendedTones: string[];
  recommendedColorSchemeSlugs: string[];
  recommendedLayoutSlugs: string[];
}

interface HeaderFooterSnippetInput {
  slug: string;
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
}

interface ContentBlockSlideInput {
  id: string;
  layoutSlug?: string;
  kind: string;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  bullets?: string[];
  metrics?: string[];
  chartType?:
    | "bar"
    | "column"
    | "line"
    | "pie"
    | "donut"
    | "area"
    | "scatter"
    | "radar"
    | "waterfall"
    | "funnel"
    | "treemap"
    | "combo";
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface ContentBlockSnippetInput {
  slug: string;
  name: string;
  description: string;
  density: "minimal" | "balanced" | "dense";
  tone: "formal" | "casual" | "inspirational" | "technical" | "persuasive";
  references: {
    layoutSlug: string;
    colorSchemeSlug: string;
    fontSchemeSlug: string;
    backgroundSlug: string;
    narrativeSlug: string;
  };
  opf: {
    purpose: string;
    keyMessages: string[];
    slides: ContentBlockSlideInput[];
  };
}

// SnippetShape is the canonical OPF Presentation document shape. We keep
// keys flexible (`unknown` values) so individual builders can stay terse,
// but every doc we emit must validate as a strict OPF v1 Presentation
// (verified against `@openpresentation/opf` / pptx.dev `/v1/validate`).
export type SnippetShape = Record<string, unknown>;

export const OPF_SCHEMA = "https://openpresentation.org/schema/opf/v1" as const;

export const GALLERY_PREVIEW_SLIDE_ID = "gallery-preview-1";
const GALLERY_DEFAULT_LAYOUT = "text";
const GALLERY_CHART_LAYOUT = "chart";
// The `chart` layout's figure region accepts a diagram (gallery 0.32.0) and keeps the slide margins around it.
const GALLERY_DIAGRAM_LAYOUT = "chart";

const COLOR_SCHEME_ALIASES: Record<string, string> = {
  "corporate-trust": "cool-horizon",
  "creative-energy": "bold-red",
  "growth-and-nature": "forest-green",
  "elegant-neutral": "slate-gray",
  "innovation-purple": "deep-purple",
  "warm-welcome": "burnt-orange",
  "ocean-depth": "steel-blue",
  "midnight-luxury": "luxury",
  "fresh-mint": "forest-green",
  "earth-tone": "burnt-orange",
  "vibrant-energy": "pastel-red",
  "zen-minimal": "slate-gray",
  "sunset-glow": "golden-yellow",
  "digital-native": "boost",
};

const DIMENSION_PRESET_ALIASES: Record<string, string> = {
  widescreen: "16:9",
  standard: "4:3",
};

export interface GalleryOpfInput {
  /** Display name of the deck (top-level OPF `name`). */
  name: string;
  /** Optional deck-level description prose. */
  description?: string;
  /** Optional `design` block. */
  design?: Record<string, unknown>;
  /** Optional override for the preview slide. */
  slide?: Record<string, unknown>;
  slides?: Record<string, unknown>[];
  /** Optional layout override applied to the default preview slide. */
  slideLayout?: string;
  /**
   * Additional top-level OPF properties (narrative, tone, language,
   * audience, organization, speaker, keywords, etc.). Anything passed here is
   * shallow-merged into the document and MUST be a valid Presentation field
   * per the OPF v1 schema. Catalog records are never passed here: the
   * document embeds what it references from the gallery catalog.
   */
  extras?: Record<string, unknown>;
}

/**
 * Build a schema-valid OPF v1 Presentation document used as the gallery's
 * copy-pasteable "OPF Config" snippet. The result always has `$schema`,
 * `name`, and a non-empty `slides` array, and embeds every catalog record it
 * references (`catalogs.default`, source https://www.pptx.gallery), so it
 * renders the same in any engine with no catalog registered.
 */
export function galleryOpfDocument(input: GalleryOpfInput): SnippetShape {
  const slide: Record<string, unknown> = {
    id: GALLERY_PREVIEW_SLIDE_ID,
    layout: input.slideLayout ?? GALLERY_DEFAULT_LAYOUT,
    ...(input.slide ?? {}),
  };

  const doc: SnippetShape = {
    $schema: OPF_SCHEMA,
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    ...(input.extras ?? {}),
    ...(input.design ? { design: input.design } : {}),
    slides: input.slides ?? [slide],
  };

  return portableDocument(doc);
}

function colorSchemeSnippetSlides(canonical: string): Record<string, unknown>[] {
  const titleSlide: Record<string, unknown> = {
    id: "gallery-color-title",
    layout: GALLERY_DEFAULT_LAYOUT,
    title: "Color scheme preview",
    subtitle: `Applies the "${canonical}" color scheme deck-wide.`,
  };

  const namedRunsSlide: Record<string, unknown> = {
    id: "gallery-color-named-runs",
    layout: GALLERY_DEFAULT_LAYOUT,
    title: "Content color references",
    text: [
      "Slot names like ",
      { text: "accent1", color: "accent1", bold: true },
      " and roles like ",
      { text: "secondary text", color: "textSecondary" },
      " resolve through the effective color scheme.",
    ],
  };

  if (!opfReferenceLayerEnabled()) {
    return [titleSlide, namedRunsSlide];
  }

  return [
    titleSlide,
    namedRunsSlide,
    {
      id: "gallery-color-variable-runs",
      layout: GALLERY_DEFAULT_LAYOUT,
      title: "Document variables",
      list: [
        [
          "Highlight ",
          { text: "critical KPIs", color: "var:highlight", bold: true },
          " with deck-level variables.",
        ],
      ],
    },
    {
      id: "gallery-color-styled-cells",
      layout: GALLERY_DEFAULT_LAYOUT,
      title: "Styled table cells",
      table: {
        columns: ["Signal", "Status"],
        rows: [
          [
            "Rollout",
            {
              value: "At risk",
              style: {
                fill: "surface",
                color: "var:highlight",
                borders: { bottom: { color: "accent1", width: 1 } },
              },
            },
          ],
          [
            "Hiring",
            {
              value: [{ text: "On track", color: "accent3", bold: true }],
              style: { fill: "light2" },
            },
          ],
        ],
      },
    },
  ];
}

function colorSchemeSnippetExtras(canonical: string, slug: string): Record<string, unknown> {
  const extras: Record<string, unknown> = { keywords: [`gallery:color-schemes/${slug}`] };
  if (opfReferenceLayerEnabled()) {
    extras.variables = {
      highlight: {
        type: "color",
        value: "#0F4C81",
        description: `Brand highlight paired with the "${canonical}" color scheme.`,
      },
    };
  }
  return extras;
}

const SNIPPET_BUILDERS: Record<OpfDimension, (slug: string) => SnippetShape> = {
  layouts: (slug) => galleryOpfDocument({
    name: `${site.name} — layouts/${slug}`,
    slides: [layoutExampleSlide(slug)],
    extras: { keywords: [`gallery:layouts/${slug}`] },
  }),
  "color-schemes": (slug) => {
    const canonical = canonicalColorScheme(slug);

    return galleryOpfDocument({
      name: `${site.name} — color-schemes/${slug}`,
      design: { colorScheme: canonical },
      slides: colorSchemeSnippetSlides(canonical),
      extras: colorSchemeSnippetExtras(canonical, slug),
    });
  },
  "font-schemes": (slug) =>
    galleryOpfDocument({
      name: `${site.name} — font-schemes/${slug}`,
      design: { fontScheme: slug },
      slide: {
        title: "Font scheme preview",
        subtitle: `Applies the "${slug}" heading/body/accent/code pairing.`,
      },
      extras: { keywords: [`gallery:font-schemes/${slug}`] },
    }),
  backgrounds: (slug) =>
    galleryOpfDocument({
      name: `${site.name} — backgrounds/${slug}`,
      design: { background: galleryBackgroundFor(slug) },
      slide: {
        title: "Background preview",
        subtitle: `Default deck background using the "${slug}" treatment.`,
      },
      extras: {
        ...(galleryBackgroundAssets(slug) ? { assets: galleryBackgroundAssets(slug) } : {}),
        keywords: [`gallery:backgrounds/${slug}`],
      },
    }),
  narratives: (slug) =>
    galleryOpfDocument({
      name: `${site.name} — narratives/${slug}`,
      slide: {
        title: "Narrative preview",
        subtitle: `Storyline scaffolded by the "${slug}" narrative.`,
      },
      extras: { narrative: slug, keywords: [`gallery:narratives/${slug}`] },
    }),
  charts: (slug) => {
    const chart = getChartBySlug(slug);
    if (!chart) throw new Error("Unknown chart: " + slug);
    return buildChartOpfObject(chart);
  },
  themes: (slug) =>
    galleryOpfDocument({
      name: `${site.name} — themes/${slug}`,
      design: { theme: slug },
      slide: {
        title: "Theme preview",
        subtitle: `Applies the "${slug}" theme bundle deck-wide.`,
      },
      extras: { keywords: [`gallery:themes/${slug}`] },
    }),
  audiences: (slug) =>
    galleryOpfDocument({
      name: `${site.name} — audiences/${slug}`,
      slide: {
        title: "Audience preview",
        subtitle: `Tailored for the "${slug}" audience.`,
      },
      extras: { audience: [slug], keywords: [`gallery:audiences/${slug}`] },
    }),
  tones: (slug) =>
    galleryOpfDocument({
      name: `${site.name} — tones/${slug}`,
      slide: {
        title: "Tone preview",
        subtitle: `Voice tuned to the "${slug}" tone.`,
      },
      extras: { tone: slug, keywords: [`gallery:tones/${slug}`] },
    }),
  purposes: (slug) =>
    galleryOpfDocument({
      name: `${site.name} — purposes/${slug}`,
      slide: {
        title: "Purpose preview",
        subtitle: `Deck structured to serve the "${slug}" purpose.`,
      },
      extras: { purpose: slug, keywords: [`gallery:purposes/${slug}`] },
    }),
  languages: (slug) =>
    galleryOpfDocument({
      name: `${site.name} — languages/${slug}`,
      slide: {
        title: "Language preview",
        subtitle: `Locale-aware rendering for the "${slug}" language.`,
      },
      extras: {
        language: languageTag(slug),
        keywords: [`gallery:languages/${slug}`],
      },
    }),
  socials: (slug) =>
    buildSocialPlatformOpfObject({
      id: slug,
      name: slug,
      profileUrlPattern: `https://example.com/${slug}/{handle}`,
      handleExample: "alice-chen",
    }),
  "headers-footers": (slug) => {
    // The editor route builds the same per-pattern document as the detail page.
    const item = (headersFootersData.items as HeaderFooterSnippetInput[]).find((entry) => entry.slug === slug);
    if (item) return buildHeaderFooterOpfObject(item);
    return galleryOpfDocument({
      name: `${site.name} — headers-footers/${slug}`,
      design: {
        header: { start: { text: "Brand" }, end: { text: "{{slide.number}}" } },
        footer: { center: { text: "Confidential" } },
      },
      slide: {
        title: "Header & footer preview",
        subtitle: `Header/footer pattern "${slug}".`,
      },
      extras: { keywords: [`gallery:headers-footers/${slug}`] },
    });
  },
  blocks: (slug) =>
    galleryOpfDocument({
      name: `${site.name} — blocks/${slug}`,
      slide: {
        title: "Content block preview",
        subtitle: `Reusable content block "${slug}".`,
      },
      extras: { keywords: [`gallery:blocks/${slug}`] },
    }),
  "image-treatments": (slug) =>
    galleryOpfDocument({
      name: `${site.name} — image-treatments/${slug}`,
      slide: {
        title: "Image treatment preview",
        subtitle: `Image treatment "${slug}".`,
        blocks: [{ image: { src: "asset:cover", fit: "cover", placement: { edge: "end" } } }],
      },
      extras: {
        assets: { cover: { src: sampleImage, alt: "Sample landscape image" } },
        keywords: [`gallery:image-treatments/${slug}`],
      },
    }),
  diagrams: (slug) => {
    const diagram = (diagramsData.items as DiagramItem[]).find((item) => item.id === slug);
    if (!diagram) throw new Error(`Unknown diagram: ${slug}`);
    return buildDiagramOpfObject(diagram);
  },
};

export function buildOpfSnippet(dimension: OpfDimension, slug: string): string {
  const shape = SNIPPET_BUILDERS[dimension](slug);
  return JSON.stringify(shape, null, 2);
}

/** A language page slug (`english-us`) as the BCP-47 tag a document carries (`en-US`); a tag passes through. */
function languageTag(slug: string): string {
  return galleryLanguages.items.find((item) => item.id === slug)?.bcp47 ?? slug;
}

function canonicalColorScheme(slug: string) {
  return COLOR_SCHEME_ALIASES[slug] ?? slug;
}

function canonicalDimensionPreset(preset: string) {
  return DIMENSION_PRESET_ALIASES[preset] ?? preset;
}

/** The OPF document of a gallery diagram: one slide whose `diagram` payload holds its explicit source, syntax and alt. */
export function buildDiagramOpfObject(diagram: DiagramItem): SnippetShape {
  return galleryOpfDocument({
    name: `${site.name} — diagrams/${diagram.id}`,
    description: diagram.description,
    slideLayout: GALLERY_DIAGRAM_LAYOUT,
    slide: {
      title: diagram.name,
      diagram: diagramPayload(diagram),
    },
    extras: { keywords: [`gallery:diagrams/${diagram.id}`] },
  });
}

export function buildDiagramOpfSnippet(diagram: DiagramItem): string {
  return JSON.stringify(buildDiagramOpfObject(diagram), null, 2);
}

/** The same slide as OPF Markdown: core writes the explicit syntax as the fence info word. */
export function buildDiagramMarkdownSnippet(diagram: DiagramItem): string {
  const { markdown, report } = toMarkdown({ slides: [{ title: diagram.name, diagram: diagramPayload(diagram) }] });
  if (!report.native) throw new Error(`Diagram ${diagram.id} is not plain OPF Markdown (a ${diagram.syntax} fence)`);
  return markdown;
}

// The deck carries the icon its pictogram repeats, so the snippet needs no registered icon set.
const STORE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 9l2-6h12l2 6zM5 9v12h14V9M10 21v-6h4v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function buildChartOpfObject(chart: ChartItem): SnippetShape {
  return galleryOpfDocument({
    name: `${site.name} — charts/${chart.id}`,
    description: chart.description,
    slideLayout: GALLERY_CHART_LAYOUT,
    slide: {
      title: chart.name,
      subtitle: chart.use_case,
      chart: {
        type: chart.id,
        data: chartDataFromSample(chart),
        ...chart.opfChart,
      },
    },
    extras: { keywords: [`gallery:charts/${chart.id}`], ...(chart.id === "pictogram" ? { icons: { store: STORE_ICON } } : {}) },
  });
}

export function buildChartOpfSnippet(chart: ChartItem): string {
  return JSON.stringify(buildChartOpfObject(chart), null, 2);
}

// Gallery chart sample data is a workbook range: headers are [label, category 1, category 2, ...] and each row is
// one series [name, value 1, value 2, ...]. OPF `chart.data` is category-major: one row per category, one column per
// series after the category column (docs/content-payloads.md; the renderers and exporter read it that way). Transpose,
// otherwise a column chart of 8 quarters becomes 1 category by 8 series.
function chartDataFromSample(chart: ChartItem): { columns: (string | { name: string; format: string })[]; rows: (string | number)[][] } {
  const { headers, rows, formats } = chart.sampleData;
  if (headers.length < 2 || rows.length === 0) {
    return { columns: ["Category", "Value"], rows: [["Value", 0]] };
  }
  // A histogram plots raw observations: a lone value column with no category column, which the renderers bin
  // (Scott's rule) and the exporter writes as a binned histogram. The catalog headers are only observation numbers.
  if (chart.type === "HISTOGRAM" && rows.length === 1) {
    return { columns: [String(rows[0][0])], rows: rows[0].slice(1).map((value) => [value ?? 0]) };
  }
  // The catalog names the category column "Series 1" in most records; that is the axis label, not a series.
  const categoryColumn = /^series\s*\d*$/i.test(headers[0]) ? "Category" : headers[0];
  return {
    // A series with a number format is a DataColumn ({ name, format }): the value axis, labels and workbook use the format.
    columns: [categoryColumn, ...rows.map((row, index) => (formats?.[index] ? { name: String(row[0]), format: formats[index] as string } : String(row[0])))],
    rows: headers.slice(1).map((category, index) => [category, ...rows.map((row) => row[index + 1] ?? 0)]),
  };
}

export function buildThemeOpfSnippet(theme: ThemeSnippetInput): string {
  const defaultLayout = theme.references.defaultLayoutSlug || GALLERY_DEFAULT_LAYOUT;

  return JSON.stringify(
    galleryOpfDocument({
      name: `${site.name} — themes/${theme.id}`,
      design: {
        theme: theme.id,
        colorScheme: theme.colorScheme,
        fontScheme: theme.fontScheme,
        background: theme.background,
        dimensions: { preset: canonicalDimensionPreset(theme.dimensions) },
      },
      slideLayout: defaultLayout,
      slide: {
        title: "Theme preview",
        subtitle: `Applies the "${theme.id}" theme bundle (color, font, background, dimensions).`,
      },
      extras: { keywords: [`gallery:themes/${theme.id}`] },
    }),
    null,
    2,
  );
}

export function buildAudienceOpfSnippet(audience: AudienceSnippetInput): string {
  const layout = audience.recommendedLayoutSlugs[0] ?? GALLERY_DEFAULT_LAYOUT;
  const colorScheme = canonicalColorScheme(audience.recommendedColorSchemeSlugs[0] ?? "cool-horizon");

  return JSON.stringify(
    galleryOpfDocument({
      name: `${site.name} — audiences/${audience.id}`,
      description: audience.summary,
      design: { colorScheme },
      slideLayout: layout,
      slide: {
        title: audience.name,
        subtitle: audience.summary,
      },
      extras: {
        audience: [audience.id],
        ...(audience.recommendedNarratives[0]
          ? { narrative: audience.recommendedNarratives[0] }
          : {}),
        ...(audience.recommendedTones[0] ? { tone: audience.recommendedTones[0] } : {}),
        takeaway: audience.summary,
        keywords: [`gallery:audiences/${audience.id}`],
      },
    }),
    null,
    2,
  );
}

export function buildToneOpfSnippet(tone: ToneItem): string {
  return buildOpfSnippet("tones", tone.id);
}

export function buildPurposeOpfSnippet(purpose: PurposeItem): string {
  return buildOpfSnippet("purposes", purpose.id);
}

export function buildLanguageOpfSnippet(language: LanguageItem): string {
  return JSON.stringify(
    galleryOpfDocument({
      name: `${site.name} — languages/${language.id}`,
      description: language.summary,
      design: language.fontScheme ? { fontScheme: language.fontScheme } : undefined,
      slide: {
        title: language.name,
        subtitle: `Locale-aware rendering for ${language.name} (${language.bcp47}).`,
      },
      // `language` is a BCP-47 tag (an engine vocabulary); the gallery id only names the page.
      extras: {
        language: language.bcp47,
        keywords: [`gallery:languages/${language.id}`],
      },
    }),
    null,
    2,
  );
}

export function buildSocialPlatformOpfObject(
  social: Pick<SocialPlatformItem, "id" | "name" | "profileUrlPattern" | "handleExample">,
): SnippetShape {
  const handle = normalizeSnippetHandle(social.handleExample ?? "alice-chen");

  return galleryOpfDocument({
    name: `${site.name} — socials/${social.id}`,
    slide: {
      title: social.name,
      subtitle: `Social presence on ${social.name}.`,
    },
    // Engines render the primary organization's socials only where a header or
    // footer zone asks for them; each line is the platform profile URL. Rendered by
    // core 0.11.1+ with the matching renderer and PPTX (the installed package pins are recorded in package.json).
    design: {
      footer: {
        start: { text: "{{organization.name}}" },
        end: { socials: true },
      },
    },
    extras: {
      organization: {
        id: "example-organization",
        name: "Example Organization",
        socials: {
          [social.id]: handle,
        },
      },
      speaker: {
        id: "alice-chen",
        name: "Alice Chen",
        organization: "example-organization",
        socials: {
          [social.id]: handle,
        },
      },
      keywords: [`gallery:socials/${social.id}`],
    },
  });
}

export function buildSocialPlatformOpfSnippet(social: SocialPlatformItem): string {
  return JSON.stringify(buildSocialPlatformOpfObject(social), null, 2);
}

function normalizeSnippetHandle(handle: string) {
  const trimmed = handle.trim();
  return trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
}

// Sample values for the tokens in header/footer templates. They match the
// values each pattern's preview shows, so the OPF renders what the card shows.
const HEADER_FOOTER_SAMPLES: Record<string, string> = {
  date: "2026-04-23",
  section: "Market Analysis",
  companyName: "Acme",
  clientName: "Northstar Health",
  version: "0.8",
};
// A 96x32 transparent PNG brand mark, so logo patterns carry a real logo (OPF 0.18: the organization's, placed by reference).
const HEADER_FOOTER_LOGO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAAAgCAYAAADtwH1UAAAAbklEQVR42u3WwQnAMAwEweu/BBfhRlKU04UvIrOgv9GAcCIpydrPuTk2DgCAAABov6M1AAAAAAAAAAAAAgBg7gkCAAAAAAAAAADwDR2FYNtlhK+doN8hACgjACgjACgjACgjACgj+G+WEWxTUvICYxpdtbcMcoMAAAAASUVORK5CYII=";
// The pattern's logo position (site data, physical in a left-to-right deck) to the OPF zone, whose sides are start and end.
const LOGO_ZONES: Record<string, ["header" | "footer", "start" | "center" | "end"]> = {
  header: ["header", "end"],
  "top-left": ["header", "start"],
  "top-right": ["header", "end"],
  footer: ["footer", "start"],
  "bottom-left": ["footer", "start"],
  "bottom-right": ["footer", "end"],
};
type FurnitureZones = Partial<Record<"start" | "center" | "end", Record<string, unknown>>>;

/**
 * Map a gallery header/footer pattern to OPF furniture, expressing every config
 * setting: the pattern's own sample tokens (`{clientName}`, `{legalLine}`...) become
 * literal text, its `{{ }}` variables ({{slide.number}}, {{deck.slideCount}},
 * {{slide.section}}, {{organization.name}}) stay in the zone's `text` for the engines to
 * resolve, dates use `date: { value, format }`, and `hideOnTitleSlide` becomes a
 * title-slide override. A date and the slide number always get their own zones.
 */
export function buildHeaderFooterOpfObject(item: HeaderFooterSnippetInput): SnippetShape {
  const config = item.config;
  const header: FurnitureZones = {};
  const footer: FurnitureZones = {};
  const used = new Set<string>();
  const values: Record<string, string | null> = {
    ...HEADER_FOOTER_SAMPLES,
    legalLine: config.legalLine,
    classificationLine: config.classificationLine,
  };
  const dateZone = () => {
    if (!config.dateFormat) throw new Error(`Header/footer ${item.slug} uses {date} without a dateFormat.`);
    used.add("dateFormat");
    return { date: { value: HEADER_FOOTER_SAMPLES.date, format: config.dateFormat } };
  };
  // A template that is exactly {date} is a date zone. Any other template is the zone's `text`:
  // OPF `{{ }}` variables stay as written, the pattern's single-brace sample tokens become literals.
  const zoneFor = (template: string): Record<string, unknown> => {
    if (template.trim() === "{date}") return dateZone();
    if (template.includes("{{slide.section}}")) used.add("section");
    if (template.includes("{{organization.name}}")) used.add("organization");
    const text = template.replace(/(?<!\{)\{(\w+)\}(?!\})/g, (token, name: string) => {
      const value = values[name];
      if (typeof value !== "string") throw new Error(`Header/footer ${item.slug} has no value for ${token}.`);
      used.add(name);
      return value;
    });
    return { text };
  };
  // A date inside a longer template gets its own zone instead of fixed text.
  const splitDate = (template: string) => {
    if (template.trim() === "{date}" || !template.includes("{date}")) return { template, date: false };
    return { template: template.replace(/\s*[-–—|·,]?\s*\{date\}\s*[-–—|·,]?\s*/, " ").trim(), date: true };
  };

  let dateInCenter = false;
  if (config.headerContent) {
    const { template, date } = splitDate(config.headerContent);
    dateInCenter ||= date;
    header[template.trim() === "{classificationLine}" ? "center" : "start"] = zoneFor(template);
  }
  if (config.footerContent) {
    const { template, date } = splitDate(config.footerContent);
    dateInCenter ||= date;
    footer.start = zoneFor(template);
  }
  if (config.dateFormat && !used.has("dateFormat")) dateInCenter = true;
  if (dateInCenter) {
    if (footer.center) throw new Error(`Header/footer ${item.slug} has no free zone for its date.`);
    footer.center = dateZone();
  }
  for (const [name, kind, zones] of [["classificationLine", "header", header], ["legalLine", "footer", footer]] as const) {
    const value = config[name];
    if (!value || used.has(name)) continue;
    if (zones.center) throw new Error(`Header/footer ${item.slug} has no free ${kind} zone for its ${name}.`);
    zones.center = { text: value };
  }
  if (config.slideNumbers) {
    // The slide number is the built-in variable; the pattern's text may add a prefix or the slide count.
    const text = config.slideNumberText || "{{slide.number}}";
    if (!text.includes("{{slide.number}}")) throw new Error(`Header/footer ${item.slug} has a slide number text without {{slide.number}}.`);
    footer.end = { ...footer.end, text: typeof footer.end?.text === "string" ? `${footer.end.text}\n${text}` : text };
  }
  if (config.logoPosition) {
    const target = LOGO_ZONES[config.logoPosition];
    if (!target) throw new Error(`Header/footer ${item.slug} has an unknown logo position ${config.logoPosition}.`);
    const zones = target[0] === "header" ? header : footer;
    zones[target[1]] = { image: "var:organization.logo.icon", ...zones[target[1]] };
  }

  const design: Record<string, unknown> = {};
  if (Object.keys(header).length > 0) design.header = header;
  if (Object.keys(footer).length > 0) design.footer = footer;
  const hidden = Object.fromEntries(Object.keys(design).map((kind) => [kind, "none"]));
  const section = used.has("section");

  return galleryOpfDocument({
    name: `${site.name} — headers-footers/${item.slug}`,
    design: Object.keys(design).length > 0 ? design : undefined,
    slides: [
      {
        id: "gallery-hf-title",
        layout: GALLERY_DEFAULT_LAYOUT,
        title: "Quarterly Operating Review",
        subtitle: `Header/footer pattern "${item.slug}".`,
        ...(section ? { section: "Introduction" } : {}),
        ...(config.hideOnTitleSlide && Object.keys(hidden).length ? { design: hidden } : {}),
      },
      {
        id: "gallery-hf-content",
        layout: "list",
        title: "Header & footer preview",
        list: ["Repeated furniture stays outside the content grid", "Slide numbers renumber in PowerPoint"],
        ...(section ? { section: HEADER_FOOTER_SAMPLES.section } : {}),
      },
    ],
    extras: {
      ...(used.has("organization") || config.logoPosition ? { organization: {
        id: "acme",
        name: HEADER_FOOTER_SAMPLES.companyName,
        // One logo for every shape; the zone places the icon (var:organization.logo.icon).
        ...(config.logoPosition ? { logo: { src: HEADER_FOOTER_LOGO, alt: `${HEADER_FOOTER_SAMPLES.companyName} logo` } } : {}),
      } } : {}),
      keywords: [`gallery:headers-footers/${item.slug}`],
    },
  });
}

export function buildHeaderFooterOpfSnippet(item: HeaderFooterSnippetInput): string {
  return JSON.stringify(buildHeaderFooterOpfObject(item), null, 2);
}

export function buildContentBlockOpfObject(block: ContentBlockSnippetInput): SnippetShape {
  return galleryOpfDocument({
    name: block.name,
    description: block.description,
    design: {
      colorScheme: canonicalColorScheme(block.references.colorSchemeSlug),
      fontScheme: block.references.fontSchemeSlug,
      background: galleryBackgroundFor(block.references.backgroundSlug),
    },
    slides: block.opf.slides.length ? block.opf.slides.map(slide => slideForBlockSlide(slide, block.references.layoutSlug, block.name)) : [buildBlockPreviewSlide(block)],
    extras: {
      tone: block.tone,
      narrative: block.references.narrativeSlug,
      takeaway: block.opf.purpose,
      keywords: ["content-block", `gallery:blocks/${block.slug}`],
    },
  });
}

export function buildContentBlockOpfSnippet(block: ContentBlockSnippetInput): string {
  return JSON.stringify(buildContentBlockOpfObject(block), null, 2);
}

function buildBlockPreviewSlide(block: ContentBlockSnippetInput): Record<string, unknown> {
  const first = block.opf.slides[0];
  if (!first) {
    return {
      layout: block.references.layoutSlug,
      title: block.name,
      subtitle: block.description,
    };
  }

  return slideForBlockSlide(first, block.references.layoutSlug, block.name);
}

const METRIC_NUMBER = /^\$?[+-]?\d+(?:\.\d+)?[KMBx%]?$/i;
const METRIC_UNIT = /^(?:mo|mos|yr|yrs|wk|wks|days?|hrs?|ms|pts?)$/;

/** Split the gallery's unambiguous value/label forms without normalizing text. */
function blockMetric(text: string): string | { value: string; label: string } {
  const tokens = text.split(" ");
  // Unknown whitespace or multiple numbers are authored content, not a guess.
  if (tokens.some(token => !token || /\s/.test(token))) return text;
  const numbers = tokens.flatMap((token, index) => METRIC_NUMBER.test(token) ? [index] : []);
  if (numbers.length !== 1 || tokens.length === 1) return text;
  const start = numbers[0];
  let end = start + 1;
  if (end < tokens.length && METRIC_UNIT.test(tokens[end])) end++;
  // Supported forms are value-first or value-last (including an optional unit).
  if (start !== 0 && end !== tokens.length) return text;
  const value = tokens.slice(start, end).join(" ");
  const label = [...tokens.slice(0, start), ...tokens.slice(end)].join(" ");
  return label ? { value, label } : text;
}

function slideForBlockSlide(
  slide: ContentBlockSlideInput,
  fallbackLayout: string,
  fallbackTitle: string,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: slide.id,
    layout: slide.layoutSlug ?? fallbackLayout,
    title: slide.title || fallbackTitle,
  };

  if (slide.subtitle) out.subtitle = slide.subtitle;
  if (slide.eyebrow) out.tag = slide.eyebrow;

  // Keep repeated content in ordered blocks and use native semantic payloads.
  const payloads: Record<string, unknown>[] = [];

  if (slide.kind === "timeline") {
    payloads.push({timeline: {events: (slide.bullets ?? []).map(what => ({what}))}});
  } else if (slide.kind === "quote") {
    out.title = fallbackTitle;
    payloads.push({quote: {text: slide.title, attribution: (slide.bullets ?? []).join(" · ")}});
  } else if (slide.kind === "logos") {
    // Owned abstract marks make the example honest without implying any real customer's permission.
    for (const [index, label] of (slide.bullets ?? []).entries()) {
      const hue = ["#4f46e5", "#0f766e", "#b45309", "#7e22ce"][index % 4];
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect x="48" y="24" width="72" height="72" rx="18" fill="${hue}"/><circle cx="156" cy="60" r="30" fill="${hue}" opacity="0.55"/></svg>`;
      payloads.push({image:{src:`data:image/svg+xml,${encodeURIComponent(svg)}`,alt:`${label}: abstract example mark; replace with a permissioned logo`}});
    }
  } else if (slide.kind === "grid" && out.layout === "pillars") {
    payloads.push(...(slide.bullets ?? []).map(text=>({text})));
  } else if (slide.bullets?.length) {
    payloads.push({list: slide.bullets});
  }
  const metrics = (slide.metrics ?? []).map(metric => ({ metric: blockMetric(metric) }));
  if (slide.kind === "chart") {
    const chart = {
      chart: {
        type: slide.chartType ?? "column",
        data: {
          columns: ["Category", "Example"],
          rows: [["Current", 12], ["Next", 19], ["Target", 27]],
        },
      },
    };
    if (metrics.length) {
      // Give the KPI labels their own row instead of sharing a row with the chart.
      out.composition = { mode: "column" };
      payloads.push({ composition: { mode: "row" }, blocks: metrics }, chart);
    } else {
      payloads.push(chart);
    }
  } else {
    payloads.push(...metrics);
  }
  if (slide.table) {
    payloads.push({
      table: {
        columns: slide.table.headers,
        rows: slide.table.rows,
      },
    });
  }

  if (slide.kind === "table") out.layout = "table";
  if (slide.kind === "metrics") out.layout = "metrics";
  if (out.composition) {
    // One weight per stacked payload, including optional bullets and tables.
    (out.composition as Record<string, unknown>).weights = payloads.map(payload => payload.chart ? 2 : 1);
  }
  if (payloads.length === 1) {
    Object.assign(out, payloads[0]);
  } else if (payloads.length > 1) {
    out.blocks = payloads;
  }

  return out;
}

const GALLERY_BACKGROUND_PATTERNS: Record<string, { preset: string; foregroundColor: string; backgroundColor: string }> = {
  // Outlined diamonds echo the rotated squares in the gallery preview.
  "geometric-pattern": { preset: "openDmnd", foregroundColor: "#e2e8f0", backgroundColor: "#faf8f5" },
  // Soft waves stand in for organic shapes; OOXML patterns have no free-form blobs.
  "abstract-shapes": { preset: "wave", foregroundColor: "#ddd6fe", backgroundColor: "#faf8f5" },
  // A sparse 5% dot field reads as a paper grain.
  "minimal-texture": { preset: "pct5", foregroundColor: "#d6cfc7", backgroundColor: "#f5f0eb" },
};

// Backgrounds that reference assets carry them, so each snippet is self-contained.
function galleryBackgroundAssets(slug: string): Record<string, unknown> | undefined {
  if (slug !== "photography") return undefined;
  return { cover: { src: sampleImage, alt: "Sample landscape background image" } };
}

function galleryBackgroundFor(slug: string): string | Record<string, unknown> {
  if (slug === "subtle-gradient") {
    return {
      gradient: {
        angle: 135,
        stops: [
          { color: "#fffaf0", position: 0 },
          { color: "#f7fafc", position: 1 },
        ],
      },
    };
  }

  // Each pattern treatment uses its own DrawingML preset name, so the value is
  // distinct in OPF and exports/re-imports as the same native pattFill preset.
  const pattern = GALLERY_BACKGROUND_PATTERNS[slug];
  if (pattern) {
    return { pattern: { ...pattern } };
  }

  if (slug === "photography") {
    return { image: { src: "asset:cover", fit: "cover" } };
  }

  return "#ffffff";
}

type Recipe = Record<string, any>;
function portableDocument(document: Recipe): Recipe {
  const design = document.design ?? {};
  // The layout's design hints are not copied into the slide: core applies them from the record, below the deck's and the
  // slide's design (FA-17). A deck gets only the sample its layouts need to draw: picture bullets draw the primary organization's
  // icon logo, so a deck without an organization gets the sample one (OPF 0.18).
  if (!document.organization && document.slides.some((slide: Recipe) => slide.layout && layoutNeedsLogo(getLayoutRecord(slide.layout)))) {
    document.organization = structuredClone(SAMPLE_ORGANIZATION);
  }
  // The four legacy font pairings are gallery pages, not catalog records: a snippet that names one defines it itself.
  const fontId = typeof design.fontScheme === "string" ? design.fontScheme : design.fontScheme?.id;
  const legacyFont = galleryFonts.legacyItems.find(record => record.slug === fontId);
  if (legacyFont) document.catalogs = { ...document.catalogs, custom: { fontSchemes: { [legacyFont.slug]: {
    name: legacyFont.name, heading: legacyFont.heading, body: legacyFont.body,
  } } } };
  // Every layout, theme, scheme, narrative, audience, purpose and tone the document names is embedded once from the
  // gallery catalog (core embed), so the snippet needs no registered catalog anywhere.
  const embedded = embedGalleryRecords(document);
  // Build-time assertion: every item's detail page is prerendered, so an invalid snippet fails the build. The validator
  // compiles its schemas with Ajv, which generates code at runtime; Cloudflare Workers forbid that, so the one runtime
  // caller (/editor?config=..., rendered per request) skips the check where the platform cannot run it.
  if (canCompileSchemas()) {
    const result = validate(embedded, { only: ["format"] });
    if (!result.valid) throw new Error(`Gallery generated invalid OPF for ${embedded.name}: ${JSON.stringify(result.findings.filter((finding) => finding.severity === "error"))}`);
  }
  return embedded;
}

let schemaCompilation: boolean | undefined;

/** True where `new Function` works (Node, browsers); false on Cloudflare Workers. */
function canCompileSchemas(): boolean {
  if (schemaCompilation === undefined) {
    try {
      new Function("return true");
      schemaCompilation = true;
    } catch {
      schemaCompilation = false;
    }
  }
  return schemaCompilation;
}
