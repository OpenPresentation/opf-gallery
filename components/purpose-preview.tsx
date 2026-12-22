import type { PurposeItem } from "@/lib/reference-data";

export function PurposePreview({ purpose }: { purpose: PurposeItem }) {
  const criteriaCount = purpose.successCriteria.length;
  const narrativeCount = purpose.recommendedNarratives.length;

  return (
    <div className="flex h-full flex-col justify-between gap-3 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-[9rem] flex-1">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-widest text-accent">
            Purpose
          </p>
          <h3 className="line-clamp-2 font-display text-2xl leading-tight text-foreground">
            {purpose.name}
          </h3>
        </div>
        <div className="grid min-w-20 flex-shrink-0 grid-cols-2 overflow-hidden rounded-md border border-border text-center text-xs">
          <div className="border-r border-border p-1.5">
            <p className="font-mono tabular-nums text-foreground">{criteriaCount}</p>
            <p className="text-muted-foreground">criteria</p>
          </div>
          <div className="p-1.5">
            <p className="font-mono tabular-nums text-foreground">{narrativeCount}</p>
            <p className="text-muted-foreground">arcs</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3">
        <blockquote className="line-clamp-2 border-l-2 border-accent/50 pl-4 text-sm leading-relaxed text-foreground">
          {purpose.outcome}
        </blockquote>
        <div className="rounded-md border border-border bg-background/60 p-3">
          <p className="mb-1 text-xs font-medium text-foreground">Success criterion</p>
          <p className="line-clamp-2 text-pretty text-xs leading-relaxed text-muted-foreground">
            {purpose.successCriteria[0] ?? purpose.summary}
          </p>
        </div>
      </div>
    </div>
  );
}
