import { resolveColorRoles } from "@openpresentation/opf/composition";
import type { ColorPalette, ThemeVariantValue } from "@/lib/reference-data";

export type { ThemeVariant, ThemeVariantValue } from "@/lib/reference-data";

/** What a variant draws, read off the theme's color scheme: background, text, surface and the accents in order. */
export interface VariantColors {
  background: string;
  text: string;
  surface: string;
  accents: string[];
}

/** The background slot of a variant value, as the shorthand string or the object form. */
export function variantBackground(value: ThemeVariantValue) {
  return typeof value === "string" ? value : value.background;
}

/** Resolve the preview with the same color map as a deck or slide. */
export function variantColors(value: ThemeVariantValue, scheme: ColorPalette): VariantColors {
  const { background, text, surface, accents } = resolveColorRoles({ ...scheme }, { variant: value });
  return { background, text, surface, accents };
}

/** `design.variant` as the JSON a document writes. */
export function variantJson(value: ThemeVariantValue) {
  return JSON.stringify({ design: { variant: value } }, null, 2);
}
