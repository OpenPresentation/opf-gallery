import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCountedSearch } from "@/components/use-counted-search";
import { countDownload } from "@/lib/analytics";
import { Download, Pause, Play, RotateCcw, Search } from "lucide-react";
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { OpenInEditor, PictureFacts } from "@/components/picture-actions";
import { useEarlyInput } from "@/components/use-early-input";
import { fileSize } from "@/lib/file-size";
import { CREDIT_ASK } from "@/lib/stock-credit.mjs";
import { motionCategories, motionCredit, motionPath, motionUrl, type MotionClip, type MotionGround } from "@/lib/motion";

function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? "true" : undefined;
}

function GroundPicker({ value, onChange }: { value: MotionGround; onChange: (ground: MotionGround) => void }) {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-2 text-sm text-foreground" data-motion-ground={value}>
      <legend className="sr-only">Background color</legend>
      <span aria-hidden="true" className="mr-1">Background color</span>
      {(["light", "dark"] as const).map((ground) => (
        <label key={ground} className="inline-flex h-11 cursor-pointer items-center rounded-md border border-border bg-background px-4 has-[:checked]:border-accent has-[:checked]:ring-1 has-[:checked]:ring-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent">
          <input type="radio" name={name} value={ground} checked={value === ground} onChange={() => onChange(ground)} className="sr-only" />
          {ground === "light" ? "Light" : "Dark"}
        </label>
      ))}
    </fieldset>
  );
}

const FRAME = "block aspect-video w-full rounded-lg border border-border bg-card object-cover";

/** A still that plays while the pointer or the keyboard is on it. */
function Tile({ clip, ground }: { clip: MotionClip; ground: MotionGround }) {
  const { video, still } = clip.files[ground];
  const [playing, setPlaying] = useState(false);
  return (
    <a href={motionPath(clip)} className="relative block" onPointerEnter={(event) => event.pointerType === "mouse" && setPlaying(true)} onPointerLeave={() => setPlaying(false)} onFocus={() => setPlaying(true)} onBlur={() => setPlaying(false)}>
      <img src={motionUrl(still)} alt={clip.description} width={clip.width} height={clip.height} loading="lazy" className={FRAME} />
      {playing ? <video src={motionUrl(video)} muted playsInline autoPlay loop={clip.loop} aria-hidden="true" className={`${FRAME} absolute inset-0 h-full`} /> : null}
    </a>
  );
}

