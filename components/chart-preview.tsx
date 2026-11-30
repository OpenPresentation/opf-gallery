import type { ChartItem } from "@/lib/reference-data";

interface ChartPreviewProps {
  chart: ChartItem;
  className?: string;
}

/**
 * The real preview of a chart: the chart's own OPF snippet (the one the card's Playground and Editor open) rendered by
 * the pinned @openpresentation/opf-render at build time into public/chart-previews/<slug>.svg
 * (scripts/build-chart-previews.mjs; `pnpm verify:chart-previews` and tests/chart-previews.test.ts fail when a chart has
 * none or it is stale). It is an <img>, so it requests no font or other resource.
 */
export function ChartPreview({ chart, className = "" }: ChartPreviewProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static build-time SVG, the same pattern as LayoutPreview
    <img
      src={`/chart-previews/${encodeURIComponent(chart.id)}.svg`}
      alt={`${chart.name} chart preview rendered from its OPF sample`}
      data-chart-preview={chart.id}
      className={`h-full w-full object-contain ${className}`}
      loading="lazy"
      width={1280}
      height={720}
    />
  );
}
