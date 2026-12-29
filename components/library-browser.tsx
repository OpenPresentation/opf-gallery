import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Search, X } from "lucide-react";
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { useEarlyInput } from "@/components/use-early-input";
import { libraryIndexPath, libraryLicenseLabel, picturePath, pictureUrl, type LibraryPicture, type PictureLibrary } from "@/lib/libraries";
import { fileSize } from "@/lib/file-size";
import { areaAt, mapAreas, mapSize, styleMap } from "@/lib/map-areas";

export interface PictureTile extends LibraryPicture { library: string }

const PAGE = 120;
const GRAY_TILE = "bg-slate-400";
const DOWNLOAD = "inline-flex min-h-11 items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:bg-foreground/90";

const HIGHLIGHT = "#d9692b";

/** "continents" also finds "continent", and "territories" finds "territory". */
const singular = (term: string) => (term.length > 4 && /[^su]s$/.test(term) ? term.replace(/(ie)?s$/, "") : term);
const LINKING = new Set(["a", "and", "in", "map", "maps", "of", "the", "with"]);
/** Every word of the query must start a word of the picture's name or tags. */
function matches(query: string[], { id, name, tags = [] }: LibraryPicture) {
  const words = [name, id, ...tags].flatMap((text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  return query.every((term) => words.some((word) => word.startsWith(term)));
}

function svgSource(svg: string) {
  // Byte by byte: a map is longer than the number of arguments one call can take.
  let binary = "";
  for (const byte of new TextEncoder().encode(svg)) binary += String.fromCharCode(byte);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

/** The picture as a PNG, which every version of PowerPoint, Keynote and Google Slides can place. */
async function downloadPng(path: string, name: string) {
  const image = new Image();
  image.src = path;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d")!.drawImage(image, 0, 0);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = name;
  link.click();
}

function PictureDialog({ picture, library, origin, snippet, source, nameToken, gallery, versions, onVersion, onClose }: {
  versions: PictureTile[]; onVersion: (picture: PictureTile) => void; picture: PictureTile; library: PictureLibrary; origin: string; snippet: string; source: string; nameToken: string; gallery: string; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [color, setColor] = useState(library.recolor ?? "");
  const [highlight, setHighlight] = useState(HIGHLIGHT);
  const [picks, setPicks] = useState<ReadonlyMap<string, string>>(new Map());
  const [names, setNames] = useState(false);
  const [wanted, setWanted] = useState("");
  const [drawing, setDrawing] = useState<{ path: string; svg: string } | null>(null);
  const path = picturePath(library.id, picture.id);
  const file = pictureUrl(library.id, picture);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (!library.recolor) return;
    let current = true;
    fetch(file).then((response) => (response.ok ? response.text() : null)).then((svg) => { if (current && svg) setDrawing({ path: file, svg }); }).catch(() => {});
    return () => { current = false; };
  }, [library.recolor, file]);
  const svg = drawing?.path === file ? drawing.svg : null;
  const areas = useMemo(() => { const found = svg ? mapAreas(svg) : []; return found.length > 1 ? found : []; }, [svg]);
  const styled = useMemo(() => {
    const { recolor } = library;
    if (!recolor || !svg || (color === recolor && !names && !areas.some(({ id }) => picks.has(id)))) return null;
    const result = styleMap(svg, areas, { recolor, color, picks, names });
    return { ...result, source: svgSource(result.svg) };
  }, [library, svg, areas, color, picks, names]);
  const recolored = styled?.source ?? null;
  const shown = recolored ?? file;
  // A file of another host would open instead of download, so the page hands over its own copy.
  const saved = useMemo(() => recolored ?? (library.store && svg ? svgSource(svg) : file), [recolored, library.store, svg, file]);
  /** Colors the area, or gives it back its own color when it has this one already. */
  const pick = (id: string) => setPicks((known) => { const next = new Map(known); if (next.get(id) === highlight) next.delete(id); else next.set(id, highlight); return next; });
  const pickAt = ({ clientX, clientY, currentTarget }: React.MouseEvent<HTMLImageElement>) => {
    if (!svg || !areas.length) return;
    const box = currentTarget.getBoundingClientRect(), { width, height } = mapSize(styled?.svg ?? svg);
    const scale = Math.min(box.width / width, box.height / height);
    const area = areaAt(areas, [(clientX - box.left - (box.width - width * scale) / 2) / scale, (clientY - box.top - (box.height - height * scale) / 2) / scale], 10 / scale);
    if (area) pick(area.id);
  };
  const find = (text: string) => {
    const area = areas.find(({ name }) => name.toLowerCase() === text.trim().toLowerCase());
    if (area) { setPicks((known) => new Map(known).set(area.id, highlight)); setWanted(""); } else setWanted(text);
  };
  const picked = areas.filter(({ id }) => picks.has(id));
  const escaped = (value: string) => JSON.stringify(value).slice(1, -1);
  const deck = snippet.replaceAll(nameToken, () => escaped(picture.name)).replace(source, () => recolored ?? `${origin}${path}`);
  return (
    <dialog ref={dialog} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      aria-labelledby="picture-title" data-picture-dialog
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(44rem,calc(100vw-2rem))] overflow-auto rounded-lg border border-border bg-background p-0 text-foreground backdrop:bg-black/60">
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id="picture-title" className="font-display text-2xl">{picture.name}</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className={`flex ${areas.length ? "h-72 sm:h-[26rem] sm:max-h-[55dvh]" : "h-72"} items-center justify-center rounded-lg border border-border ${library.grayTile ? GRAY_TILE : "bg-white p-6"}`}>
          <img src={shown} alt={picked.length ? `${picture.name}, with ${picked.map(({ name }) => name).join(", ")} highlighted` : picture.name} onClick={pickAt} className={`h-full w-full object-contain ${areas.length ? "cursor-pointer" : ""}`} />
        </div>
        {areas.length ? (
          <div className="mt-3 space-y-3 text-sm" data-map-areas>
            <p className="text-muted-foreground" aria-live="polite">
              Click an area to highlight it, and again to undo.{styled?.unnamed ? ` ${styled.unnamed} ${styled.unnamed === 1 ? "area is" : "areas are"} too small for a name.` : ""}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-3">Highlight color
                <input type="color" value={highlight} onChange={(event) => setHighlight(event.target.value)} data-map-highlight className="h-11 w-14 cursor-pointer rounded-md border border-border bg-background p-1" />
              </label>
              <label className="min-w-0 grow basis-48">
                <span className="sr-only">Highlight an area by name</span>
                <input list="map-area-names" value={wanted} placeholder="Highlight by name" onChange={(event) => find(event.target.value)} data-map-find
                  className="h-11 w-full rounded-md border border-border bg-background px-3 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
                <datalist id="map-area-names">{areas.map(({ id, name }) => <option key={id} value={name} />)}</datalist>
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={names} onChange={(event) => setNames(event.target.checked)} data-map-names className="h-5 w-5 accent-accent" /> Show names
              </label>
            </div>
            {picked.length ? (
              <ul className="flex flex-wrap gap-2" data-map-picks>
                {picked.map(({ id, name }) => (
                  <li key={id}>
                    <button type="button" onClick={() => setPicks((known) => { const next = new Map(known); next.delete(id); return next; })} aria-label={`Remove ${name}`}
                      className="tap inline-flex min-h-9 items-center gap-2 rounded-md border border-border px-3 hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: picks.get(id) }} aria-hidden="true" />{name}<X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <div className="my-5 flex flex-wrap items-center gap-4">
          {library.recolor ? (
            <label className="flex items-center gap-3 text-sm">
              {areas.length ? "Map color" : "Color"}
              <input type="color" value={color} onChange={(event) => setColor(event.target.value)} data-picture-color className="h-11 w-14 cursor-pointer rounded-md border border-border bg-background p-1" />
            </label>
          ) : null}
          {versions.length > 1 ? (
            <label className="flex w-full flex-wrap items-center gap-3 text-sm">
              Borders as seen by
              <select value={picture.id} data-picture-view onChange={(event) => onVersion(versions.find(({ id }) => id === event.target.value)!)}
                className="h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                {versions.map(({ id, view }) => <option key={id} value={id}>{view ?? "Who controls each area (default)"}</option>)}
              </select>
              <span className="text-muted-foreground">Countries not listed see it the same way or have no such map.</span>
            </label>
          ) : null}
          {library.format ? (
            <button type="button" onClick={() => downloadPng(file, `${picture.id}.png`)} data-picture-download className={DOWNLOAD}>
              <Download className="h-4 w-4" aria-hidden="true" /> Download PNG ({picture.width} × {picture.height})
            </button>
          ) : (
            <a href={saved} download={`${picture.id}.svg`} data-picture-download className={DOWNLOAD}>
              <Download className="h-4 w-4" aria-hidden="true" /> Download SVG ({fileSize(picture.bytes)})
            </a>
          )}
          <span className="flex items-center gap-2 text-sm">OPF deck with this picture <CopySnippetButton snippet={deck} dimension={gallery} slug={`${library.id}:${picture.id}`} /></span>
          {library.credit ? <span className="flex items-center gap-2 text-sm">Credit line <CopySnippetButton snippet={library.credit} label="Copy the credit line" dimension={gallery} slug={library.id} /></span> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          From <a href={`/${gallery}/${library.id}`} className="text-accent underline-offset-4 hover:underline">{library.name}</a> by {library.author}.{" "}
          <a href={library.licenseUrl} className="text-accent underline-offset-4 hover:underline" rel="noopener noreferrer">{libraryLicenseLabel(library)}</a>.
          {library.trademarks ? " The logo belongs to its owner. Use it to name the company or product, not to suggest that they back you." : null}
        </p>
      </div>
    </dialog>
  );
}

/** Search the pictures of one or more libraries. `initial` is the server-rendered first page, so the page reads without script. */
export function LibraryBrowser({ gallery, noun, libraries, initial, origin, snippet, source, nameToken }: {
  gallery: string; noun: string; libraries: PictureLibrary[]; initial: PictureTile[]; origin: string; snippet: string; source: string; nameToken: string;
}) {
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState("");
  const [group, setGroup] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [pictures, setPictures] = useState<PictureTile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<PictureTile | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let current = true;
    Promise.all(libraries.map(async ({ id }) => {
      const response = await fetch(libraryIndexPath(id));
      if (!response.ok) throw new Error(`${id}: ${response.status}`);
      return ((await response.json()) as { items: LibraryPicture[] }).items.map((item) => ({ ...item, library: id }));
    })).then((lists) => { if (current) setPictures(lists.flat()); }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [libraries]);
  useEarlyInput(search, query, (value) => { setQuery(String(value)); setLimit(PAGE); });

  // A picture has an address of its own: /flags#circle-flags/ca.
  useEffect(() => {
    if (!pictures) return;
    const read = () => {
      const [library, id] = window.location.hash.slice(1).split("/");
      setOpen(pictures.find((picture) => picture.library === library && picture.id === id) ?? null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [pictures]);
  const show = useCallback((picture: PictureTile | null) => {
    window.history.replaceState(null, "", picture ? `#${picture.library}/${picture.id}` : window.location.pathname + window.location.search);
    setOpen(picture);
  }, []);

  const all = pictures ?? initial;
  const onGray = useMemo(() => new Set(libraries.filter((library) => library.grayTile).map(({ id }) => id)), [libraries]);
  const terms = useMemo(() => query.toLowerCase().trim().split(/\s+/).filter(Boolean), [query]);
  const versionsOf = useMemo(() => Map.groupBy(all, (picture) => `${picture.library}/${picture.of ?? picture.id}`), [all]);
  const groups = useMemo(() => [...new Set(all.flatMap((picture) => picture.group ?? []))], [all]);
  const results = useMemo(() => {
    const shown = all.filter((picture) => !picture.of && (!only || picture.library === only) && (!group || picture.group === group));
    const words = terms.join(" ");
    // "india" lists India before Indiana.
    const rank = ({ name }: LibraryPicture) => (name.toLowerCase() === words ? 0 : `${name.toLowerCase()} `.replace(/[:,]/g, " ").startsWith(`${words} `) ? 1 : 2);
    const found = shown.filter((picture) => matches(terms, picture)).sort((a, b) => rank(a) - rank(b));
    return found.length || terms.every((term) => LINKING.has(term)) ? found : shown.filter((picture) => matches(terms.filter((term) => !LINKING.has(term)).map(singular), picture));
  }, [all, only, group, terms]);
  const plural = results.length === 1 ? noun : `${noun}s`;
  const field = "h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  return (
    <div data-library-ready={pictures ? "true" : undefined}>
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <label className="relative min-w-0 grow basis-64">
          <span className="sr-only">Search {noun}s by name</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" ref={search} value={query} placeholder={`Search ${noun}s`} data-library-search
            onChange={(event) => { setQuery(event.target.value); setLimit(PAGE); }} className={`${field} w-full pl-9 placeholder:text-muted-foreground`} />
        </label>
        {libraries.length > 1 ? (
          <label className="flex items-center gap-3 text-sm text-foreground">Library
            <select value={only} onChange={(event) => { setOnly(event.target.value); setLimit(PAGE); }} className={field} data-library-filter>
              <option value="">All</option>
              {libraries.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        ) : null}
        {groups.length > 1 ? (
          <label className="flex items-center gap-3 text-sm text-foreground">Kind
            <select value={group} onChange={(event) => { setGroup(event.target.value); setLimit(PAGE); }} className={field} data-library-group>
              <option value="">All</option>
              {groups.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        ) : null}
      </div>
      <p className="mb-6 text-sm text-muted-foreground" aria-live="polite" data-library-count>
        {failed ? "The list could not be loaded. Reload the page to try again." : pictures ? `${results.length.toLocaleString("en-US")} ${plural}. Select one to download it or copy it into a deck.` : "Loading the list…"}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {results.slice(0, limit).map((picture) => (
          <li key={`${picture.library}/${picture.id}`}>
            <button type="button" onClick={() => show(picture)} data-picture={`${picture.library}/${picture.id}`}
              className="flex h-full w-full flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <span className={`relative block aspect-[4/3] w-full ${onGray.has(picture.library) ? GRAY_TILE : "bg-white"}`}>
                <img src={pictureUrl(picture.library, picture)} alt="" loading="lazy" decoding="async" width={picture.width} height={picture.height} className={`absolute inset-0 h-full w-full object-contain ${onGray.has(picture.library) ? "" : "p-4"}`} />
              </span>
              <span className="block w-full border-t border-border px-3 py-2 text-sm text-foreground"><span className="line-clamp-2">{picture.name}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {results.length > limit ? (
        <button type="button" onClick={() => setLimit((value) => value + PAGE * 2)} className="tap mt-6 min-h-11 rounded-md border border-border bg-background px-4 py-2 text-sm text-foreground hover:border-foreground/40">
          Show more ({(results.length - limit).toLocaleString("en-US")} more)
        </button>
      ) : null}
      {open ? (
        <PictureDialog key={`${open.library}/${open.of ?? open.id}`} picture={open} versions={versionsOf.get(`${open.library}/${open.of ?? open.id}`) ?? []} onVersion={show} library={libraries.find(({ id }) => id === open.library)!} origin={origin} snippet={snippet} source={source} nameToken={nameToken} gallery={gallery} onClose={() => show(null)} />
      ) : null}
    </div>
  );
}
