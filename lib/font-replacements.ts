import fontReplacementsData from "@/data/font-replacements.json";
import {
  CORE_FONT_POLICY_URL,
  FONT_ROLE_LABELS,
  type FontRole,
  type FontReplacementStatus,
  type FontRoleSummary,
} from "@/lib/font-replacements-meta";
import { SITE_URL } from "@/lib/reference-data";

export * from "@/lib/font-replacements-meta";

/** Width comparison against the selected font, measured by OPF core (see `policy.measurement`). */
export interface FontReplacementMeasurement {
  meanAbsWidthDelta: number;
  meanWidthDelta: number;
  maxAbsWidthDelta: number;
  styles: number;
  reference: string;
}

export interface FontReplacementFont {
  family: string;
  tier: "metric-compatible" | "visual look-alike";
  weight?: number;
  license: string;
  sourceUrl: string | null;
  googleFontsUrl?: string;
  measured: FontReplacementMeasurement | null;
  metricModeFallback?: boolean;
  provisionalDecision?: string;
}

export interface FontReplacementEntry {
  family: string;
  licenseClass: "open" | "proprietary";
  licenseDetail: string;
  status: FontReplacementStatus;
  replacement: FontReplacementFont | null;
  usedDirectly?: boolean;
  sourceUrl?: string | null;
  googleFontsUrl?: string;
  alternates: string[];
  availability: string[];
  embeddableByOpf: boolean;
  note?: string;
  policySources: string[];
  schemeCount: number;
}

export interface FontReplacementData {
  version: number;
  contract: string;
  source: {
    repository: string;
    commit: string | null;
    policy: { path: string; sha256: string; schema: string; version: number | null };
    docs: { policy: string; table: string };
  };
  policy: {
    statement: string;
    statuses: Record<FontReplacementStatus, string>;
    pptxExport: { writes: string; availableFrom: string | null; caveat: string | null };
    measurement: Record<string, string> | null;
    provisionalDecisions: {
      status: string | null;
      decisions: Record<string, { replacement: string; compatibility: string; note?: string; metricModeFallback?: boolean }>;
    };
  };
  counts: Record<"families" | FontReplacementStatus, number>;
  families: FontReplacementEntry[];
  unusedWithoutReplacement: Array<
    Pick<FontReplacementEntry, "family" | "licenseClass" | "licenseDetail" | "status" | "replacement" | "note" | "schemeCount">
  >;
  schemes: Record<string, { heading: string; body: string }>;
}

export const fontReplacements = fontReplacementsData as unknown as FontReplacementData;

export const FONT_REPLACEMENTS_API_PATH = "/api/font-replacements.json";

const byFamily = new Map(fontReplacements.families.map((entry) => [entry.family.toLowerCase(), entry]));

/** The replacement row for a font family (case-insensitive). Throws when there is none: never silently missing. */
export function getFontReplacement(family: string): FontReplacementEntry {
  const entry = byFamily.get(family.trim().toLowerCase());
  if (!entry) {
    throw new Error(`No font replacement data for "${family}". Run scripts/import-font-replacements.mjs.`);
  }
  return entry;
}

/** The family the preview draws: the open font itself, its open replacement, or null. */
export function getPreviewFamily(entry: FontReplacementEntry): string | null {
  if (entry.replacement) return entry.replacement.family;
  return entry.status === "open" ? entry.family : null;
}

export interface SchemeFontRole {
  role: FontRole;
  label: string;
  /** The font the scheme names and the PPTX writes. */
  selected: string;
  entry: FontReplacementEntry;
  previewFamily: string | null;
}

type SchemeFonts = { id?: string; slug?: string; heading: string; body: string };

/** Heading and body roles of a scheme, each with its replacement data. */
export function getSchemeFontRoles(scheme: SchemeFonts): SchemeFontRole[] {
  return (["heading", "body"] as const).map((role) => {
    const entry = getFontReplacement(scheme[role]);
    return { role, label: FONT_ROLE_LABELS[role], selected: scheme[role], entry, previewFamily: getPreviewFamily(entry) };
  });
}

export function getSchemeFontSummaries(scheme: SchemeFonts): FontRoleSummary[] {
  return getSchemeFontRoles(scheme).map(({ role, selected, entry, previewFamily }) => ({
    role,
    selected,
    status: entry.status,
    previewFamily,
    usedDirectly: entry.usedDirectly !== false,
  }));
}

export function getSchemeFontSummaryMap(schemes: SchemeFonts[]) {
  return Object.fromEntries(
    schemes.map((scheme) => [(scheme.id ?? scheme.slug) as string, getSchemeFontSummaries(scheme)]),
  );
}

/** " (from the next opf-pptx release; this site updates with it)" while the export caveat applies, else "". */
export function exportCaveat(): string {
  const caveat = fontReplacements.policy.pptxExport.caveat;
  return caveat ? ` (${caveat})` : "";
}

function roleForApi({ selected, entry, previewFamily }: SchemeFontRole) {
  return {
    selected,
    licenseClass: entry.licenseClass,
    status: entry.status,
    openReplacement: {
      family: previewFamily,
      tier: entry.replacement?.tier ?? null,
      license: entry.replacement?.license ?? (entry.status === "open" ? entry.licenseDetail : null),
      sourceUrl: entry.replacement?.sourceUrl ?? (entry.status === "open" ? entry.sourceUrl ?? null : null),
      measured: entry.replacement?.measured ?? null,
    },
    powerpointExport: {
      family: selected,
      ...(fontReplacements.policy.pptxExport.availableFrom
        ? { availableFrom: fontReplacements.policy.pptxExport.availableFrom }
        : {}),
    },
  };
}

/** Per-role replacement data for one scheme, for JSON endpoints (additive; scheme records are untouched). */
export function buildSchemeFontReplacements(scheme: SchemeFonts) {
  const [heading, body] = getSchemeFontRoles(scheme);
  return { heading: roleForApi(heading), body: roleForApi(body) };
}

function source() {
  return {
    repository: fontReplacements.source.repository,
    commit: fontReplacements.source.commit,
    policy: fontReplacements.source.policy,
    docs: fontReplacements.source.docs,
  };
}

/** The `fontReplacements` block of /api/font-schemes.json: source, counts and per-scheme roles. */
export function buildFontSchemesApiBlock(schemes: SchemeFonts[]) {
  return {
    endpoint: `${SITE_URL}${FONT_REPLACEMENTS_API_PATH}`,
    policyUrl: CORE_FONT_POLICY_URL,
    note: fontReplacements.policy.statement,
    source: source(),
    counts: fontReplacements.counts,
    bySlug: Object.fromEntries(
      schemes.map((scheme) => [(scheme.id ?? scheme.slug) as string, buildSchemeFontReplacements(scheme)]),
    ),
  };
}

/** Body of /api/font-replacements.json. */
export function buildFontReplacementsEnvelope() {
  return {
    version: fontReplacements.version,
    dimension: "font-replacements",
    contract: fontReplacements.contract,
    name: "Open replacement fonts",
    description:
      "For every font family a gallery font scheme names: its license class and its open replacement (metric-compatible, look-alike only, no open replacement, or the open font itself). OPF exports name the selected font; see policy.pptxExport for when that reaches a published release.",
    routes: {
      web: `${SITE_URL}/font-schemes`,
      api: `${SITE_URL}${FONT_REPLACEMENTS_API_PATH}`,
    },
    source: source(),
    policy: fontReplacements.policy,
    counts: fontReplacements.counts,
    items: fontReplacements.families,
    unusedWithoutReplacement: fontReplacements.unusedWithoutReplacement,
    schemes: fontReplacements.schemes,
  };
}
