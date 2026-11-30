import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { narrativeItems } from "@/lib/reference-data";

const narratives = narrativeItems;

function formatDurationRange(narrative: (typeof narratives)[number]) {
  return `${narrative.duration.min}-${narrative.duration.max} min`;
}

export function NarrativesBrowser() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
      <main className="py-8">
        <section>
          <div className="wrap">
            <div className="mb-12 max-w-3xl">
              <p className="text-sm uppercase tracking-widest text-accent mb-2">
                Narratives
              </p>
              <h1 className="font-serif text-4xl md:text-5xl text-foreground mb-6 text-balance">
                Storytelling Frameworks That Persuade
              </h1>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Great presentations tell stories. Choose a narrative framework
                that guides your audience from beginning to end with purpose,
                clarity, and emotional resonance.
              </p>
            </div>


            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Accordion */}
              <div className="lg:col-span-1">
                <h2 className="font-serif text-xl text-foreground mb-6">
                  Choose Your Structure
                </h2>
                <div className="border-t border-border">
                  {narratives.map((narrative, index) => (
                    <div key={narrative.id} className="border-b border-border">
                      <button
                        onClick={() =>
                          setOpenIndex(openIndex === index ? null : index)
                        }
                        aria-expanded={openIndex === index}
                        aria-controls={`narrative-panel-${index}`}
                        className="group flex min-h-11 w-full items-center justify-between gap-3 py-5 text-left sm:py-6"
                      >
                        <div className="flex items-center gap-4">
                          <span className="text-sm text-accent font-medium">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <h3 className="font-medium text-foreground group-hover:text-accent transition-colors">
                            {narrative.name}
                          </h3>
                        </div>
                        <ChevronDown
                          aria-hidden="true"
                          className={cn(
                            "w-5 h-5 text-muted-foreground transition-transform duration-300",
                            openIndex === index && "rotate-180"
                          )}
                        />
                      </button>

                      <div
                        id={`narrative-panel-${index}`}
                        role="region"
                        aria-label={`${narrative.name} details`}
                        inert={openIndex !== index}
                        aria-hidden={openIndex !== index}
                        className={cn(
                          "grid transition-[grid-template-rows] duration-300 ease-in-out",
                          openIndex === index ? "grid-rows-[1fr] pb-6" : "grid-rows-[0fr]"
                        )}
                      >
                        <div className="overflow-hidden">
                          <div className="space-y-4 sm:pl-10">
                            {/* Beat Flow */}
                            <div className="flex flex-wrap items-center gap-2">
                              {narrative.beats.map((beat, i) => (
                                <div key={beat.id} className="flex items-center gap-2">
                                  <span className="px-3 py-1 text-xs rounded-full bg-muted text-muted-foreground">
                                    {beat.name}
                                  </span>
                                  {i < narrative.beats.length - 1 && (
                                    <span className="text-muted-foreground/50">
                                      {"->"}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>

                            <p className="text-muted-foreground">
                              {narrative.description}
                            </p>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <p className="rounded-lg border border-border bg-card/60 p-3 text-sm">
                                <span className="block text-xs uppercase tracking-wide text-muted-foreground">
                                  Duration
                                </span>
                                <span className="text-foreground">
                                  {formatDurationRange(narrative)}
                                </span>
                              </p>
                              <p className="rounded-lg border border-border bg-card/60 p-3 text-sm">
                                <span className="block text-xs uppercase tracking-wide text-muted-foreground">
                                  {narrative.rhetoricalTone ? "Tone" : "Beats"}
                                </span>
                                <span className="text-foreground">
                                  {narrative.rhetoricalTone ?? `${narrative.beats.length} beats`}
                                </span>
                              </p>
                            </div>

                            <div>
                              <p className="mb-2 text-sm font-medium text-foreground">
                                Audience fit
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {narrative.audienceFit.map((audience) => (
                                  <span
                                    key={audience}
                                    className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground"
                                  >
                                    {audience}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-2">
                              <p className="text-sm">
                                <span className="text-foreground font-medium">
                                  Best for:{" "}
                                </span>
                                <span className="text-muted-foreground">
                                  {narrative.bestFor ?? narrative.summary}
                                </span>
                              </p>
                              {narrative.example && (
                                <p className="text-sm">
                                  <span className="text-foreground font-medium">
                                    Example:{" "}
                                  </span>
                                  <span className="text-muted-foreground">
                                    {narrative.example}
                                  </span>
                                </p>
                              )}
                              <a
                                href={`/narratives/${narrative.id}`}
                                className="inline-flex min-h-11 items-center text-sm text-accent hover:underline"
                              >
                                View full detail page
                              </a>
                              <CatalogItemActions dimension="narratives" slug={narrative.id} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Detailed Steps */}
              <div className="lg:col-span-1">
                <h2 className="font-serif text-xl text-foreground mb-6">
                  Beat-by-Beat Guide
                </h2>
                {openIndex !== null && (
                  <div className="bg-card rounded-lg border border-border p-6">
                    <h3 className="font-medium text-foreground mb-4">
                      {narratives[openIndex].name}
                    </h3>
                    <div className="space-y-4">
                      {narratives[openIndex].beats.map((beat, index) => (
                        <div key={beat.id} className="flex gap-4">
                          <span className="w-6 h-6 rounded-full bg-accent/10 text-accent text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                            {index + 1}
                          </span>
                          <div>
                            <h4 className="font-medium text-foreground text-sm mb-1">
                              {beat.name}
                            </h4>
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {beat.description}
                            </p>
                            {(beat.layout || beat.type) && (
                              <p className="mt-2 text-xs text-muted-foreground">
                                {[beat.layout, beat.type].filter(Boolean).join(" / ")}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {openIndex === null && (
                  <div className="bg-muted/30 rounded-lg p-6 text-center">
                    <p className="text-muted-foreground">
                      Select a narrative to see the beat guide.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Reference */}
            <div className="mt-16 border-t border-border pt-16">
              <h2 className="font-serif text-2xl text-foreground mb-8">
                Quick Reference: When to Use Each
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {narratives.map((narrative, index) => (
                  <div
                    key={narrative.id}
                    className="p-4 rounded-lg border border-border hover:border-accent/20 transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs text-accent font-medium">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <a
                        href={`/narratives/${narrative.id}`}
                        className="font-medium text-foreground text-sm hover:text-accent transition-colors"
                      >
                        {narrative.name}
                      </a>
                    </div>
                    <p className="line-clamp-3 text-xs text-muted-foreground">
                      {narrative.bestFor ?? narrative.summary}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatDurationRange(narrative)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
  );
}
