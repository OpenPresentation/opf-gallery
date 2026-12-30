import { OPEN_SEARCH_EVENT } from "@/lib/open-search";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { Play, Search, X } from "lucide-react";
import type { SearchRecord } from "@/lib/search-index";
import type { FoundPicture } from "@/lib/picture-search";

const RESULT_LIMIT = 20;

let indexPromise: Promise<SearchRecord[]> | null = null;

function loadSearchIndex(): Promise<SearchRecord[]> {
  if (!indexPromise) {
    indexPromise = fetch("/api/search-index.json")
      .then((response) => {
        if (!response.ok) throw new Error(`Search index request failed: ${response.status}`);
        return response.json() as Promise<{ records: SearchRecord[] }>;
      })
      .then((data) => data.records)
      .catch((error) => {
        indexPromise = null;
        throw error;
      });
  }
  return indexPromise;
}

function scoreRecord(record: SearchRecord, terms: string[]): number {
  const title = record.title.toLowerCase();
  const group = record.group.toLowerCase();
  const keywords = record.keywords.toLowerCase();
  const description = record.description.toLowerCase();

  let total = 0;
  for (const term of terms) {
    let score = 0;
    if (title.startsWith(term)) score = 100;
    else if (title.includes(term)) score = 60;
    else if (keywords.includes(term)) score = 40;
    else if (group.includes(term)) score = 30;
    else if (description.includes(term)) score = 20;

    if (score === 0) return 0;
    total += score;
  }
  return total;
}

interface Result extends SearchRecord { score: number; picture?: FoundPicture }

const galleryNames: Record<string, string> = { motion: "Motion graphics" };
const galleryName = (gallery: string) => galleryNames[gallery] ?? gallery.charAt(0).toUpperCase() + gallery.slice(1);
/** The page of the gallery itself, on this host: a copy of the site stays on its own address. */
const localPath = (page: string) => new URL(page).pathname;

/** Designs, pages and articles from the index in the browser, and pictures from the Worker, best match first. */
function mergeResults(records: SearchRecord[], pictures: FoundPicture[], query: string): Result[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const shown = new Set(pictures.map((picture) => localPath(picture.page)));
  const designs = records.filter((record) => !shown.has(record.href)).map((record): Result => {
    const score = scoreRecord(record, terms) / terms.length;
    return { ...record, score: record.title.toLowerCase() === terms.join(" ") ? score + 30 : score };
  }).filter((result) => result.score > 0);
  const found = pictures.map((picture): Result => ({
    title: picture.title, href: localPath(picture.page), group: galleryName(picture.gallery), keywords: "", score: picture.score, picture,
    description: `${picture.library} · ${picture.use}`,
  }));

  return [...designs, ...found]
    .sort((a, b) => b.score - a.score || Number(!!a.picture) - Number(!!b.picture) || a.title.length - b.title.length)
    .slice(0, RESULT_LIMIT);
}

