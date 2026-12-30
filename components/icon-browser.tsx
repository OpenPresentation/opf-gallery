import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEarlyInput } from "@/components/use-early-input";
import { Check, Download, Search } from "lucide-react";
import { PRIMARY, SECONDARY } from "@/components/picture-actions";
import { useCountedSearch } from "@/components/use-counted-search";
import { countCopy } from "@/lib/analytics";
import { type IconPath, iconParts } from "@/lib/icon-path";

export interface IconBrowserSet {
  id: string;
  name: string;
  file: string;
  svg: {
    viewBox: string;
    fill: string;
    stroke: string;
    strokeWidth?: number;
    strokeLinecap?: "round" | "butt" | "square";
    strokeLinejoin?: "round" | "bevel" | "miter";
  };
}

export interface IconTile {
  set: string;
  name: string;
  path: IconPath;
}

interface LoadedSet {
  icons: Record<string, IconPath>;
  keywords?: Record<string, string[]>;
}

const PAGE = 240;

/** Every word of the query must start a word of the icon's name or one of its keywords. */
function matches(query: string[], name: string, keywords: readonly string[] = []) {
  if (query.length === 0) return true;
  const words = [...name.split("-"), ...keywords.flatMap((word) => word.toLowerCase().split(/[-\s]+/))];
  return query.every((term) => name.includes(term) || words.some((word) => word.startsWith(term)));
}

/**
 * Browse and search the gallery's icon sets. The set files are fetched from /icon-sets/ when needed (on load for one set,
 * on the first search for every set); `initial` is the server-rendered first page, so the page reads without script.
 */
