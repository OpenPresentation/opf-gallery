import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Search } from "lucide-react";
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { useEarlyInput } from "@/components/use-early-input";
import { artworkCredit, CREDIT_ASK } from "@/lib/stock-credit.mjs";
import { colorArtwork } from "@/lib/artwork-colors.mjs";
import { fileSize, graphicKindLabels, graphicPath, type StockGraphic } from "@/lib/stock-items";

export interface ArtworkScheme { id: string; name: string; [slot: string]: string }
export type GraphicTile = Pick<StockGraphic, "id" | "name" | "description" | "kind" | "tags" | "width" | "height" | "appearance" | "svg">;

const svgSource = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;

/** The island has hydrated: the pickers and the download links work. */
function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? "true" : undefined;
}

function SchemePicker({ schemes, value, onChange }: { schemes: ArtworkScheme[]; value: string; onChange: (id: string) => void }) {
  const scheme = schemes.find((item) => item.id === value)!;
  return (
    <label className="flex flex-wrap items-center gap-3 text-sm text-foreground">
      Color scheme
      <select value={value} onChange={(event) => onChange(event.target.value)} data-artwork-scheme
        className="h-11 rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
        {schemes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <span className="flex gap-1" aria-hidden="true">
        {["accent1", "accent2", "accent3", "accent4", "dark2", "light2"].map((slot) => (
          <span key={slot} className="h-6 w-6 rounded-full border border-border" style={{ backgroundColor: scheme[slot] }} />
        ))}
      </span>
    </label>
  );
}

function Preview({ graphic, svg, scheme }: { graphic: GraphicTile; svg: string; scheme: ArtworkScheme }) {
  const background = graphic.kind === "background";
  return (
    <span className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-border" style={{ backgroundColor: scheme.light1 }}>
      <img src={svgSource(svg)} alt={graphic.description} width={graphic.width} height={graphic.height} className={background ? "h-full w-full object-cover" : graphic.kind === "corner" ? "absolute inset-0 h-full w-full object-contain object-right" : "max-h-full w-full object-contain p-6"} />
      {background ? (
        <span aria-hidden="true" className="absolute left-[7%] top-[12%] font-display text-xl" style={{ color: graphic.appearance === "dark" ? scheme.light1 : scheme.dark1 }}>Your title here</span>
      ) : null}
    </span>
  );
}

const byId = (schemes: ArtworkScheme[], id: string) => schemes.find((scheme) => scheme.id === id)!;

export function GraphicsBrowser({ graphics, schemes, initialScheme }: { graphics: GraphicTile[]; schemes: ArtworkScheme[]; initialScheme: string }) {
  const [schemeId, setSchemeId] = useState(initialScheme);
  const ready = useReady();
  const scheme = byId(schemes, schemeId);
  const [query, setQuery] = useState("");
  const [ground, setGround] = useState("");
  const search = useRef<HTMLInputElement>(null);
  useEarlyInput(search, query, (value) => setQuery(String(value)));
  const hasGrounds = graphics.some((graphic) => graphic.appearance);
  const shown = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return graphics.filter((graphic) => {
      const text = `${graphic.name} ${graphic.description} ${graphic.tags.join(" ")}`.toLowerCase();
      return (!ground || graphic.appearance === ground) && terms.every((term) => text.includes(term));
    });
  }, [graphics, query, ground]);
  const kinds = [...new Set(shown.map((graphic) => graphic.kind))];
  return (
    <div data-graphics-ready={ready}>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-border bg-card p-4">
        <SchemePicker schemes={schemes} value={schemeId} onChange={setSchemeId} />
        {hasGrounds ? (
          <label className="flex items-center gap-3 text-sm text-foreground">
            Light or dark
            <select value={ground} onChange={(event) => setGround(event.target.value)} data-graphic-ground
              className="h-11 rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <option value="">Both</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        ) : null}
        <label className="relative block w-full sm:w-auto sm:min-w-64 sm:flex-1">
          <span className="sr-only">Search {hasGrounds ? "backgrounds" : "graphics"}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" ref={search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={hasGrounds ? "Search: waves, city, calm" : "Search: growth, arrow, award"} data-graphic-search
            className="h-11 w-full rounded-md border border-border bg-background px-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
        </label>
      </div>
      <p className="mb-6 text-sm text-muted-foreground" aria-live="polite" data-graphic-count>
        {shown.length} {hasGrounds ? "background" : "graphic"}{shown.length === 1 ? "" : "s"}
      </p>
      {kinds.map((kind) => (
        <section key={kind} className="mb-12" aria-label={graphicKindLabels[kind]}>
          {!hasGrounds ? <h2 className="mb-4 font-display text-2xl text-foreground">{graphicKindLabels[kind]}</h2> : null}
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.filter((graphic) => graphic.kind === kind).map((graphic) => {
              const svg = colorArtwork(graphic.svg, scheme);
              return (
                <li key={graphic.id} data-graphic={graphic.id}>
                  <a href={graphicPath(graphic)} className="block"><Preview graphic={graphic} svg={svg} scheme={scheme} /></a>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <a href={graphicPath(graphic)} className="tap inline-flex min-h-11 items-center text-sm font-medium text-foreground hover:text-accent">{graphic.name}</a>
                    <a href={svgSource(svg)} download={`${graphic.id}-${schemeId}.svg`} aria-label={`Download ${graphic.name} as SVG`}
                      className="tap inline-flex min-h-11 shrink-0 items-center gap-1.5 text-xs text-muted-foreground hover:text-accent">
                      <Download className="h-3.5 w-3.5" aria-hidden="true" /> {fileSize(svg.length)}
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {shown.length === 0 ? <p className="mb-12 text-sm text-muted-foreground">Nothing matches. Try another word.</p> : null}
    </div>
  );
}

/** One graphic with its color scheme, SVG download and OPF. `snippet` holds `source` where the drawing goes. */
export function GraphicDetail({ graphic, schemes, initialScheme, snippet, source }: { graphic: GraphicTile; schemes: ArtworkScheme[]; initialScheme: string; snippet: string; source: string }) {
  const [schemeId, setSchemeId] = useState(initialScheme);
  const ready = useReady();
  const scheme = byId(schemes, schemeId);
  const svg = useMemo(() => colorArtwork(graphic.svg, scheme), [graphic, scheme]);
  return (
    <div data-graphics-ready={ready}>
      <Preview graphic={graphic} svg={svg} scheme={scheme} />
      <div className="my-6 flex flex-wrap items-center justify-between gap-4">
        <SchemePicker schemes={schemes} value={schemeId} onChange={setSchemeId} />
        <a href={svgSource(svg)} download={`${graphic.id}-${schemeId}.svg`} data-graphic-download
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:bg-foreground/90">
          <Download className="h-4 w-4" aria-hidden="true" /> Download SVG ({fileSize(svg.length)})
        </a>
      </div>
      <div className="mb-8 flex flex-wrap items-center gap-3 text-sm text-muted-foreground" data-graphic-credit>
        <span>{CREDIT_ASK}</span>
        <CopySnippetButton snippet={artworkCredit(graphic)} dimension="credit" slug={graphic.id} label="Copy credit" text="Copy credit" />
      </div>
      <section className="border-t border-border pt-8" aria-labelledby="graphic-opf-heading">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="graphic-opf-heading" className="font-display text-2xl text-foreground">OPF Config</h2>
          <CopySnippetButton snippet={snippet.replace(source, svgSource(svg))} dimension={graphic.kind === "background" ? "backgrounds" : "graphics"} slug={graphic.id} />
        </div>
        <pre className="max-h-[28rem] overflow-auto rounded-lg border border-border bg-card p-4 font-mono text-xs text-foreground"><code>{snippet.replace(source, "data:image/svg+xml;base64,…")}</code></pre>
        <p className="mt-3 text-sm text-muted-foreground">The copied deck holds the whole drawing in the colors you picked. It needs no other file. To export it to PowerPoint, the opf command asks for one more package, resvg-napi.</p>
      </section>
    </div>
  );
}
