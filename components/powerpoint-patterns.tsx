import { CopySnippetButton } from "@/components/copy-snippet-button";
import { OpenInEditor } from "@/components/picture-actions";

/** `rows` holds eight rows of eight pixels, one bit each: PowerPoint repeats that square over the slide. */
export interface PowerPointPattern { preset: string; name: string; rows: number[] }
/** The pattern's color, as OPF writes it and as the page draws it. */
export interface PatternInk { color: { color: string; lighten?: number; darken?: number }; hex: string }
/** `inks` holds the pattern's color by color scheme and background color; `snippet` is a deck without the picked pattern and colors. */
export interface PowerPointPatterns { patterns: PowerPointPattern[]; inks: Record<string, Record<string, PatternInk>>; snippet: string }

export const matchesPattern = ({ preset, name }: PowerPointPattern, terms: string[]) => terms.every((term) => `${name} ${preset} pattern powerpoint built in`.toLowerCase().includes(term));

const tile = (rows: number[], ink: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" shape-rendering="crispEdges"><path fill="${ink}" d="${rows.map((row, y) => [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => row & (128 >> x)).map((x) => `M${x} ${y}h1v1h-1z`).join("")).join("")}"/></svg>`)}")`;

export function patternDeck(snippet: string, preset: string, colorScheme: string, ground: string, ink: PatternInk) {
  const deck = JSON.parse(snippet);
  deck.name = deck.name.replace("pattern", preset);
  deck.design = { ...deck.design, colorScheme, variant: ground };
  deck.slides[0].design.background = { pattern: { preset, foregroundColor: ink.color, backgroundColor: ground } };
  return JSON.stringify(deck, null, 2);
}

/** The pattern fills that PowerPoint has itself, in the picked colors. */
export function PowerPointPatternList({ patterns, inks, snippet, schemeId, ground, paper, text }: PowerPointPatterns & { schemeId: string; ground: string; paper: string; text: string }) {
  const ink = inks[schemeId]![ground]!;
  return (
    <section className="mb-12" aria-labelledby="powerpoint-patterns-heading" id="powerpoint-patterns">
      <h2 id="powerpoint-patterns-heading" className="mb-2 font-display text-2xl text-foreground">Built into PowerPoint</h2>
      <p className="mb-4 text-sm text-muted-foreground">PowerPoint&apos;s own pattern fills, at real size. You can change them in PowerPoint under Format Background.</p>
      <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
        {patterns.map(({ preset, name, rows }) => {
          const deck = () => patternDeck(snippet, preset, schemeId, ground, ink);
          return (
            <li key={preset} data-pattern={preset}>
              <div className="flex aspect-video items-start rounded-lg border border-border p-3" style={{ backgroundColor: paper, backgroundImage: tile(rows, ink.hex), backgroundSize: "8px 8px", imageRendering: "pixelated" }}>
                <span aria-hidden="true" className="font-display text-base" style={{ color: text }}>Title</span>
              </div>
              <p className="mt-2 text-sm font-medium text-foreground">{name}</p>
              <div className="flex flex-wrap items-center gap-x-3">
                <CopySnippetButton snippet={deck()} dimension="backgrounds" slug={preset} label={`Copy a slide with ${name}`} />
                <OpenInEditor deck={deck} label="Edit" className="tap inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground hover:text-accent" />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
