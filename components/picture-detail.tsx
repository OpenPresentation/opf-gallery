// One picture on a page of its own: /maps/opf-maps/us-states, /icons/lucide/rocket.
import { useEffect, useMemo, useState } from "react";
import { Download, X } from "lucide-react";
import type { ArtworkScheme } from "@/components/graphics-browser";
import { DeckColorPicker } from "@/components/deck-color-picker";
import { CopyRow, OpenInEditor, OpensIn, PictureName, PRIMARY, RightsBadge, SECONDARY } from "@/components/picture-actions";
import { fileSize } from "@/lib/file-size";
import type { LibraryPicture, PictureLibrary } from "@/lib/libraries";
import { areaAt, mapAreas, mapSize, styleMap } from "@/lib/map-areas";

const HIGHLIGHT = "#d9692b";
const PNG_WIDTH = 2000;

function svgSource(svg: string) {
  // Byte by byte: a map is longer than the number of arguments one call can take.
  let binary = "";
  for (const byte of new TextEncoder().encode(svg)) binary += String.fromCharCode(byte);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

/** The picture as a PNG, which every version of PowerPoint, Keynote and Google Slides can place. A drawing is written large enough for a full slide. */
async function downloadPng(source: string, name: string, drawing: boolean) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const scale = drawing ? PNG_WIDTH / Math.max(image.naturalWidth, image.naturalHeight) : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = name;
  link.click();
}

const long = (color: string) => (/^#[0-9a-f]{3}$/i.test(color) ? `#${[...color.slice(1)].map((digit) => digit + digit).join("")}` : color);
/** The width and height a drawing needs so that a browser can write it as a PNG: some of the libraries give only a viewBox. */
const sized = (svg: string, { width, height }: LibraryPicture) => (/^<svg[^>]*\swidth="[\d.]+"/.test(svg) ? svg : svg.replace("<svg", `<svg width="${width}" height="${height}"`));

export interface PictureDetailProps {
  picture: LibraryPicture; library: PictureLibrary; gallery: string;
  /** Where the page loads the file from, and the address a deck names. */
  file: string; address: string;
  snippet: string; source: string; schemes: ArtworkScheme[];
  versions: { id: string; view?: string }[];
}

export function PictureDetail({ picture, library, gallery, file, address, snippet, source, schemes, versions }: PictureDetailProps) {
  const original = library.recolor ? long(library.recolor) : "";
  const [color, setColor] = useState(original);
  const [scheme, setScheme] = useState("");
  const [highlight, setHighlight] = useState(HIGHLIGHT);
  const [picks, setPicks] = useState<ReadonlyMap<string, string>>(new Map());
  const [names, setNames] = useState(false);
  const [wanted, setWanted] = useState("");
  const [svg, setSvg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const drawing = !library.format;
  useEffect(() => {
    setReady(true);
    if (!drawing) return;
    let current = true;
    fetch(file).then((response) => (response.ok ? response.text() : null)).then((text) => { if (current && text) setSvg(text); }).catch(() => {});
    return () => { current = false; };
  }, [drawing, file]);
  const areas = useMemo(() => { const found = svg && gallery === "maps" ? mapAreas(svg) : []; return found.length > 1 ? found : []; }, [svg, gallery]);
  const styled = useMemo(() => {
    const { recolor } = library;
    if (!recolor || !svg || (color === original && !names && !areas.some(({ id }) => picks.has(id)))) return null;
    const result = areas.length ? styleMap(svg, areas, { recolor, color, picks, names }) : { svg: svg.replace(new RegExp(`${recolor}(?![0-9a-f])`, "gi"), color), unnamed: 0 };
    return { ...result, source: svgSource(result.svg) };
  }, [library, svg, areas, color, original, picks, names]);
  const shown = styled?.source ?? file;
  // A file of another host would open instead of download, so the page hands over its own copy.
  const saved = useMemo(() => styled?.source ?? (library.store && svg ? svgSource(svg) : file), [styled, library.store, svg, file]);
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
  const deck = () => snippet.replaceAll(source, () => styled?.source ?? address);
  const png = () => void downloadPng(drawing && svg ? svgSource(sized(styled?.svg ?? svg, picture)) : file, `${picture.id}.png`, drawing);
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]" data-picture-page={ready ? "ready" : undefined}>
      <div className="min-w-0">
        <div className={`flex items-center justify-center rounded-lg border border-border ${areas.length ? "h-80 sm:h-[34rem]" : "h-80 sm:h-[28rem]"} ${library.grayTile ? "bg-slate-400 p-8" : areas.length ? "bg-white p-2" : "bg-white p-10"}`}>
          <img src={shown} alt={picked.length ? `${picture.name}, with ${picked.map(({ name }) => name).join(", ")} highlighted` : picture.name} width={picture.width} height={picture.height} onClick={pickAt} data-picture-image
            className={`h-full w-full object-contain ${areas.length ? "cursor-pointer" : ""}`} />
        </div>
        {areas.length ? (
          <div className="mt-4 space-y-3 text-sm" data-map-areas>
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
      </div>
      <div className="space-y-6">
        {library.recolor ? <DeckColorPicker schemes={schemes} scheme={scheme} onScheme={setScheme} color={color} onColor={setColor} label={areas.length ? "Map color" : "Color"} /> : null}
        {versions.length > 1 ? (
          <label className="block text-sm text-foreground"><span className="mb-2 block font-medium">Borders as seen by</span>
            <select value={picture.id} data-picture-view onChange={(event) => window.location.assign(`/${gallery}/${library.id}/${event.target.value}`)}
              className="h-11 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              {versions.map(({ id, view }) => <option key={id} value={id}>{view ?? "Who controls each area (default)"}</option>)}
            </select>
            <span className="mt-2 block text-muted-foreground">Countries not listed see it the same way or have no such map.</span>
          </label>
        ) : null}
        <div className="flex flex-wrap gap-3">
          {drawing ? <a href={saved} download={`${picture.id}.svg`} data-picture-download className={PRIMARY}><Download className="h-4 w-4" aria-hidden="true" /> SVG{picture.bytes ? ` (${fileSize(picture.bytes)})` : ""}</a> : null}
          <button type="button" onClick={png} data-picture-png className={drawing ? SECONDARY : PRIMARY}><Download className="h-4 w-4" aria-hidden="true" /> PNG{drawing ? "" : ` (${picture.width} × ${picture.height})`}</button>
          <OpenInEditor deck={deck} />
        </div>
        <PictureName name={`${library.id}:${picture.id}`} gallery={gallery} />
        <div className="divide-y divide-border border-y border-border">
          <CopyRow label="OPF slide with this picture" name="Copy OPF config snippet to clipboard" snippet={deck()} gallery={gallery} slug={`${library.id}:${picture.id}`} />
          {library.credit ? <CopyRow label="Credit line" name="Copy the credit line" snippet={library.credit} gallery={gallery} slug={library.id} /> : null}
        </div>
        <RightsBadge license={library.license} licenseUrl={library.licenseUrl} trademarks={library.trademarks} />
        <OpensIn format={drawing ? "svg" : "png"} />
        <p className="text-sm text-muted-foreground">From <a href={`/${gallery}/${library.id}`} className="text-accent underline-offset-4 hover:underline">{library.name}</a> by {library.author}.</p>
      </div>
    </div>
  );
}
