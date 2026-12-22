import type { AudienceItem } from "@/lib/reference-data";

const densityLevels = {
  low: 1,
  medium: 2,
  high: 3,
} as const;

export function AudiencePreview({ audience }: { audience: AudienceItem }) {
  const activeBars = densityLevels[audience.recommendedChartDensity];

  return (
    <div className="flex h-full flex-col justify-between bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-[9rem] flex-1">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-widest text-accent">
            Audience
          </p>
          <h3 className="line-clamp-2 font-display text-2xl leading-tight text-foreground">
            {audience.name}
          </h3>
          <p
            className="mt-1.5 text-xs capitalize text-muted-foreground"
            title={`Attention budget: ${audience.attentionBudgetMinutes} minutes`}
          >
            {audience.decisionPower.replace("-", " ")} ·{" "}
            {audience.attentionBudgetMinutes} min
          </p>
        </div>
        <div className="flex flex-shrink-0 items-end gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((level) => (
            <span
              key={level}
              className={`block w-3 rounded-full border border-border ${
                level <= activeBars ? "bg-accent" : "bg-muted"
              }`}
              style={{ height: `${level * 14 + 8}px` }}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto] items-end gap-5">
        <div className="space-y-1.5">
          {audience.recommendedTones.slice(0, 2).map((tone) => (
            <div
              key={tone}
              className="flex items-center gap-2 text-xs capitalize text-muted-foreground"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              <span>{tone}</span>
            </div>
          ))}
        </div>
        <div className="min-w-24 border-l border-border pl-4">
          <p className="text-[0.65rem] uppercase tracking-widest text-muted-foreground">
            Density
          </p>
          <p className="mt-1 text-sm font-medium capitalize text-foreground">
            {audience.recommendedChartDensity}
          </p>
        </div>
      </div>
    </div>
  );
}