export function IconBrowser({ sets, initial, autoLoad }: { sets: IconBrowserSet[]; initial: IconTile[]; autoLoad: boolean }) {
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState<Record<string, LoadedSet>>({});
  const [status, setStatus] = useState<"idle" | "loading" | "loaded" | "error">("idle");
  const [limit, setLimit] = useState(PAGE);
  const [copied, setCopied] = useState<string | null>(null);
  const [picked, setPicked] = useState<IconTile | null>(null);
  const [style, setStyle] = useState("");
  // True once the island has hydrated and the search field has its handlers; exposed as data-icons-ready.
  const [hydrated, setHydrated] = useState(false);
  const started = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setStatus("loading");
    Promise.all(sets.map((set) => fetch(set.file).then((response) => {
      if (!response.ok) throw new Error(`${set.file}: ${response.status}`);
      return response.json() as Promise<LoadedSet>;
    })))
      .then((records) => {
        setLoaded(Object.fromEntries(records.map((record, at) => [sets[at].id, record])));
        setStatus("loaded");
      })
      .catch(() => setStatus("error"));
  }, [sets]);

  useEffect(() => {
    setHydrated(true);
    // A focus that happened before hydration fired no onFocus: load now, as that focus would have.
    if (autoLoad || document.activeElement === search.current) load();
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [autoLoad, load]);

  useEarlyInput(search, query, (value) => { load(); setQuery(String(value)); setLimit(PAGE); });

  const terms = useMemo(() => query.toLowerCase().trim().split(/\s+/).filter(Boolean), [query]);
  const ready = sets.every((set) => loaded[set.id]);
  const results = useMemo<IconTile[]>(() => {
    if (!ready) return terms.length ? initial.filter((tile) => matches(terms, tile.name)) : initial;
    return sets.filter((set) => !style || (style === "filled") === (set.svg.fill === "currentColor")).flatMap((set) => {
      const record = loaded[set.id];
      return Object.entries(record.icons)
        .filter(([name]) => matches(terms, name, record.keywords?.[name]))
        .map(([name, path]) => ({ set: set.id, name, path }));
    });
  }, [ready, terms, style, initial, sets, loaded]);

  const copy = useCallback(async (tile: IconTile) => {
    const reference = `${tile.set}:${tile.name}`;
    setPicked(tile);
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(reference);
      countCopy(reference);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }, []);

  const bySet = Object.fromEntries(sets.map((set) => [set.id, set]));
  const shown = results.slice(0, limit);
  const total = ready ? results.length : null;
  useCountedSearch(query, total ?? undefined);

  const mixed = new Set(sets.map((set) => set.svg.fill)).size > 1;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4">
      <label className="relative block min-w-0 grow basis-64">
        <span className="sr-only">Search icons by name or tag</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          ref={search}
          onFocus={load}
          onChange={(event) => { load(); setQuery(event.target.value); setLimit(PAGE); }}
          placeholder="Search icons: rocket, chart, user, arrow"
          className="h-11 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          data-icon-search
          data-icons-ready={hydrated ? "true" : undefined}
        />
      </label>
      {mixed ? (
        <label className="flex items-center gap-3 text-sm text-foreground">Style
          <select value={style} onChange={(event) => { load(); setStyle(event.target.value); setLimit(PAGE); }} data-icon-style
            className="h-11 rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <option value="">Any</option><option value="line">Line</option><option value="filled">Filled</option>
          </select>
        </label>
      ) : null}
      </div>
      <p className="mb-6 text-sm text-muted-foreground" aria-live="polite" data-icon-count>
        {status === "error"
          ? "The icon files could not be loaded. Reload the page to try again."
          : status === "idle"
            ? "Search to browse every icon. Pick an icon below to copy its name."
            : total === null
              ? "Loading the icons…"
              : `${total.toLocaleString("en-US")} ${total === 1 ? "icon" : "icons"}${terms.length ? ` for “${query.trim()}”` : ""}. Pick an icon to copy its name.`}
      </p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8" data-icon-grid>
        {shown.map((tile) => {
          const set = bySet[tile.set];
          const reference = `${tile.set}:${tile.name}`;
          return (
            <li key={reference}>
              <button
                type="button"
                onClick={() => copy(tile)}
                aria-label={`Copy ${reference}`}
                title={reference}
                data-icon={reference}
                className="tap flex h-full w-full flex-col items-center gap-2 rounded-md border border-border bg-card px-2 py-3 text-foreground transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {copied === reference ? (
                  <Check className="h-7 w-7 text-accent" aria-hidden="true" />
                ) : (
                  <svg
                    aria-hidden="true"
                    className="h-7 w-7"
                    viewBox={set.svg.viewBox}
                    fill={set.svg.fill}
                    stroke={set.svg.stroke}
                    strokeWidth={set.svg.strokeWidth}
                    strokeLinecap={set.svg.strokeLinecap}
                    strokeLinejoin={set.svg.strokeLinejoin}
                  >
                    {iconParts(tile.path).map((part) => (
                      <path key={part.paint} d={part.d} {...(part.paint === "fill" ? { fill: "currentColor", stroke: "none" } : part.paint === "stroke" ? { fill: "none", stroke: "currentColor" } : {})} />
                    ))}
                  </svg>
                )}
                <span aria-live="polite" className="w-full truncate text-center font-mono text-[11px] leading-tight text-muted-foreground">
                  {copied === reference ? "Copied" : sets.length > 1 ? reference : tile.name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {results.length > shown.length ? (
        <button
          type="button"
          onClick={() => setLimit((value) => value + PAGE * 2)}
          className="tap mt-6 rounded-md border border-border bg-background px-4 py-2 text-sm text-foreground hover:border-foreground/40"
        >
          Show more ({(results.length - shown.length).toLocaleString("en-US")} more)
        </button>
      ) : null}
      {picked ? (
        <div className="sticky bottom-4 z-10 mt-6 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background p-3 shadow-lg" data-icon-picked={`${picked.set}:${picked.name}`}>
          <img src={`/icon-sets/${picked.set}/${picked.name}.svg`} alt="" width={36} height={36} className="h-9 w-9" />
          <p className="min-w-0 grow basis-40 text-sm"><code className="block truncate font-mono text-foreground">{picked.set}:{picked.name}</code><span className="text-muted-foreground">Name copied</span></p>
          <a href={`/icon-sets/${picked.set}/${picked.name}.svg`} download={`${picked.name}.svg`} className={SECONDARY} data-icon-download><Download className="h-4 w-4" aria-hidden="true" /> SVG</a>
          <a href={`/icons/${picked.set}/${picked.name}`} className={PRIMARY} data-icon-open>Color, PNG and slide</a>
        </div>
      ) : null}
    </div>
  );
}
