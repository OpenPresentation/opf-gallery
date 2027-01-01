import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Ported from app/llms.txt/route.ts (D-59). Prerendered; the Worker serves it with these headers (cloudflare/route-headers.ts).
import { getReferenceItemPath, referenceDimensions } from "@/lib/reference-dimensions";
import {
  getCatalogItemRouteSlug,
  OPF_SCHEMA_URL,
  SITE_URL,
} from "@/lib/reference-data";
import {
  REGISTRY_OPF_VERSION,
  buildRegistryUrl,
  getRegistryCategoryForSourceSlug,
  getRegistryIndexUrl,
} from "@/lib/registry";
import { readFileSync } from "node:fs";
import { pictureRights, rightsLabels } from "@/lib/picture-rights";
import type { SearchLibrary } from "@/lib/picture-search";
import { starterDecks, translatedDecks } from "@/lib/starter-decks";
import { iconSets } from "@/lib/icon-sets";
import { OPF_CORE_VERSION } from "@/lib/opf-core-version";
import { shapeItems } from "@/lib/shapes";
import { GALLERY_CATALOG_SOURCE } from "@/lib/gallery-catalog";
import { OPF_CATALOG_KINDS } from "@/lib/opf-catalog.mjs";
import {
  CORE_FONT_POLICY_URL,
  FONT_REPLACEMENTS_API_PATH,
  exportCaveat,
  fontReplacements,
} from "@/lib/font-replacements";

export const prerender = true;

function nameForItem(item: { slug?: string; id?: string; label?: string; name?: string; title?: string; style?: string }) {
  return item.label ?? item.name ?? item.title ?? item.style ?? getCatalogItemRouteSlug(item);
}

function lineForDimension(dimension: (typeof referenceDimensions)[number]) {
  const registryCategory = getRegistryCategoryForSourceSlug(dimension.slug);

  return [
    `- [${dimension.name}](${SITE_URL}${dimension.pagePath})`,
    `- ${dimension.description}`,
    `Items: ${dimension.items.length}.`,
    `JSON: [GET ${dimension.apiPath}](${SITE_URL}${dimension.apiPath});`,
    registryCategory ? `Registry descriptors: \`/registry/${registryCategory}/{slug}.json\`;` : "",
    `OPF schema: [${dimension.opfSchemaName}](${dimension.opfSchemaUrl}).`,
  ].filter(Boolean).join(" ");
}

function linesForDimensionItems(dimension: (typeof referenceDimensions)[number]) {
  const registryCategory = getRegistryCategoryForSourceSlug(dimension.slug);

  return [
    `### ${dimension.name}`,
    "",
    ...dimension.items.map((item) => {
      const routeSlug = getCatalogItemRouteSlug(item);
      const registryUrl = registryCategory ? buildRegistryUrl(registryCategory, routeSlug) : undefined;

      return [
        `- [${nameForItem(item)}](${SITE_URL}${getReferenceItemPath(dimension, item)})`,
        `- id: \`${routeSlug}\``,
        registryUrl ? `registry: [descriptor](${registryUrl})` : "",
      ].filter(Boolean).join(" ");
    }),
    "",
  ];
}

function linesForFontReplacements() {
  const { counts, source, policy } = fontReplacements;

  return [
    "## Open replacement fonts",
    "",
    `A font scheme names the font the user selected. OPF exports name that font${exportCaveat()}, so PowerPoint shows the real font. OPF font policy identifies an open replacement where one exists: metric-compatible (same size on screen) or look-alike only; open fonts are used directly and licensed fonts are never bundled or embedded.`,
    "",
    `- JSON: [GET ${FONT_REPLACEMENTS_API_PATH}](${SITE_URL}${FONT_REPLACEMENTS_API_PATH}) lists every family; also \`fontReplacements\` in /api/font-schemes.json and \`metadata.font_replacements\` in /registry/font-schemes/{slug}.json`,
    `- Policy: [OPF font policy](${CORE_FONT_POLICY_URL}); data from OPF core commit \`${source.commit ?? "unknown"}\` (\`${source.policy.path}\`, sha256 \`${source.policy.sha256}\`)`,
    `- ${counts.families} families: ${counts.open} open (used directly), ${counts["metric-compatible"]} metric-compatible, ${counts["visual look-alike"]} look-alike only, ${counts["no open replacement"]} no open replacement`,
    ...(policy.pptxExport.availableFrom ? [`- PowerPoint export writes the selected font: ${policy.pptxExport.availableFrom}`] : []),
    "",
  ];
}

