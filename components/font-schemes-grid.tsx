import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { previewsUsePhrase, type FontRoleSummary } from "@/lib/font-replacements-meta";
import { previewFontStack } from "@/lib/preview-fonts";
import { getFontSchemeRouteSlug, type FontScheme } from "@/lib/reference-data";

function fontStyle(stack: string, weight: number): CSSProperties {
  return {
    fontFamily: previewFontStack(stack),
    fontWeight: weight,
  };
}

/** One line per distinct font: what the preview draws (the selected font if installed, else its open replacement). */
function FontPreviewLines({ roles }: { roles: FontRoleSummary[] }) {
  const [heading, body] = roles;
  const rows =
    heading.selected === body.selected
      ? [{ label: "Heading and body", summary: heading }]
      : [
          { label: "Heading", summary: heading },
          { label: "Body", summary: body },
        ];

  return (
    <ul className="space-y-1 text-xs leading-relaxed text-muted-foreground" aria-label="Preview fonts" data-font-preview-lines>
      {rows.map(({ label, summary }) => (
        <li key={label}>
          <span className="text-foreground">{label}:</span> {previewsUsePhrase(summary)}
        </li>
      ))}
    </ul>
  );
}

export function FontSchemeCard({ scheme, fontRoles }: { scheme: FontScheme; fontRoles?: FontRoleSummary[] }) {
  const previewText = scheme.sampleText || "The quick brown fox jumps over the lazy dog.";
  const routeSlug = getFontSchemeRouteSlug(scheme);

  return (
    <div className="h-full">
      <a
        href={`/font-schemes/${routeSlug}`}
        className="block h-full rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      >
        <article className="flex h-full flex-col rounded-lg border border-border bg-card p-6 transition-all duration-300 hover:border-accent/20 hover:shadow-lg">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">
            {scheme.typeLabel}
          </span>
          <span className="rounded-full bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">
            {scheme.languageLabel}
          </span>
          {scheme.legacy ? (
            <span className="rounded-full bg-accent/10 px-2.5 py-1 text-xs text-accent">
              Legacy
            </span>
          ) : null}
        </div>
        <div className="mb-5 min-h-32 space-y-3">
          <h2
            className="text-3xl leading-tight text-foreground"
            style={fontStyle(scheme.headingStack, scheme.headingWeight)}
          >
            {scheme.heading}
          </h2>
          <p
            className="text-sm leading-relaxed text-muted-foreground"
            style={fontStyle(scheme.bodyStack, scheme.bodyWeight)}
          >
            {scheme.body}: {previewText}
          </p>
        </div>
        <div className="mt-auto space-y-3">
          <div>
            <h3 className="font-display text-xl text-foreground">{scheme.name}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {scheme.description}
            </p>
          </div>
          {fontRoles ? <FontPreviewLines roles={fontRoles} /> : null}
          <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
            {scheme.readabilityScore !== undefined && <span>Readability {scheme.readabilityScore}/10</span>}
            <span>{scheme.webFontFamilies.length > 0 ? "Web preview" : "System font"}</span>
          </div>
        </div>
      </article>
      </a>
      <CatalogItemActions dimension="font-schemes" slug={routeSlug} />
    </div>
  );
}

function FilterButton({
  active,
  count,
  label,
  onClick,
}: {
  active: boolean;
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`tap rounded-full border px-3 py-1.5 text-xs transition-colors ${
        active
          ? "border-accent bg-accent/10 text-accent"
          : "border-border text-muted-foreground hover:border-accent/40 hover:text-foreground"
      }`}
    >
      <span>{label}</span>
      <span className="ml-1.5 font-mono opacity-70">{count}</span>
    </button>
  );
}

function facetValues(
  schemes: FontScheme[],
  crossFiltered: FontScheme[],
  read: (scheme: FontScheme) => string
) {
  // Enumerate values from the full list so options never disappear, but count
  // against the other facet's selection so totals match the visible cards.
  const counts = new Map<string, number>();
  for (const scheme of schemes) {
    counts.set(read(scheme), 0);
  }
  for (const scheme of crossFiltered) {
    const value = read(scheme);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function FontSchemesGrid({
  schemes,
  fontRoles,
}: {
  schemes: FontScheme[];
  fontRoles?: Record<string, FontRoleSummary[]>;
}) {
  const [activeType, setActiveType] = useState("all");
  const [activeLanguage, setActiveLanguage] = useState("all");

  const typeMatches = useMemo(
    () =>
      activeLanguage === "all"
        ? schemes
        : schemes.filter((scheme) => scheme.languageLabel === activeLanguage),
    [schemes, activeLanguage]
  );
  const languageMatches = useMemo(
    () =>
      activeType === "all"
        ? schemes
        : schemes.filter((scheme) => scheme.typeLabel === activeType),
    [schemes, activeType]
  );

  const typeFacets = useMemo(
    () => facetValues(schemes, typeMatches, (s) => s.typeLabel),
    [schemes, typeMatches]
  );
  const languageFacets = useMemo(
    () => facetValues(schemes, languageMatches, (s) => s.languageLabel),
    [schemes, languageMatches]
  );

  const filtered = schemes.filter(
    (scheme) =>
      (activeType === "all" || scheme.typeLabel === activeType) &&
      (activeLanguage === "all" || scheme.languageLabel === activeLanguage)
  );

  const hasActiveFilter = activeType !== "all" || activeLanguage !== "all";

  return (
    <>
      <section
        aria-labelledby="font-scheme-filter-heading"
        className="mb-10 rounded-lg border border-border bg-card p-5"
      >
        <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="font-scheme-filter-heading" className="font-medium text-foreground">
              Filter Font Schemes
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {filtered.length} of {schemes.length} schemes shown
            </p>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setActiveType("all");
                setActiveLanguage("all");
              }}
              className="self-start text-sm text-muted-foreground underline decoration-accent/40 underline-offset-4 hover:text-foreground hover:decoration-accent md:self-auto"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">Style</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by style">
              <FilterButton
                active={activeType === "all"}
                count={typeMatches.length}
                label="All"
                onClick={() => setActiveType("all")}
              />
              {typeFacets.map(([value, count]) => (
                <FilterButton
                  key={value}
                  active={activeType === value}
                  count={count}
                  label={value}
                  onClick={() => setActiveType(value)}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">
              Language Support
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by language support">
              <FilterButton
                active={activeLanguage === "all"}
                count={languageMatches.length}
                label="All"
                onClick={() => setActiveLanguage("all")}
              />
              {languageFacets.map(([value, count]) => (
                <FilterButton
                  key={value}
                  active={activeLanguage === value}
                  count={count}
                  label={value}
                  onClick={() => setActiveLanguage(value)}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((scheme) => (
          <FontSchemeCard
            key={getFontSchemeRouteSlug(scheme)}
            scheme={scheme}
            fontRoles={fontRoles?.[getFontSchemeRouteSlug(scheme)]}
          />
        ))}
      </div>
      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No font schemes match the current filters.
        </p>
      ) : null}
    </>
  );
}
