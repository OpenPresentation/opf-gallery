import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Search, X } from "lucide-react";
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { useEarlyInput } from "@/components/use-early-input";
import { libraryIndexPath, libraryLicenseLabel, picturePath, type LibraryPicture, type PictureLibrary } from "@/lib/libraries";
import { fileSize } from "@/lib/file-size";

export interface PictureTile extends LibraryPicture { library: string }

const PAGE = 120;
const GRAY_TILE = "bg-slate-400";
const DOWNLOAD = "inline-flex min-h-11 items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:bg-foreground/90";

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
  const [drawing, setDrawing] = useState<{ path: string; svg: string } | null>(null);
  const path = picturePath(library.id, picture.id);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (!library.recolor) return;
    let current = true;
    fetch(path).then((response) => (response.ok ? response.text() : null)).then((svg) => { if (current && svg) setDrawing({ path, svg }); }).catch(() => {});
    return () => { current = false; };
  }, [library.recolor, path]);
  const svg = drawing?.path === path ? drawing.svg : null;
  const recolored = library.recolor && svg && color !== library.recolor ? svgSource(svg.replaceAll(library.recolor, color)) : null;
  const shown = recolored ?? path;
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
        <div className={`flex h-72 items-center justify-center rounded-lg border border-border ${library.grayTile ? GRAY_TILE : "bg-white p-6"}`}>
          <img src={shown} alt={picture.name} className="h-full w-full object-contain" />
        </div>
        <div className="my-5 flex flex-wrap items-center gap-4">
          {library.recolor ? (
            <label className="flex items-center gap-3 text-sm">
              Color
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
            <button type="button" onClick={() => downloadPng(path, `${picture.id}.png`)} data-picture-download className={DOWNLOAD}>
              <Download className="h-4 w-4" aria-hidden="true" /> Download PNG ({picture.width} × {picture.height})
            </button>
          ) : (
            <a href={shown} download={`${picture.id}.svg`} data-picture-download className={DOWNLOAD}>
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
  const results = useMemo(() => all.filter((picture) => !picture.of && (!only || picture.library === only) && (!group || picture.group === group) && matches(terms, picture)), [all, only, group, terms]);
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
                <img src={picturePath(picture.library, picture.id)} alt="" loading="lazy" decoding="async" width={picture.width} height={picture.height} className={`absolute inset-0 h-full w-full object-contain ${onGray.has(picture.library) ? "" : "p-4"}`} />
              </span>
              <span className="line-clamp-2 w-full border-t border-border px-3 py-2 text-sm text-foreground">{picture.name}</span>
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
