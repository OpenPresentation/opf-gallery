import { useEffect, useMemo, useRef, useState } from "react";
import { useCountedSearch } from "@/components/use-counted-search";
import { useEarlyInput } from "@/components/use-early-input";
import { Search } from "lucide-react";
import { searchShapeCatalog } from "@openpresentation/opf/shape-catalog";

export interface ShapeTile {
  name: string;
  label: string;
  category: string;
  svg: string;
}

/** PowerPoint's Insert > Shapes groups with a search over core's shape catalog (DrawingML names and common words). */
export function ShapeBrowser({ categories }: { categories: { id: string; title: string; shapes: ShapeTile[] }[] }) {
  const [query, setQuery] = useState("");
  // True once the island has hydrated and the search field has its handler; exposed as data-shapes-ready.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const search = useRef<HTMLInputElement>(null);
  useEarlyInput(search, query, (value) => setQuery(String(value)));
  const all = useMemo(() => new Map(categories.flatMap((category) => category.shapes.map((shape) => [shape.name, shape] as const))), [categories]);
  const found = useMemo(() => {
    const text = query.trim();
    if (!text) return null;
    return searchShapeCatalog(text).map((result) => all.get(result.entry.name)).filter((shape): shape is ShapeTile => Boolean(shape));
  }, [query, all]);
  useCountedSearch(query, found?.length);

  const grid = (shapes: ShapeTile[]) => (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
      {shapes.map((shape) => (
        <li key={shape.name}>
          <a
            href={`/shapes/${shape.name}`}
            data-shape={shape.name}
            className="tap flex h-full flex-col items-center gap-2 rounded-md border border-border bg-card px-2 py-3 text-foreground transition-colors hover:border-accent/50"
          >
            <span className="flex h-14 w-full items-center justify-center text-accent [&>svg]:max-h-14 [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: shape.svg }} />
            <span className="w-full truncate text-center font-mono text-[11px] leading-tight text-muted-foreground" title={shape.name}>
              {shape.name}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <div>
      <label className="relative mb-4 block">
        <span className="sr-only">Search shapes by name or word</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          ref={search}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search shapes: arrow, callout, star, cylinder"
          className="h-11 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          data-shape-search
          data-shapes-ready={hydrated ? "true" : undefined}
        />
      </label>
      {found ? (
        <section aria-live="polite">
          <p className="mb-4 text-sm text-muted-foreground" data-shape-count>
            {found.length} {found.length === 1 ? "shape" : "shapes"} for &ldquo;{query.trim()}&rdquo;
          </p>
          {grid(found)}
        </section>
      ) : (
        categories.map((category) => (
          <section key={category.id} className="mb-10" aria-labelledby={`shapes-${category.id}`}>
            <h2 id={`shapes-${category.id}`} className="mb-4 font-display text-xl text-foreground">
              {category.title} <span className="text-sm text-muted-foreground">({category.shapes.length})</span>
            </h2>
            {grid(category.shapes)}
          </section>
        ))
      )}
    </div>
  );
}
