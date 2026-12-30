import type { ArtworkScheme } from "@/components/graphics-browser";

const ACCENTS = ["accent1", "accent2", "accent3", "accent4", "accent5", "accent6"] as const;
const FIELD = "h-11 min-w-0 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

/** One color for a picture: from the deck's color scheme, or any other. */
export function DeckColorPicker({ schemes, scheme, onScheme, color, onColor, label = "Color" }: {
  schemes: ArtworkScheme[]; scheme: string; onScheme: (id: string) => void; color: string; onColor: (color: string) => void; label?: string;
}) {
  const picked = schemes.find(({ id }) => id === scheme);
  return (
    <fieldset className="space-y-3 text-sm text-foreground">
      <legend className="mb-2 font-medium">{label}</legend>
      <div className="flex items-center gap-3">
        <label className="min-w-0 grow">
          <span className="sr-only">Color scheme of your deck</span>
          <select value={scheme} data-picture-scheme className={`${FIELD} w-full`} onChange={(event) => {
            onScheme(event.target.value);
            const next = schemes.find(({ id }) => id === event.target.value);
            if (next) onColor(next.accent1!.toLowerCase());
          }}>
            <option value="">Your deck’s color scheme</option>
            {schemes.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Any color</span>
          <input type="color" value={color} onChange={(event) => { onScheme(""); onColor(event.target.value); }} data-picture-color className="block h-11 w-14 cursor-pointer rounded-md border border-border bg-background p-1" />
        </label>
      </div>
      {picked ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={`Colors of ${picked.name}`}>
          {ACCENTS.map((slot, at) => {
            const value = picked[slot]!.toLowerCase();
            return <button key={slot} type="button" onClick={() => onColor(value)} aria-pressed={color === value} aria-label={`Accent ${at + 1}, ${value}`} data-picture-accent={slot}
              className="tap h-11 w-11 rounded-full border border-border ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" style={{ backgroundColor: value }} />;
          })}
        </div>
      ) : null}
    </fieldset>
  );
}
