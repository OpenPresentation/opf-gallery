import type { DiagramItem } from "@/lib/reference-data";

interface DiagramPreviewProps {
  diagram: DiagramItem;
  className?: string;
}

/**
 * The real preview of a diagram: the diagram's own OPF snippet (the one its page shows and the editor opens) rendered by
 * the pinned @openpresentation/opf-render at build time into public/diagram-previews/<slug>.svg
 * (scripts/build-diagram-previews.mjs; `pnpm verify:diagram-previews` and tests/diagram-previews.test.ts fail when a
 * diagram has none or it is stale). It is an <img>, so it requests no font or other resource.
 */
export function DiagramPreview({ diagram, className = "" }: DiagramPreviewProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static build-time SVG, the same pattern as ChartPreview
    <img
      src={`/diagram-previews/${encodeURIComponent(diagram.id)}.svg`}
      alt={diagram.alt}
      data-diagram-preview={diagram.id}
      className={`h-full w-full object-contain ${className}`}
      loading="lazy"
      width={1280}
      height={720}
    />
  );
}
