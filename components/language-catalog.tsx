import { useMemo, useRef, useState } from "react";
import { useEarlyInput } from "@/components/use-early-input";
import { Languages, Search } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import {
  getLanguageMeta,
  getLanguageSearchText,
  languageScriptGroups,
  normalizeLanguageSearch,
  type LanguageScriptFamily,
} from "@/lib/language-metadata";
import type { LanguageItem } from "@/lib/reference-data";
import { cn } from "@/lib/utils";

type ScriptFilter = "all" | LanguageScriptFamily;

interface LanguageCatalogProps {
  languages: LanguageItem[];
}

export function LanguageCatalog({ languages }: LanguageCatalogProps) {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  useEarlyInput(search, query, (value) => setQuery(String(value)));
  const [scriptFilter, setScriptFilter] = useState<ScriptFilter>("all");

  const searchableLanguages = useMemo(
    () =>
      languages.map((language) => ({
        language,
        meta: getLanguageMeta(language),
        searchText: getLanguageSearchText(language),
      })),
    [languages],
  );

  const filteredLanguages = useMemo(() => {
    const normalizedQuery = normalizeLanguageSearch(query.trim());

    return searchableLanguages.filter(({ meta, searchText }) => {
      const matchesScript =
        scriptFilter === "all" || meta.scriptFamily === scriptFilter;
      const matchesQuery =
        !normalizedQuery || searchText.includes(normalizedQuery);

      return matchesScript && matchesQuery;
    });
  }, [query, scriptFilter, searchableLanguages]);

  const groupedLanguages = useMemo(
    () =>
      languageScriptGroups
        .filter((group) => group.id !== "all")
        .map((group) => ({
          ...group,
          languages: filteredLanguages
            .filter(({ meta }) => meta.scriptFamily === group.id)
            .sort((a, b) => a.language.name.localeCompare(b.language.name)),
        }))
        .filter((group) => group.languages.length > 0),
    [filteredLanguages],
  );

  function resetFilters() {
    setQuery("");
    setScriptFilter("all");
  }

  return (
    <>
      <section className="sticky top-[65px] z-40 -mx-[var(--gutter)] mb-8 border-b border-border bg-background px-[var(--gutter)] py-4">
        <div className="space-y-4">
          <div className="max-w-xl">
            <label className="sr-only" htmlFor="language-search">
              Search languages
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                id="language-search"
                ref={search}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, code, or BCP-47 tag"
                className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm text-foreground transition-colors duration-150 placeholder:text-muted-foreground focus-visible:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
              />
            </div>
          </div>

          <div
            className="flex flex-wrap gap-2"
            aria-label="Script family"
          >
            {languageScriptGroups.map((group) => {
              const active = scriptFilter === group.id;

              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScriptFilter(group.id as ScriptFilter)}
                  className={cn(
                    "tap rounded-full border px-3 py-1.5 text-xs transition-colors duration-150",
                    active
                      ? "border-accent/30 bg-accent/10 text-accent"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {group.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-muted-foreground" aria-live="polite">
            Showing{" "}
            <span className="font-mono tabular-nums text-foreground">
              {filteredLanguages.length}
            </span>{" "}
            of{" "}
            <span className="font-mono tabular-nums text-foreground">
              {languages.length}
            </span>{" "}
            OPF language records
          </p>
        </div>
      </section>

      {filteredLanguages.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card/50 p-12 text-center">
          <Languages
            className="mx-auto mb-4 size-8 text-accent"
            aria-hidden="true"
          />
          <h2 className="font-display text-2xl text-foreground">
            No languages match this search
          </h2>
          <p className="mx-auto mt-3 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
            Try a BCP-47 tag such as <code>pt</code>, an OPF id such as{" "}
            <code>portuguese</code>, or an English language name.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-6 rounded-full border border-accent/30 bg-accent/10 px-4 py-2 text-sm text-accent transition-colors duration-150 hover:bg-accent/15"
          >
            Reset filters
          </button>
        </div>
      ) : scriptFilter === "all" ? (
        <div className="space-y-12">
          {groupedLanguages.map((group) => (
            <section key={group.id} aria-labelledby={`languages-${group.id}`}>
              <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-border pb-3">
                <h2
                  id={`languages-${group.id}`}
                  className="font-display text-2xl text-foreground"
                >
                  {group.label}
                </h2>
                <span className="text-xs uppercase text-muted-foreground">
                  {group.languages.length} languages
                </span>
              </div>
              <LanguageGrid entries={group.languages} />
            </section>
          ))}
        </div>
      ) : (
        <LanguageGrid entries={filteredLanguages} />
      )}
    </>
  );
}

function LanguageGrid({
  entries,
}: {
  entries: {
    language: LanguageItem;
    meta: ReturnType<typeof getLanguageMeta>;
  }[];
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map(({ language, meta }) => (
        <div key={language.id}>
        <a
          href={`/languages/${language.id}`}
          className="group flex min-h-44 flex-col rounded-lg border border-border bg-card p-5 transition-colors duration-150 hover:border-accent/30"
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                className="truncate font-display font-semibold text-xl text-foreground transition-colors duration-150 group-hover:text-accent"
                lang={language.bcp47}
                dir={meta.direction}
              >
                {meta.nativeName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {language.name}
              </p>
            </div>
            <code className="shrink-0 rounded-full bg-muted px-2.5 py-1 font-mono text-[0.7rem] text-foreground">
              {language.bcp47}
            </code>
          </div>

          <p
            className="mb-4 line-clamp-2 text-sm leading-relaxed text-muted-foreground"
            lang={language.bcp47}
            dir={meta.direction}
          >
            {language.summary ??
              `${language.name} presentation content names the ${language.bcp47} language tag.`}
          </p>

          <div className="mt-auto flex flex-wrap items-center gap-2 text-[0.65rem] uppercase text-muted-foreground">
            <span>{meta.scriptLabel}</span>
            <span aria-hidden="true" className="size-1 rounded-full bg-border" />
            <span>{meta.regionLabel}</span>
            {meta.isRtl ? (
              <>
                <span
                  aria-hidden="true"
                  className="size-1 rounded-full bg-border"
                />
                <span>RTL</span>
              </>
            ) : null}
          </div>
        </a>
        <CatalogItemActions dimension="languages" slug={language.id} />
        </div>
      ))}
    </div>
  );
}