export function MotionBrowser({ clips }: { clips: MotionClip[] }) {
  const ready = useReady();
  const [ground, setGround] = useState<MotionGround>("light");
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  useEarlyInput(search, query, (value) => setQuery(String(value)));
  const shown = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return clips.filter((clip) => {
      const text = `${clip.name} ${clip.category} ${clip.description} ${clip.tags.join(" ")}`.toLowerCase();
      return terms.every((term) => text.includes(term));
    });
  }, [clips, query]);
  useCountedSearch(query, shown.length);
  return (
    <div data-motion-ready={ready}>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-border bg-card p-4">
        <GroundPicker value={ground} onChange={setGround} />
        <label className="relative block w-full sm:w-auto sm:min-w-64 sm:flex-1">
          <span className="sr-only">Search motion graphics</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" ref={search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search: growth, energy, opener" data-motion-search
            className="h-11 w-full rounded-md border border-border bg-background px-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
        </label>
      </div>
      <p className="mb-6 text-sm text-muted-foreground" aria-live="polite" data-motion-count>{shown.length} clip{shown.length === 1 ? "" : "s"}</p>
      {Object.entries(motionCategories).map(([category, label]) => {
        const group = shown.filter((clip) => clip.category === category);
        return group.length ? (
          <section key={category} className="mb-12" aria-label={label}>
            <h2 className="mb-4 font-display text-2xl text-foreground">{label}</h2>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {group.map((clip) => (
                <li key={clip.id} data-motion={clip.id}>
                  <Tile clip={clip} ground={ground} />
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <a href={motionPath(clip)} className="tap inline-flex min-h-11 items-center text-sm font-medium text-foreground hover:text-accent">{clip.name}</a>
                    <span className="text-xs text-muted-foreground">{clip.seconds} s, {clip.loop ? "repeats" : "plays once"}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      })}
      {shown.length === 0 ? <p className="mb-12 text-sm text-muted-foreground">Nothing matches. Try another word.</p> : null}
    </div>
  );
}

/** The store is another site, where a browser ignores `download`. So the page fetches the file and saves it. */
async function save(event: React.MouseEvent<HTMLAnchorElement>, name: string) {
  const { href } = event.currentTarget;
  event.preventDefault();
  countDownload(name);
  try {
    const url = URL.createObjectURL(await (await fetch(href)).blob());
    Object.assign(document.createElement("a"), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    window.location.assign(href);
  }
}

/** One clip with its player, downloads and OPF. `snippets` are the decks for a light and a dark slide. */
export function MotionDetail({ clip, snippets }: { clip: MotionClip; snippets: Record<MotionGround, string> }) {
  const ready = useReady();
  const [ground, setGround] = useState<MotionGround>("light");
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const { video, still } = clip.files[ground];
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) player.current?.play().catch(() => {});
  }, [ground]);
  const toggle = () => { const node = player.current; if (node) { if (node.paused) node.play().catch(() => {}); else node.pause(); } };
  const PlayIcon = playing ? Pause : clip.loop ? Play : RotateCcw;
  const button = "inline-flex min-h-11 items-center gap-2 rounded-md px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  return (
    <div data-motion-ready={ready}>
      <video key={ground} ref={player} src={motionUrl(video)} poster={clip.loop ? motionUrl(still) : undefined} width={clip.width} height={clip.height} muted playsInline loop={clip.loop} aria-label={clip.description} className={FRAME}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <div className="my-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <GroundPicker value={ground} onChange={setGround} />
          <button type="button" onClick={toggle} data-motion-play className={`${button} border border-border bg-background text-foreground hover:border-foreground/40`}>
            <PlayIcon className="h-4 w-4" aria-hidden="true" /> {playing ? "Pause" : clip.loop ? "Play" : "Play again"}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <OpenInEditor deck={() => snippets[ground]} />
          <a href={motionUrl(still)} onClick={(event) => save(event, `${clip.id}-${ground}.png`)} className={`${button} border border-border bg-background text-foreground hover:border-foreground/40`}>
            Still picture ({fileSize(still.bytes)})
          </a>
          <a href={motionUrl(video)} onClick={(event) => save(event, `${clip.id}-${ground}.mp4`)} data-motion-download className={`${button} bg-foreground text-background hover:bg-foreground/90`}>
            <Download className="h-4 w-4" aria-hidden="true" /> Download MP4 ({fileSize(video.bytes)})
          </a>
        </div>
      </div>
      <PictureFacts gallery="motion" license="CC0-1.0" licenseUrl="https://creativecommons.org/publicdomain/zero/1.0/" format="mp4" />
      <div className="mb-8 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span>{CREDIT_ASK}</span>
        <CopySnippetButton snippet={motionCredit(clip)} dimension="credit" slug={clip.id} label="Copy credit" text="Copy credit" />
      </div>
      <section className="border-t border-border pt-8" aria-labelledby="motion-opf-heading">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="motion-opf-heading" className="font-display text-2xl text-foreground">OPF Config</h2>
          <CopySnippetButton snippet={snippets[ground]} dimension="motion" slug={clip.id} />
        </div>
        <pre className="max-h-[28rem] overflow-auto rounded-lg border border-border bg-card p-4 font-mono text-xs text-foreground"><code>{snippets[ground]}</code></pre>
        <p className="mt-3 text-sm text-muted-foreground">
          A video cannot take over the colors of a deck, so the copied deck uses the color scheme the clip was filmed in, Studio.
          {clip.endsOn ? " The clip stops on the picture behind the next slide, so your title appears without a cut." : ""}
        </p>
      </section>
    </div>
  );
}
