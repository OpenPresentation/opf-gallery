import { layoutEntries } from "@openpresentation/opf/composition";
import { getLayoutRouteSlug, layouts, type LayoutItem } from "@/lib/reference-data";

export interface DiagramLayout {
  /** The layout's route slug (its OPF id). */
  slug: string;
  label: string;
  /** The regions whose `accepts` list `diagram`, in reading order. */
  regions: string[];
}

/** The package layouts with at least one region that accepts a `diagram`, read from the released records. */
export function getDiagramLayouts(): DiagramLayout[] {
  return layouts.flatMap((layout: LayoutItem) => {
    const regions = layoutEntries(layout as Parameters<typeof layoutEntries>[0])
      .filter(({ region }) => (region?.accepts as readonly string[] | undefined)?.includes("diagram"))
      .map(({ name }) => name);
    return regions.length ? [{ slug: getLayoutRouteSlug(layout), label: layout.label ?? layout.name, regions }] : [];
  });
}
