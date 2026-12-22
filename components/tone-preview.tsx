import type { ToneItem } from "@/lib/reference-data";

export function TonePreview({ tone }: { tone: ToneItem }) {
  const cueCount = tone.voiceCues?.length ?? 0;
  const avoidCount = tone.avoid?.length ?? 0;
  const primaryCue = tone.voiceCues?.[0] ?? "Use a clear presentation voice.";
  const samplePhrase = tone.samplePhrases?.[0] ?? tone.summary ?? tone.name;

  return (
    <div className="flex h-full flex-col justify-between gap-3 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-[9rem] flex-1">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-widest text-accent">
            Tone
          </p>
          <h3 className="line-clamp-2 font-display text-2xl leading-tight text-foreground">
            {tone.name}
          </h3>
        </div>
        <div className="grid min-w-20 flex-shrink-0 grid-cols-2 overflow-hidden rounded-md border border-border text-center text-xs">
          <div className="border-r border-border p-1.5">
            <p className="font-mono tabular-nums text-foreground">{cueCount}</p>
            <p className="text-muted-foreground">cues</p>
          </div>
          <div className="p-1.5">
            <p className="font-mono tabular-nums text-foreground">{avoidCount}</p>
            <p className="text-muted-foreground">avoid</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3">
        <blockquote className="line-clamp-2 border-l-2 border-accent/50 pl-4 text-sm leading-relaxed text-foreground">
          &ldquo;{samplePhrase}&rdquo;
        </blockquote>
        <div className="rounded-md border border-border bg-background/60 p-3">
          <p className="mb-1 text-xs font-medium text-foreground">Generation cue</p>
          <p className="line-clamp-2 text-pretty text-xs leading-relaxed text-muted-foreground">
            {primaryCue}
          </p>
        </div>
      </div>
    </div>
  );
}