/** The pictures for what is typed. An older answer never replaces a newer one, and a failed one leaves the designs. */
function usePictures(query: string) {
  const [answer, setAnswer] = useState<{ query: string; pictures: FoundPicture[] }>({ query: "", pictures: [] });
  const words = query.trim();
  useEffect(() => {
    if (words.length < 2) return;
    const request = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/pictures?limit=14&per_gallery=4&q=${encodeURIComponent(words)}`, { signal: request.signal })
        .then((response) => (response.ok ? (response.json() as Promise<{ pictures: FoundPicture[] }>) : { pictures: [] }))
        .then(({ pictures }) => setAnswer({ query: words, pictures }))
        .catch(() => { if (!request.signal.aborted) setAnswer({ query: words, pictures: [] }); });
    }, 120);
    return () => { clearTimeout(timer); request.abort(); };
  }, [words]);
  const waiting = words.length >= 2 && answer.query !== words;
  // While the next letters are typed, the last pictures stay only if they still answer the start of the words.
  return { pictures: words.length >= 2 && (!waiting || words.startsWith(answer.query)) && answer.query ? answer.pictures : [], waiting };
}

function ResultPicture({ picture }: { picture: FoundPicture }) {
  if (picture.format === "mp4") return <Play className="h-4 w-4 text-muted-foreground" aria-hidden="true" />;
  // The answer names the published site; a preview or a copy of the gallery shows its own files.
  const { origin } = new URL(picture.page);
  return <img src={picture.file.startsWith(`${origin}/`) ? picture.file.slice(origin.length) : picture.file} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />;
}

export function SearchCommand({ mobile = false }: { mobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState<SearchRecord[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  // True once the global shortcut listener is attached (after hydration); exposed as data-shortcut-ready.
  const [shortcutReady, setShortcutReady] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const { pictures, waiting } = usePictures(open ? query : "");
  const results = useMemo(
    () => mergeResults(records ?? [], pictures, query),
    [records, pictures, query]
  );

  const openPalette = useCallback(() => {
    setOpen(true);
    setLoadFailed(false);
    loadSearchIndex()
      .then(setRecords)
      .catch(() => setLoadFailed(true));
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) closePalette();
        else openPalette();
      }
    }

    // Only the desktop instance owns the global shortcut so it fires once.
    if (mobile) return;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_SEARCH_EVENT, openPalette);
    setShortcutReady(true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_SEARCH_EVENT, openPalette);
    };
  }, [open, mobile, openPalette, closePalette]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const selectResult = useCallback(
    (record: Result) => {
      track("search_select", {
        query,
        href: record.href,
        group: record.group,
      });
      closePalette();
      window.location.assign(record.href);
    },
    [query, closePalette]
  );

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length === 0) return;
      const nextIndex =
        event.key === "ArrowDown"
          ? Math.min(activeIndex + 1, results.length - 1)
          : Math.max(activeIndex - 1, 0);
      setActiveIndex(nextIndex);
      scrollActiveIntoView(nextIndex);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const record = results[activeIndex];
      if (record) selectResult(record);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closePalette();
    }
  }

  function scrollActiveIntoView(index: number) {
    listRef.current
      ?.querySelector(`[data-result-index="${index}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      {mobile ? (
        <button
          type="button"
          onClick={openPalette}
          className="flex w-full items-center gap-2 py-2 text-sm text-[var(--ink-600)] hover:text-[var(--ink-900)] transition-colors"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          Search everything…
        </button>
      ) : (
        <button
          type="button"
          className="search"
          onClick={openPalette}
          aria-label="Search the catalog"
          data-shortcut-ready={shortcutReady ? "true" : undefined}
        >
          <Search aria-hidden="true" />
          <span>Search everything…</span>
          <span className="kbd" aria-hidden="true">
            ⌘K
          </span>
        </button>
      )}

      {open ? (
        <dialog
          ref={dialogRef}
          aria-label="Search the catalog"
          onCancel={(event) => {
            event.preventDefault();
            closePalette();
          }}
          className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-transparent p-0 text-foreground backdrop:bg-transparent"
        >
          <div
            className="flex h-full items-start justify-center bg-foreground/20 p-4 pt-[12vh] backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closePalette();
            }}
          >
            <div
              className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
            >
              <div className="flex items-center gap-3 border-b border-border px-4">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={onInputKeyDown}
                  placeholder="Try sales regions, rocket or timeline"
                  aria-label="Search query"
                  role="combobox"
                  aria-expanded={results.length > 0}
                  aria-controls="search-command-results"
                  aria-activedescendant={
                    results[activeIndex] ? `search-result-${activeIndex}` : undefined
                  }
                  className="w-full bg-transparent py-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <button
                  type="button"
                  onClick={closePalette}
                  aria-label="Close search"
                  className="rounded-md p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="max-h-[50vh] overflow-y-auto">
                {loadFailed && results.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                    Search is unavailable right now. Try again in a moment.
                  </p>
                ) : query.trim() === "" ? (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                    Search every layout, theme, picture, icon, map, logo and article.
                  </p>
                ) : results.length === 0 && (!records || waiting) ? (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading…</p>
                ) : results.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No matches for “{query}”.
                  </p>
                ) : (
                  <ul ref={listRef} id="search-command-results" role="listbox" className="py-2">
                    {results.map((record, index) => (
                      <li
                        key={record.href}
                        id={`search-result-${index}`}
                        data-result-index={index}
                        role="option"
                        aria-selected={index === activeIndex}
                      >
                        <button
                          type="button"
                          onClick={() => selectResult(record)}
                          onMouseEnter={() => setActiveIndex(index)}
                          className={`flex w-full items-center gap-3 px-4 py-2 text-left ${
                            index === activeIndex ? "bg-muted/40" : ""
                          }`}
                        >
                          {record.picture ? (
                            <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded border border-border bg-white p-1">
                              <ResultPicture picture={record.picture} />
                            </span>
                          ) : null}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-foreground">
                              {record.title}
                            </span>
                            {record.description ? (
                              <span className="block truncate text-xs text-muted-foreground">
                                {record.description}
                              </span>
                            ) : null}
                          </span>
                          <span className="shrink-0 rounded-full bg-muted/50 px-2 py-0.5 text-[11px] text-muted-foreground">
                            {record.group}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </dialog>
      ) : null}
    </>
  );
}
