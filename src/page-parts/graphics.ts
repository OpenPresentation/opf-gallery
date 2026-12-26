import type { ArtworkScheme } from "@/components/graphics-browser";
import { ARTWORK_SLOTS } from "@/lib/artwork-colors.mjs";
import { colorPalettes, getColorRouteSlug } from "@/lib/reference-data";

/** The gallery's color schemes with only the colors a graphic uses. */
export const artworkSchemes: ArtworkScheme[] = colorPalettes.map((palette) => ({
  id: getColorRouteSlug(palette),
  name: palette.name,
  ...Object.fromEntries(ARTWORK_SLOTS.map((slot) => [slot, String((palette as unknown as Record<string, unknown>)[slot])])),
}));
