import { useEffect, useMemo, useRef, useState } from "react";
import { useCountedSearch } from "@/components/use-counted-search";
import { Download, Search } from "lucide-react";
import { useEarlyInput } from "@/components/use-early-input";
import { fileSize, focalPosition, mediaPath, photoLibraries, photoUseLabels, type PhotoLibrary, type StockPhoto } from "@/lib/stock-items";

export type PhotoTile = Pick<StockPhoto, "id" | "name" | "description" | "tags" | "group" | "mood" | "uses" | "titleSpace" | "focal" | "files"> & { library: PhotoLibrary };

const title = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const selectClass = "h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function PhotoBrowser({ photos }: { photos: PhotoTile[] }) {
  const [query, setQuery] = useState("");
  const [library, setLibrary] = useState("");
  const [group, setGroup] = useState("");
  const [mood, setMood] = useState("");
  const [use, setUse] = useState("");
  const [titleSpace, setTitleSpace] = useState(false);
  const [ready, setReady] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => setReady(true), []);
  useEarlyInput(search, query, (value) => setQuery(String(value)));

  const shown = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return photos.filter((photo) => {
      const text = `${photo.name} ${photo.description} ${photo.tags.join(" ")}`.toLowerCase();
      return (!library || photo.library === library) && (!group || photo.group === group) && (!mood || photo.mood === mood) && (!use || photo.uses.includes(use)) &&
        (!titleSpace || photo.titleSpace) && terms.every((term) => text.includes(term));
    });
  }, [photos, query, library, group, mood, use, titleSpace]);
  useCountedSearch(query, shown.length);

  const choices = (values: string[]) => [...new Set(values)].sort();
  const filters: [string, string, (value: string) => void, string[], (value: string) => string][] = [
    ["Library", library, setLibrary, Object.keys(photoLibraries), (value) => photoLibraries[value as PhotoLibrary]],
    ["Subject", group, setGroup, choices(photos.map((photo) => photo.group)), title],
    ["Mood", mood, setMood, choices(photos.map((photo) => photo.mood)), title],
    ["Size on the slide", use, setUse, choices(photos.flatMap((photo) => photo.uses)), (value) => photoUseLabels[value] ?? value],
  ];

  return (
    <div data-photos-ready={ready ? "true" : undefined}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="relative block w-full sm:w-auto sm:min-w-64 sm:flex-1">
          <span className="sr-only">Search photos</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" ref={search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search: sea, desk, forest"
            data-photo-search className={`${selectClass} w-full pl-9 placeholder:text-muted-foreground`} />
        </label>
        {filters.map(([label, value, set, options, name]) => (
          <label key={label} className="flex flex-col gap-1 text-xs text-muted-foreground">
            {label}
            <select value={value} onChange={(event) => set(event.target.value)} className={selectClass}>
              <option value="">Any</option>
              {options.map((option) => <option key={option} value={option}>{name(option)}</option>)}
            </select>
          </label>
        ))}
        <label className="flex h-11 items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={titleSpace} onChange={(event) => setTitleSpace(event.target.checked)} className="h-4 w-4 accent-accent" />
          Room for a title
        </label>
      </div>
      <p className="mb-6 text-sm text-muted-foreground" aria-live="polite" data-photo-count>
        {shown.length} {shown.length === 1 ? "photo" : "photos"}
      </p>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-photo-grid>
        {shown.map((photo) => (
          <li key={photo.id} data-photo={photo.id}>
            <a href={`/photos/${photo.id}`} className="group block overflow-hidden rounded-lg border border-border bg-muted">
              <img src={mediaPath(photo.files.thumbnail)} alt={photo.description} width={640} height={427} loading="lazy" decoding="async"
                className="aspect-[3/2] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" style={{ objectPosition: focalPosition(photo.focal.landscape) }} />
            </a>
            <div className="mt-1 flex items-center justify-between gap-3">
              <a href={`/photos/${photo.id}`} className="tap inline-flex min-h-11 items-center text-sm font-medium text-foreground hover:text-accent">{photo.name}</a>
              <a href={mediaPath(photo.files.jpeg)} download={`${photo.id}.jpg`} aria-label={`Download ${photo.name} as JPEG`}
                className="tap inline-flex min-h-11 shrink-0 items-center gap-1.5 text-xs text-muted-foreground hover:text-accent">
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> {fileSize(photo.files.jpeg.bytes)}
              </a>
            </div>
          </li>
        ))}
      </ul>
      {shown.length === 0 ? <p className="text-sm text-muted-foreground">No photo matches. Clear a filter or try another word.</p> : null}
    </div>
  );
}
