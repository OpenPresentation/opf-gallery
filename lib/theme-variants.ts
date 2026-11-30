import type { ColorPalette, ThemeVariantValue } from "@/lib/reference-data";

export type { ThemeVariant, ThemeVariantValue } from "@/lib/reference-data";

const ACCENTS = ["accent1", "accent2", "accent3", "accent4", "accent5", "accent6"] as const;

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

/**
 * The color map of a variant over one scheme, as PowerPoint's (core's `resolveColorRoles`): a light variant is bg1 = its
 * slot, tx1 = dark1; a dark one is bg1 = its slot, tx1 = light1. The surface is bg2: `light2` for `light1`, `dark2` for
 * `dark1`, and `light2` and `dark2` keep their own slot. The optional accents entry reorders the six accents.
 */
export function variantColors(value: ThemeVariantValue, scheme: Pick<ColorPalette, "light1" | "light2" | "dark1" | "dark2" | "accent1" | "accent2" | "accent3" | "accent4" | "accent5" | "accent6">): VariantColors {
  const background = variantBackground(value);
  const dark = background.startsWith("dark");
  const order = typeof value === "string" || !value.accents ? [...ACCENTS] : value.accents;
  return {
    background: scheme[background],
    text: dark ? scheme.light1 : scheme.dark1,
    surface: scheme[background === "light1" ? "light2" : background === "dark1" ? "dark2" : background],
    accents: order.map((slot) => scheme[slot as (typeof ACCENTS)[number]]),
  };
}

/** `design.variant` as the JSON a document writes. */
export function variantJson(value: ThemeVariantValue) {
  return JSON.stringify({ design: { variant: value } }, null, 2);
}
