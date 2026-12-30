import { applyColorTransform, colorContrast, colorTransform, PATTERN_PRESETS, patternBitmap } from "@openpresentation/opf/composition";
import type { ArtworkScheme } from "@/components/graphics-browser";
import type { PatternInk, PowerPointPattern } from "@/components/powerpoint-patterns";
import { GROUNDS, isDarkGround } from "@/lib/artwork-colors.mjs";
import { galleryOpfDocument } from "@/lib/opf-snippets";

/** PowerPoint's own words for its pattern fills, by the name in the file. */
const NAMES: Record<string, string> = {
  horz: "Horizontal", vert: "Vertical", ltHorz: "Light horizontal", ltVert: "Light vertical", dkHorz: "Dark horizontal", dkVert: "Dark vertical",
  narHorz: "Narrow horizontal", narVert: "Narrow vertical", dashHorz: "Dashed horizontal", dashVert: "Dashed vertical", cross: "Cross",
  dnDiag: "Downward diagonal", upDiag: "Upward diagonal", ltDnDiag: "Light downward diagonal", ltUpDiag: "Light upward diagonal",
  dkDnDiag: "Dark downward diagonal", dkUpDiag: "Dark upward diagonal", wdDnDiag: "Wide downward diagonal", wdUpDiag: "Wide upward diagonal",
  dashDnDiag: "Dashed downward diagonal", dashUpDiag: "Dashed upward diagonal", diagCross: "Diagonal cross",
  smCheck: "Small checker board", lgCheck: "Large checker board", smGrid: "Small grid", lgGrid: "Large grid", dotGrid: "Dotted grid",
  smConfetti: "Small confetti", lgConfetti: "Large confetti", horzBrick: "Horizontal brick", diagBrick: "Diagonal brick",
  solidDmnd: "Solid diamond", openDmnd: "Outlined diamond", dotDmnd: "Dotted diamond", plaid: "Plaid", sphere: "Sphere", weave: "Weave",
  divot: "Divot", shingle: "Shingle", wave: "Wave", trellis: "Trellis", zigZag: "Zig zag",
};

export const powerPointPatterns: PowerPointPattern[] = [...PATTERN_PRESETS].map((preset) => ({
  preset, name: NAMES[preset] ?? `${preset.replace("pct", "")}% dots`, rows: [...patternBitmap(preset)!],
}));

/**
 * The pattern's color stays close to the slide's own, so text on it can be read: a light tint of the accent color on a light
 * slide, or a shade of the background color where that tint would vanish, and on a dark slide.
 */
function patternInk(scheme: ArtworkScheme, ground: string): PatternInk {
  const ink = (color: PatternInk["color"]) => ({ color, hex: applyColorTransform(scheme[color.color]!, colorTransform(color)!) });
  if (isDarkGround(ground)) return ink({ color: ground, lighten: 0.15 });
  const tint = ink({ color: "accent1", lighten: 0.6 });
  return colorContrast(tint.hex, scheme[ground]!)! >= 1.15 ? tint : ink({ color: ground, darken: 0.12 });
}
export const patternInks = (schemes: ArtworkScheme[]) =>
  Object.fromEntries(schemes.map((scheme) => [scheme.id, Object.fromEntries(GROUNDS.map(({ id }) => [id, patternInk(scheme, id)]))]));

/** A deck with a pattern as the slide's background. The page fills in the picked pattern and colors. */
export const patternSnippet = JSON.stringify(galleryOpfDocument({
  name: "OPF.gallery \u2014 backgrounds/pattern",
  design: { colorScheme: "", variant: "light1" },
  slideLayout: "text",
  slide: { title: "Your title here", text: "The pattern fills the slide behind the text.", design: { background: { pattern: { preset: "" } } } },
}));
