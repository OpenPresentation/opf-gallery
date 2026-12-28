import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEarlyInput } from "@/components/use-early-input";
import { Check, Search } from "lucide-react";
import { track } from "@/lib/analytics";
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
    return sets.flatMap((set) => {
      const record = loaded[set.id];
      return Object.entries(record.icons)
        .filter(([name]) => matches(terms, name, record.keywords?.[name]))
        .map(([name, path]) => ({ set: set.id, name, path }));
    });
  }, [ready, terms, initial, sets, loaded]);

  const copy = useCallback(async (reference: string) => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(reference);
      track("opf_snippet_copy", { dimension: "icons", slug: reference, page_path: window.location.pathname });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }, []);

  const bySet = Object.fromEntries(sets.map((set) => [set.id, set]));
  const shown = results.slice(0, limit);
  const total = ready ? results.length : null;

  return (
    <div>
      <label className="relative mb-4 block">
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
      <p className="mb-6 text-sm text-muted-foreground" aria-live="polite" data-icon-count>
        {status === "error"
          ? "The icon files could not be loaded. Reload the page to try again."
          : status === "idle"
            ? "Search to browse every icon. Select an icon below to copy its reference."
            : total === null
              ? "Loading the icons…"
              : `${total.toLocaleString("en-US")} ${total === 1 ? "icon" : "icons"}${terms.length ? ` for “${query.trim()}”` : ""}. Select an icon to copy its reference.`}
      </p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8" data-icon-grid>
        {shown.map((tile) => {
          const set = bySet[tile.set];
          const reference = `${tile.set}:${tile.name}`;
          return (
            <li key={reference}>
              <button
                type="button"
                onClick={() => copy(reference)}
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
    </div>
  );
}
