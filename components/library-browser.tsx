import { useEffect, useMemo, useRef, useState } from "react";
import { useCountedSearch } from "@/components/use-counted-search";
import { Search } from "lucide-react";
import { useEarlyInput } from "@/components/use-early-input";
import { libraryIndexPath, picturePage, pictureUrl, type LibraryPicture, type PictureLibrary } from "@/lib/libraries";

export interface PictureTile extends LibraryPicture { library: string }

const PAGE = 120;
const GRAY_TILE = "bg-slate-400";
/** The filters that stand in the page's address, so that Back returns to the same pictures. */
const FILTERS = { q: "", library: "", kind: "", shape: "", colors: "", new: "" };
type Filters = typeof FILTERS;
const shapeOf = ({ width, height }: LibraryPicture) => (width > height * 1.15 ? "wide" : height > width * 1.15 ? "tall" : "square");

/** "continents" also finds "continent", and "territories" finds "territory". */
const singular = (term: string) => (term.length > 4 && /[^su]s$/.test(term) ? term.replace(/(ie)?s$/, "") : term);
const LINKING = new Set(["a", "and", "in", "map", "maps", "of", "the", "with"]);
/** Every word of the query must start a word of the picture's name or tags. */
function matches(query: string[], { id, name, tags = [] }: LibraryPicture) {
  const words = [name, id, ...tags].flatMap((text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  return query.every((term) => words.some((word) => word.startsWith(term)));
}

/** Search the pictures of one or more libraries. `initial` is the server-rendered first page, so the page reads without script. */
export function LibraryBrowser({ gallery, noun, libraries, initial }: { gallery: string; noun: string; libraries: PictureLibrary[]; initial: PictureTile[] }) {
  const [filters, setFilters] = useState<Filters>(FILTERS);
  const { q: query, library: only, kind: group, shape, colors, new: fresh } = filters;
  const [limit, setLimit] = useState(PAGE);
  const [pictures, setPictures] = useState<PictureTile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const search = useRef<HTMLInputElement>(null);

  const change = (next: Partial<Filters>) => {
    setLimit(PAGE);
    setFilters((known) => {
      const all = { ...known, ...next };
      const kept = new URLSearchParams(Object.entries(all).filter(([, value]) => value));
      window.history.replaceState(null, "", window.location.pathname + (kept.size ? `?${kept}` : ""));
      return all;
    });
  };
  useEffect(() => {
    // A picture had its address in the fragment before it had a page: /flags#circle-flags/ca.
    const [library, id] = window.location.hash.slice(1).split("/");
    if (id && libraries.some((item) => item.id === library)) { window.location.replace(picturePage(gallery, library!, id)); return; }
    const asked = new URLSearchParams(window.location.search);
    const known = Object.fromEntries(Object.keys(FILTERS).flatMap((name) => (asked.get(name) ? [[name, asked.get(name)!]] : [])));
    if (Object.keys(known).length) setFilters((filters) => ({ ...filters, ...known }));
  }, [gallery, libraries]);
  useEffect(() => {
    let current = true;
    Promise.all(libraries.map(async ({ id }) => {
      const response = await fetch(libraryIndexPath(id));
      if (!response.ok) throw new Error(`${id}: ${response.status}`);
      return ((await response.json()) as { items: LibraryPicture[] }).items.map((item) => ({ ...item, library: id }));
    })).then((lists) => { if (current) setPictures(lists.flat()); }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [libraries]);
  useEarlyInput(search, query, (value) => change({ q: String(value) }));

  const all = pictures ?? initial;
  const onGray = useMemo(() => new Set(libraries.filter((library) => library.grayTile).map(({ id }) => id)), [libraries]);
  const terms = useMemo(() => query.toLowerCase().trim().split(/\s+/).filter(Boolean), [query]);
  const shapes = useMemo(() => [...new Set(all.filter(({ of }) => !of).map(shapeOf))], [all]);
  const mixed = useMemo(() => new Set(all.map((picture) => picture.colors)).size > 1, [all]);
  const newest = useMemo(() => all.reduce((day, { added = "" }) => (added > day ? added : day), ""), [all]);
  const groups = useMemo(() => [...new Set(all.flatMap((picture) => picture.group ?? []))], [all]);
  const results = useMemo(() => {
    const shown = all.filter((picture) => !picture.of && (!only || picture.library === only) && (!group || picture.group === group) && (!shape || shapeOf(picture) === shape) && (!colors || picture.colors === colors) && (!fresh || (newest && picture.added === newest)));
    const words = terms.join(" ");
    // "india" lists India before Indiana.
    const rank = ({ name }: LibraryPicture) => (name.toLowerCase() === words ? 0 : `${name.toLowerCase()} `.replace(/[:,]/g, " ").startsWith(`${words} `) ? 1 : 2);
    const found = shown.filter((picture) => matches(terms, picture)).sort((a, b) => rank(a) - rank(b));
    return found.length || terms.every((term) => LINKING.has(term)) ? found : shown.filter((picture) => matches(terms.filter((term) => !LINKING.has(term)).map(singular), picture));
  }, [all, only, group, shape, colors, fresh, newest, terms]);
  useCountedSearch(query, pictures ? results.length : undefined);
  const plural = results.length === 1 ? noun : `${noun}s`;
  const field = "h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  return (
    <div data-library-ready={pictures ? "true" : undefined}>
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <label className="relative min-w-0 grow basis-64">
          <span className="sr-only">Search {noun}s by name</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" ref={search} value={query} placeholder={`Search ${noun}s`} data-library-search
            onChange={(event) => change({ q: event.target.value })} className={`${field} w-full pl-9 placeholder:text-muted-foreground`} />
        </label>
        {libraries.length > 1 ? (
          <label className="flex items-center gap-3 text-sm text-foreground">Library
            <select value={only} onChange={(event) => change({ library: event.target.value })} className={field} data-library-filter>
              <option value="">All</option>
              {libraries.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        ) : null}
        {groups.length > 1 ? (
          <label className="flex items-center gap-3 text-sm text-foreground">Kind
            <select value={group} onChange={(event) => change({ kind: event.target.value })} className={field} data-library-group>
              <option value="">All</option>
              {groups.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        ) : null}
        {shapes.length > 1 ? (
          <label className="flex items-center gap-3 text-sm text-foreground">Shape
            <select value={shape} onChange={(event) => change({ shape: event.target.value })} className={field} data-library-shape>
              <option value="">Any</option>
              {[["wide", "Wide"], ["tall", "Tall"], ["square", "Square"]].filter(([value]) => shapes.includes(value as "wide")).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        ) : null}
        {mixed ? (
          <label className="flex items-center gap-3 text-sm text-foreground">Colors
            <select value={colors} onChange={(event) => change({ colors: event.target.value })} className={field} data-library-colors>
              <option value="">Any</option><option value="one">One color</option><option value="many">Many colors</option>
            </select>
          </label>
        ) : null}
        {newest ? (
          <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={Boolean(fresh)} onChange={(event) => change({ new: event.target.checked ? "1" : "" })} data-library-new className="h-5 w-5 accent-accent" /> New
          </label>
        ) : null}
      </div>
      <p className="mb-6 text-sm text-muted-foreground" aria-live="polite" data-library-count>
        {failed ? "The list could not be loaded. Reload the page to try again." : pictures ? `${results.length.toLocaleString("en-US")} ${plural}. Pick one to color, download or put on a slide.` : "Loading the list…"}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {results.slice(0, limit).map((picture) => (
          <li key={`${picture.library}/${picture.id}`}>
            <a href={picturePage(gallery, picture.library, picture.id)} data-picture={`${picture.library}/${picture.id}`}
              className="flex h-full w-full flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <span className={`relative block aspect-[4/3] w-full ${onGray.has(picture.library) ? GRAY_TILE : "bg-white"}`}>
                <img src={pictureUrl(picture.library, picture)} alt="" loading="lazy" decoding="async" width={picture.width} height={picture.height} className={`absolute inset-0 h-full w-full object-contain ${onGray.has(picture.library) ? "" : "p-4"}`} />
              </span>
              <span className="block w-full border-t border-border px-3 py-2 text-sm text-foreground"><span className="line-clamp-2">{picture.name}</span></span>
            </a>
          </li>
        ))}
      </ul>
      {results.length > limit ? (
        <button type="button" onClick={() => setLimit((value) => value + PAGE * 2)} className="tap mt-6 min-h-11 rounded-md border border-border bg-background px-4 py-2 text-sm text-foreground hover:border-foreground/40">
          Show more ({(results.length - limit).toLocaleString("en-US")} more)
        </button>
      ) : null}
    </div>
  );
}
