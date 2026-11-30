import { TrackedLink } from "@/components/tracked-link";
import { buildEditorUrl, buildPlaygroundUrl, type OpfDimension } from "@/lib/opf-links";

export function CatalogItemActions({
  dimension,
  slug,
}: {
  dimension: OpfDimension;
  slug: string;
}) {
  return (
    <div className="mt-1 flex flex-wrap gap-x-4 text-xs">
      <TrackedLink
        event="opf_editor_open"
        dimension={dimension}
        slug={slug}
        href={buildEditorUrl(dimension, slug)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center text-muted-foreground transition-colors hover:text-accent"
      >
        Editor
      </TrackedLink>
      <TrackedLink
        event="opf_playground_open"
        dimension={dimension}
        slug={slug}
        href={buildPlaygroundUrl(dimension, slug)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 min-w-11 items-center justify-center text-muted-foreground transition-colors hover:text-accent"
      >
        Inspector
      </TrackedLink>
    </div>
  );
}
