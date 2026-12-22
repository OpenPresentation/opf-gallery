import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { narrativeItems } from "@/lib/reference-data";

const narratives = narrativeItems;

function formatDurationRange(narrative: (typeof narratives)[number]) {
  return `${narrative.duration.min}-${narrative.duration.max} min`;
}

export function NarrativesSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="narratives" className="py-20 px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12">
          <p className="text-sm uppercase tracking-widest text-accent mb-2">
            05
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-foreground mb-4">
            Narrative Structures
          </h2>
          <p className="text-muted-foreground max-w-2xl">
            Great presentations tell stories. Choose a narrative framework that
            guides your audience from beginning to end with purpose and clarity.
          </p>
        </div>

        <div className="max-w-3xl">
          {narratives.map((narrative, index) => (
            <div key={narrative.id} className="border-b border-border">
              <button
                onClick={() =>
                  setOpenIndex(openIndex === index ? null : index)
                }
                aria-expanded={openIndex === index}
                aria-controls={`home-narrative-panel-${index}`}
                className="w-full py-6 flex items-center justify-between text-left group"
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
                id={`home-narrative-panel-${index}`}
                role="region"
                aria-label={`${narrative.name} details`}
                className={cn(
                  "grid transition-[grid-template-rows] duration-300 ease-in-out",
                  openIndex === index ? "grid-rows-[1fr] pb-6" : "grid-rows-[0fr]"
                )}
              >
                <div className="overflow-hidden">
                  <div className="pl-10 space-y-4">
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

                    <p className="text-muted-foreground">{narrative.description}</p>

                    <div className="space-y-2">
                      <p className="text-sm">
                        <span className="text-foreground font-medium">
                          Duration:{" "}
                        </span>
                        <span className="text-muted-foreground">
                          {formatDurationRange(narrative)}
                        </span>
                      </p>
                      <p className="text-sm">
                        <span className="text-foreground font-medium">
                          Best for:{" "}
                        </span>
                        <span className="text-muted-foreground">
                          {narrative.bestFor}
                        </span>
                      </p>
                      <p className="text-sm">
                        <span className="text-foreground font-medium">
                          Example:{" "}
                        </span>
                        <span className="text-muted-foreground">
                          {narrative.example}
                        </span>
                      </p>
                      <a
                        href={`/narratives/${narrative.id}`}
                        className="inline-flex text-sm text-accent hover:underline"
                      >
                        View full detail page
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
