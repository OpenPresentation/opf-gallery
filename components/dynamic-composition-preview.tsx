import { useId, useRef, useState } from "react";
import { useEarlyInput } from "@/components/use-early-input";
import { composeSlide, type Composition } from "@openpresentation/opf/composition";
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { previewFontStack } from "@/lib/preview-fonts";
// Arimo, the bundled metric-compatible replacement for Arial (see lib/preview-fonts.ts).
import "../styles/preview-fonts/arimo.css";

const ARIAL_STACK = previewFontStack("Arial, sans-serif");

const sample = [
  "Start with the decision. State what the audience should understand or do.",
  "Show the evidence. Give each supporting idea enough space to be read.",
  "Make the next step clear. Keep the action specific and easy to remember.",
  "Add context where it matters. Let content length guide the arrangement.",
  "Keep the narrative focused. One slide should advance one main idea.",
  "Review the result. Shorten or split content when it no longer fits.",
];

export function DynamicCompositionPreview() {
  const id = useId();
  const [mode, setMode] = useState<NonNullable<Composition["mode"]>>("auto");
  const [count, setCount] = useState(3);
  const [portrait, setPortrait] = useState(false);
  const [nested, setNested] = useState(false);
  const [weighted, setWeighted] = useState(false);
  const modeSelect = useRef<HTMLSelectElement>(null), countSelect = useRef<HTMLSelectElement>(null);
  const portraitBox = useRef<HTMLInputElement>(null), weightedBox = useRef<HTMLInputElement>(null), nestedBox = useRef<HTMLInputElement>(null);
  useEarlyInput(modeSelect, mode, (value) => setMode(value as NonNullable<Composition["mode"]>));
  useEarlyInput(countSelect, String(count), (value) => setCount(Number(value)));
  useEarlyInput(portraitBox, portrait, (value) => setPortrait(value === true));
  useEarlyInput(weightedBox, weighted, (value) => setWeighted(value === true));
  useEarlyInput(nestedBox, nested, (value) => setNested(value === true));
  const slide = {
    title: "Let the content find its space",
    composition: { mode, ...(weighted ? { weights: [2, 1, 1] } : {}) },
    blocks: sample.slice(0, count).map(text => nested ? { composition: { mode: "column" as const, weights: [2, 1], padding: 0.02 }, blocks: [{ text }, { text: "Supporting detail stays with this idea." }] } : { text }),
  };
  const width = portrait ? 720 : 1280, height = portrait ? 1280 : 720;
  const result = composeSlide(slide, { width, height });
  const snippet = JSON.stringify({
    $schema: "https://openpresentation.org/schema/opf/v1",
    name: "Dynamic composition example",
    design: { dimensions: { widthInches: width / 96, heightInches: height / 96 } },
    slides: [slide],
  }, null, 2);
  const controlClass = "mt-1 block rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

  return (
    <section aria-labelledby={`${id}-heading`} className="mt-10 border-t border-border pt-8">
      <h2 id={`${id}-heading`} className="font-display text-2xl">Try dynamic composition</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Explore how a text slide reflows as you change its content and shape. These examples use OPF’s shared composition rules; the copied document includes your choices.
      </p>
      <div className="my-5 flex flex-wrap items-end gap-4">
        <label className="text-sm">Arrangement
          <select ref={modeSelect} className={controlClass} value={mode} onChange={event => setMode(event.target.value as NonNullable<Composition["mode"]>)}>
            <option value="auto">Automatic</option><option value="row">Row</option><option value="column">Column</option><option value="grid">Grid</option>
          </select>
        </label>
        <label className="text-sm">Content blocks
          <select ref={countSelect} className={controlClass} value={count} onChange={event => setCount(Number(event.target.value))}>
            {[1,2,3,4,5,6].map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input ref={portraitBox} type="checkbox" checked={portrait} onChange={event => setPortrait(event.target.checked)} />Portrait canvas</label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input ref={weightedBox} type="checkbox" checked={weighted} onChange={event => setWeighted(event.target.checked)} />Wider first track</label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input ref={nestedBox} type="checkbox" checked={nested} onChange={event => setNested(event.target.checked)} />Group supporting details</label>
      </div>
      <div className="rounded-lg border border-border bg-muted/20 p-4">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Dynamic composition preview" className="mx-auto max-h-[520px] w-full bg-background">
          {result.groups.map(group => <rect key={group.path} data-opf-group={group.path} x={group.box.x} y={group.box.y} width={group.box.width} height={group.box.height} rx="6" fill="none" className="stroke-accent" strokeDasharray="6 4" />)}
          {result.items.map(item => (
            <g key={item.path} data-opf-path={item.path}>
              {item.field !== "title" && <rect x={item.box.x} y={item.box.y} width={item.box.width} height={item.box.height} rx="4" className="fill-accent/5 stroke-border" />}
              {item.text?.lines.map((line, index) => <text key={index} x={item.box.x} y={item.box.y + item.text!.fontSize + index * item.text!.lineHeight} fontSize={item.text!.fontSize} fontWeight={item.field === "title" ? 700 : 400} className="fill-foreground" fontFamily={ARIAL_STACK}>{line}</text>)}
            </g>
          ))}
        </svg>
      </div>
      <p role="status" className="mt-3 text-sm text-muted-foreground">{result.diagnostics.length ? "Some content needs more space. Try fewer blocks or another arrangement." : "All sample text fits within its content boxes."}</p>
      <details className="mt-4 rounded-lg border border-border p-4">
        <summary className="cursor-pointer text-sm font-medium">View the complete OPF example</summary>
        <div className="mt-3 flex justify-end"><CopySnippetButton snippet={snippet} /></div>
        <pre className="mt-3 overflow-x-auto text-xs"><code>{snippet}</code></pre>
      </details>
      <p className="mt-3 text-sm"><a href="/api/composition.json" className="text-accent underline underline-offset-4">Composition rules and examples as JSON</a> · <a href="/api/pagination.json" className="text-accent underline underline-offset-4">Pagination rules and example JSON</a></p>
    </section>
  );
}