/** One line per picture library, with the name of a picture that is in it. */
function pictureLibraryRows() {
  const text = readFileSync("public/libraries/search.txt", "utf8");
  const end = text.indexOf("\n");
  const { libraries } = JSON.parse(text.slice(0, end)) as { libraries: Record<string, SearchLibrary> };
  const counts = new Map<string, number>(), examples = new Map<string, string>(Object.entries({ "opf-maps": "sales-regions", lucide: "rocket", "opf-backgrounds": "wave-lines" }));
  for (const line of text.slice(end + 1).split("\n")) {
    const [library, id] = line.split("\t", 2);
    if (!id) continue;
    counts.set(library!, (counts.get(library!) ?? 0) + 1);
    if (!examples.has(library!)) examples.set(library!, id);
  }
  return Object.entries(libraries).map(([id, about]) =>
    `| ${about.gallery} | ${about.name} (\`${id}\`) | ${counts.get(id)} | ${about.license}, ${rightsLabels[pictureRights(about)].toLowerCase()} | ${about.format === "mp4" ? "use its file address" : `\`${id}:${examples.get(id)}\``} |`);
}

export function GET() {
  const content = [
    `# ${site.name}`,
    "",
    "The source code of great slides: open pictures, decks, layouts, themes and outlines for AI agents, people and code. Free, no account.",
    "",
    "## Pictures: search every library at once",
    "",
    `- Search: \`GET ${SITE_URL}/api/pictures?q=sales+regions\` finds photos, icons, logos, maps, flags, backgrounds, graphics, illustrations, stickers and clips. Optional: \`library\`, \`gallery\`, \`shape\` (wide, tall, square), \`colors\` (one, many), \`license\`, \`limit\` (up to 100), \`offset\`, \`per_gallery\`. \`?names=lucide:rocket,unsplash:coffee-meeting\` gives the pictures with those names.`,
    "- Each result has `name` (write it in a deck), `file` (the picture itself), `page`, `license`, `use` (Free, also for client work; Keep the notice; Trademark of its owner) and `credit` where the license or the library asks for one.",
    "- A deck names a picture: `{ \"image\": \"opf-maps:sales-regions\" }`, and an icon: `{ \"text\": \"Launch\", \"icon\": \"lucide:rocket\" }`.",
    "- One library as a list: `/libraries/<library>/index.json`. One icon as a file: `/icon-sets/<set>/<icon>.svg`.",
    "",
    "| Gallery | Library | Pictures | License | Example |",
    "| --- | --- | --- | --- | --- |",
    ...pictureLibraryRows(),
    "",
    "## Starter decks and infographics",
    "",
    `- [Decks](${SITE_URL}/decks): finished decks by occasion, each as OPF JSON and an editable PowerPoint file.`,
    ...[...starterDecks, ...translatedDecks].map((deck) => `  - [${deck.name}](${SITE_URL}/decks/${deck.id}): ${deck.summary} [OPF](${SITE_URL}${deck.files.opf}) [PPTX](${SITE_URL}${deck.files.pptx})`),
    `- [Kits](${SITE_URL}/kits): a theme, a background, graphics and icons that match, each with a PowerPoint template (.potx).`,
    `- Every layout as an editable PowerPoint file: \`/decks/layouts/<layout>/<layout>.pptx\`.`,
    `- [Infographics](${SITE_URL}/infographics): timelines, processes, funnels, org charts and comparisons, grouped by job.`,
    "",
    "## OPF specification and editor",
    "- /spec — Search every presentation and catalog property definition.",
    "- /api/opf-spec.json — Full schemas and property index with SHA-256 digest.",
    "- /editor — Visual editor and all-properties inspector. Editing coverage does not imply complete rendering fidelity.",
    "- Color scheme pages teach ColorRef: content may use scheme slot/role names and, on OPF 0.11+, document `variables` with `var:<id>` in runs and styled table cells. Canonical prose: https://www.openpresentation.org/docs/reference/format-card",
    `- The gallery uses @openpresentation/opf ${OPF_CORE_VERSION}, including ColorRef and document variables. Every OPF document the gallery shows or generates embeds the catalog records it references (\`catalogs.default\`), so it renders the same in any engine offline. The published @openpresentation/cli provides \`opf embed\` to do the same for your own decks; it does not download remote media or data.`,
    "",
    "## OPF default catalog (resolve catalog ids here)",
    "",
    "The default OPF catalog is published in `@openpresentation/gallery` and displayed on this site. Its `catalogs.default.source` identifier is `" + GALLERY_CATALOG_SOURCE + "`. A bare reference (`\"layout\": \"two-column\"`) resolves in the document's `catalogs.custom`, then the records embedded under `catalogs.default`, then the catalog a host registered for that source; `name:id` resolves in the named group. Records validate against the OPF companion schemas; use these endpoints, not the `/api/*.json` gallery envelopes, to look up ids such as `narrative`, `tone`, `design.theme`, or `Slide.layout`.",
    "- Index: `GET /<kind>/index.json`, or `GET /<kind>` with `Accept: application/json`. Shape: `{ $schema, kind, version, description, contentSha256, records: [{ id, name, file, ... }] }`; records are in canonical order.",
    "- Record: `GET /<kind>/<id>.json`, or `GET /<kind>/<id>` with `Accept: application/json`. Gallery-only presentation metadata sits in the `x-gallery` member; drop top-level `x-*` members to get the pure OPF record.",
    "- `contentSha256`: SHA-256 of the canonical JSON (sorted keys, no whitespace) of the index-ordered records with top-level `x-*` members removed.",
    "- No OPF engine fetches these URLs. A host registers the catalog (`catalogs: [defaultCatalog]` from the `@openpresentation/gallery` package, the source of these files), and authoring tools embed every record a saved document uses.",
    "- Each intent layout (opf-layout/v1) is one ordered list of regions, declared once in reading order: a `direction` (`row` or `column`), then regions and nested splits with a `size`, accepted kinds, role, flow and anchor. Blocks bind by accepted kinds and role, or an explicit region pin; flowing regions reflow when content changes. The released @openpresentation/gallery package owns all records and previews.",
    "- Chart types, languages and social platforms are engine vocabularies, not catalog references: `chart.type`, the BCP-47 `language` tag and `socials` keys are validated by the OPF schema. Their records here are display metadata (labels, groups, profile URL patterns).",
    "- Chart series colors default to the deck color scheme: series 1 to 6 are `accent1` to `accent6` of the resolved scheme in order, series 7 to 12 the same accents mixed 40% toward white; each is then adjusted for contrast against the chart panel. `chart.colors` (core 0.21+) is a list of up to 24 ColorRefs (hex, scheme slot or role, `var:` variable) by position that replaces the palette color of that series (or pie slice); `chart.highlight` wins over both: named series and categories take the primary color and the rest a muted neutral.",
    `- Icons: an \`icon\` names a drawing of an icon set as \`set:name\` (\`lucide:rocket\`) on a list entry, a metric or a group; ${iconSets.map((set) => `${set.name} (\`${set.id}\`, ${set.iconCount} icons, ${set.license})`).join("; ")}. Browse and search: [Icons](${SITE_URL}/icons), presentation JSON [GET /api/icons.json](${SITE_URL}/api/icons.json); records [GET /icon-sets/index.json](${SITE_URL}/icon-sets/index.json) and \`/icon-sets/<set>.json\`. Hosts register them as \`galleryIconSets()\` from \`@openpresentation/gallery/icon-sets\`, which reads only the icons a deck draws.`,
    `- Shapes: a block with \`shape\` draws one of PowerPoint's ${shapeItems.length} preset shapes (\`chevron\`, \`rightArrow\`, \`rectangleCallout\`, ...) with optional \`text\`; \`shape: { name, fill, stroke, adjust }\` styles it; slide \`shapes\` add overlays and connectors. Every preset with its default frame and adjust values: [Shapes](${SITE_URL}/shapes), JSON [GET /api/shapes.json](${SITE_URL}/api/shapes.json).`,
    `- Diagrams: the \`diagram\` content kind is Mermaid, Graphviz DOT or PlantUML source on a slide, a block or a layout region that accepts \`diagram\`: a string, or \`{ source, syntax, alt }\`. The syntax is mermaid (the default), dot or plantuml. Engines draw it in the deck's own fonts and colors (node fills tinted from the slide variant's first accent, series from the chart series palette, labels in the font scheme's body font). In OPF Markdown, the mermaid, dot and plantuml fences preserve the selected source syntax. DOT and PlantUML use bounded readers and the shared pele engine; they do not install external Graphviz or JVM renderers. Samples with copyable OPF and Markdown: [Diagrams](${SITE_URL}/diagrams), JSON [GET /api/diagrams.json](${SITE_URL}/api/diagrams.json).`,
    "- Theme records list their own `variants`, each with an `id`, a `name`, and a value `variant` for `design.variant`. Choose `light1`, `light2`, `dark1`, `dark2` or any of `accent1` through `accent6` as the background slot, or write `{ background, accents }` to also reorder the six accent slots. All slots come from the theme's color scheme. Night (`night`) is a dark theme. To update a deck that used the retired `dark` theme, set `design.theme` to `classic` and `design.variant` to `dark1`. On picture and gradient backgrounds, use `tone` (`dark` or `light`) to set the text appearance.",
    "- Header and footer zones (`design.header`, `design.footer`: `start`, `center`, `end`) sit on the content inset (the slide padding, the body's left and right edge). A zone with no content lends its column to its neighbors, so a lone zone spans the content width. Zone text that wraps past two lines raises the `opf/furniture-wraps` warning. Core 0.22.0 behavior.",
    "- Table text asks for the body size (about 19 pt) and the whole table shrinks together when it does not fit; `TableCellStyle` has `bold`, so a numeric cell can be bold and keep its `format`. The slide tag (eyebrow) follows `design.title.align`, like the title, instead of `design.align`. Core 0.22.0 behavior.",
    ...OPF_CATALOG_KINDS.map(
      (entry) =>
        `- [${entry.kind}](${SITE_URL}/${entry.kind}/index.json) - ${["chartTypes", "languages", "socialPlatforms"].includes(entry.catalogKey) ? "display metadata" : `\`catalogs.<group>.${entry.catalogKey}\``}; records validate against ${entry.recordSchemaId}.`,
    ),
    "",
    "## Organization collection",
    `- [Published decks](${SITE_URL}/collection) and [organization catalog JSON](${SITE_URL}/collection/catalog.json). Each deck links to a portable OPF download with its referenced records embedded. [Hosting and collection files](${SITE_URL}/docs#company-galleries).`,
    "",
    "## Layout examples",
    `- [Complete layout examples](${site.origin}/api/layout-examples.json): portable OPF documents and their matching prepared previews, also available on each layout detail page. Open an example in the gallery editor to customize it.`,
    "",
    "## Dynamic composition",
    `- [Composition rules and complete examples](${site.origin}/api/composition.json): auto, grid, row, column, weights, and overflow diagnostics. Layout detail pages include an interactive text preview.`,
    `- [Pagination rules and a complete before/after example](${site.origin}/api/pagination.json): preserve text and groups while producing ordinary OPF slides.`,
    "",
    "> Find editable OPF slides. Fetch a layout by ID or start with a complete example from the registry.",
    "",
    "## Sections",
    "",
    ...referenceDimensions.map(lineForDimension),
    "",
    "## Quick Links",
    "",
    `- Home: ${SITE_URL}`,
    `- How it works: ${SITE_URL}/docs`,
    `- API & registry reference: ${SITE_URL}/docs/api`,
    `- Search index (all items + articles): ${SITE_URL}/api/search-index.json`,
    `- How-to articles: ${SITE_URL}/how-to`,
    `- OPF registry: ${getRegistryIndexUrl()}`,
    `- OPF schema: ${OPF_SCHEMA_URL}`,
    "- Related sites: openpresentation.org (open OPF format and tools, https://www.openpresentation.org), openpresentation.com (hosted developer-platform project, https://openpresentation.com), pptx.gallery (PowerPoint gallery, https://www.pptx.gallery)",
    "",
    ...linesForFontReplacements(),
    "## DAT-2258 QA (registry smoke)",
    "",
    `- Manifest (gallery URL → PNG filename): [GET /qa/dat-2258-manifest.json](${SITE_URL}/qa/dat-2258-manifest.json)`,
    "- Desktop captures: `/qa/dat-2258-*.png` on this host — same nine prod detail URLs as CI registry web smoke (includes `/color-schemes/*` and `/typography/*` alias routes).",
    "",
    "## OPF Registry",
    "",
    `The canonical registry index is [GET /registry.json](${getRegistryIndexUrl()}). It lists every registry item with \`name\`, \`type\`, \`registry_url\`, \`dependencies\`, and \`opf_version\`.`,
    "",
    `- opf_version: ${REGISTRY_OPF_VERSION}`,
    "- Descriptor pattern: `/registry/{category}/{slug}.json`",
    ...referenceDimensions.flatMap((dimension) => {
      const registryCategory = getRegistryCategoryForSourceSlug(dimension.slug);

      return registryCategory
        ? [`- ${dimension.name}: category \`${registryCategory}\`, ${dimension.items.length} descriptors`]
        : [];
    }),
    "",
    "## JSON API",
    "",
    "Each live gallery dimension exposes an OpenAPI-compatible JSON envelope with `version`, `dimension`, and `items` at minimum. Registry descriptors expose copyable OPF snippets and per-item metadata. These envelopes carry gallery presentation data in the gallery's own shape; to resolve OPF catalog ids use the OPF default catalog endpoints above.",
    "",
    ...referenceDimensions.map(
      (dimension) =>
        `- [${dimension.apiPath}](${SITE_URL}${dimension.apiPath}) - ${dimension.name} items for ${dimension.opfSchemaName}.`,
    ),
    "",
    "## Catalog Items",
    "",
    ...referenceDimensions.flatMap(linesForDimensionItems),
    "",
    "## Authentication",
    "",
    `${site.name} catalog pages, llms.txt, and JSON API endpoints are public and require no authentication.`,
    "",
    "## Key Facts",
    "",
    `- Base URL: ${SITE_URL}`,
    `- Catalog API version: 1.0`,
    "- OPF document schema: https://openpresentation.org/schema/opf/v1",
    "- Stable slugs are part of the OPF ecosystem contract; do not rename a slug without migration approval.",
    "- The gallery is a free, open library of pictures, decks and designs for slides, with a visual editor.",
    "",
  ].join("\n");

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=120, s-maxage=120, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
