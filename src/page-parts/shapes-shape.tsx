// Helpers of [shape].astro, moved from the Next.js page (static React; no client code).
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { SITE_URL } from "@/lib/reference-data";
import { getShape, shapeItems, shapeLabel, shapeOpfDocument } from "@/lib/shapes";

export const ratio = (aspect: number) => (aspect >= 1 ? `${Number(aspect.toFixed(3))}:1` : `1:${Number((1 / aspect).toFixed(3))}`);
export const value = (number: number | null | undefined, unit: string) =>
  number == null ? "unbounded" : unit === "degrees" ? `${Number(number.toFixed(2))}°` : String(Number(number.toFixed(5)));
