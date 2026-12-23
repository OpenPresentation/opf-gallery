import type { ColorSwatch } from "@/lib/reference-data";

const CHART_COLORS_EXAMPLE = `"chart": {
  "type": "column",
  "data": { "columns": ["Quarter", "Revenue", "Costs"], "rows": [["Q1", 12, 8], ["Q2", 18, 11]] },
  "colors": ["good", "bad"]
}`;

interface ChartSeriesColorsProps {
  /** The six accent swatches of a color scheme; omit for the generic explanation. */
  accents?: ColorSwatch[];
  /** Section heading; defaults to the generic wording. */
  heading?: string;
  className?: string;
}

/**
 * How OPF picks chart series colors (core `chartSeriesPalette`): accent1 to accent6 of the
 * deck's color scheme in order, then the same six mixed 40% toward white, with `chart.colors`
 * overriding positions and `highlight` winning over both. Copy only; nothing here draws a chart.
 */
export function ChartSeriesColors({
  accents,
  heading = "How series colors are chosen",
  className = "",
}: ChartSeriesColorsProps) {
  return (
    <section
      aria-labelledby="chart-series-colors-heading"
      className={`rounded-lg border border-border bg-card p-6 ${className}`}
    >
      <h2
        id="chart-series-colors-heading"
        className="mb-3 font-display text-2xl text-foreground"
      >
        {heading}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <p>
          By default a chart takes its series colors from the deck&apos;s color scheme. Series 1 to 6
          use <code className="font-mono text-foreground">accent1</code> to{" "}
          <code className="font-mono text-foreground">accent6</code> of the scheme in that order;
          series 7 to 12 use the same six accents mixed 40% toward white (series 7 is a tint of{" "}
          <code className="font-mono text-foreground">accent1</code>). A pie, doughnut, treemap or
          funnel gives category <em>i</em> color <em>i</em>. Charts with more than twelve series
          repeat the list.
        </p>
        <p>
          Put the series that carries the message first, because{" "}
          <code className="font-mono text-foreground">accent1</code> is the deck&apos;s primary, and
          keep a chart to six series or fewer so no tint is needed. Each color is then adjusted so it
          keeps 3:1 contrast against the chart panel and stays apart from its neighbors; on a dark
          panel colors are lightened, never merged.
        </p>
        <p>
          To set a series color yourself, give the chart{" "}
          <code className="font-mono text-foreground">chart.colors</code>: a list of up to 24 colors
          by position, where entry <em>i</em> replaces the palette color of series (or slice, for a
          pie) <em>i</em> and the rest of the palette is unchanged. An entry is any{" "}
          <code className="font-mono text-foreground">ColorRef</code>: a hex color, a color-scheme slot
          or role such as <code className="font-mono text-foreground">accent3</code> (it follows the
          deck if its scheme changes), one of the scheme&apos;s five named colors (
          <code className="font-mono text-foreground">good</code>,{" "}
          <code className="font-mono text-foreground">bad</code>,{" "}
          <code className="font-mono text-foreground">neutral</code>,{" "}
          <code className="font-mono text-foreground">highlight</code> or{" "}
          <code className="font-mono text-foreground">muted</code>, one per series), or a <code className="font-mono text-foreground">var:</code>{" "}
          color variable. The contrast adjustment still applies to authored colors, and the{" "}
          <code className="font-mono text-foreground">opf/chart-colors-adjusted</code> warning says
          when an entry was unresolvable or had to be moved.
        </p>
        <pre className="overflow-x-auto rounded-md border border-border bg-muted/30 p-3 font-mono text-xs text-foreground">
          {CHART_COLORS_EXAMPLE}
        </pre>
        <p>
          <code className="font-mono text-foreground">highlight</code> wins over both: the series and
          categories it names take the deck&apos;s primary color and every other mark takes a muted
          neutral, whatever <code className="font-mono text-foreground">chart.colors</code> says.
        </p>
        <p className="text-xs">Core 0.21.0 behavior.</p>
      </div>
      {accents && accents.length > 0 ? (
        <div className="mt-5">
          <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">
            Series order for this scheme (before the contrast adjustment)
          </p>
          <ol className="grid grid-cols-6 gap-1 sm:grid-cols-12" aria-label="Series colors in order">
            {accents.map((swatch, index) => (
              <li key={swatch.label} className="min-w-0">
                <span
                  className="block h-8 rounded-sm border border-border"
                  style={{ backgroundColor: swatch.hex }}
                />
                <span className="mt-1 block text-[10px] font-mono text-muted-foreground">
                  {index + 1}
                </span>
              </li>
            ))}
            {accents.map((swatch, index) => (
              <li key={`${swatch.label}-tint`} className="min-w-0">
                <span
                  className="block h-8 rounded-sm border border-border"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${swatch.hex} 60%, #ffffff)`,
                  }}
                />
                <span className="mt-1 block text-[10px] font-mono text-muted-foreground">
                  {index + 7}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}
