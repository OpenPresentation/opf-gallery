import { ChevronDown } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { narrativeItems } from "@/lib/reference-data";

// Grouped details keep the outline and its actions together, even without JavaScript.
export function NarrativesBrowser() {
  return (
    <main className="py-8">
      <div className="wrap">
        <h1 className="catalog-title">Narratives</h1>
        <p className="max-w-2xl text-lg text-muted-foreground leading-relaxed">
          Compare {narrativeItems.length} ways to structure a presentation. Open a story to see its steps and suggested slide layouts.
        </p>
        <div className="mt-10 border-t border-border">
          {narrativeItems.map((story, index) => (
            <details key={story.id} name="narrative" open={index === 0}
              className="group border-b border-border">
              <summary className="flex cursor-pointer list-none items-center gap-4 py-5 text-left focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block font-display text-xl font-semibold tracking-tight group-hover:text-accent md:text-2xl">
                    {story.name}
                  </span>
                  <span className="mt-1 block max-w-3xl text-sm leading-relaxed text-muted-foreground">
                    {story.bestFor ?? story.summary}
                  </span>
                </span>
                <span className="hidden text-sm text-muted-foreground sm:block">
                  {story.duration.min}–{story.duration.max} min
                </span>
                <ChevronDown aria-hidden="true" className="size-5 shrink-0 group-open:rotate-180" />
              </summary>
              <div className="grid gap-8 pb-10 lg:grid-cols-[2fr_3fr] lg:gap-14">
                <div className="space-y-4">
                  <p>{story.description}</p>
                  <p className="sm:hidden">{story.duration.min}–{story.duration.max} min</p>
                  <p className="text-sm text-muted-foreground">
                    <strong className="font-medium text-foreground">Audience </strong>
                    {story.audienceFit.join(", ")}
                  </p>
                  {story.rhetoricalTone && <p className="text-sm">{story.rhetoricalTone}</p>}
                  {story.example && <p className="text-sm">{story.example}</p>}
                  <div className="flex flex-wrap items-center gap-x-6">
                    <a href={`/narratives/${story.id}`} className="inline-flex min-h-11 items-center font-medium text-accent hover:underline">
                      View full detail page
                    </a>
                    <CatalogItemActions dimension="narratives" slug={story.id} />
                  </div>
                </div>
                <ol className="space-y-4" aria-label={`${story.name} steps`}>
                  {story.beats.map((beat, i) => (
                    <li key={beat.id} className="grid grid-cols-[2ch_1fr] gap-x-3 gap-y-1 text-sm sm:grid-cols-[2ch_9rem_1fr]">
                      <span aria-hidden="true" className="text-accent tabular-nums">{i + 1}</span>
                      <strong className="font-semibold">{beat.name}</strong>
                      <div className="col-start-2 sm:col-start-3">
                        <p className="leading-relaxed text-muted-foreground">{beat.description}</p>
                        {(beat.layout || beat.type) && (
                          <p className="mt-1 font-mono text-xs">{[beat.layout, beat.type].filter(Boolean).join(" · ")}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </details>
          ))}
        </div>
      </div>
    </main>
  );
}
