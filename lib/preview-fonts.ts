import replacementData from "@/data/preview-font-replacements.json";

/**
 * How a preview draws a font family (font-fidelity-everywhere FF-31).
 *
 * The family a scheme names is the font the user selected and what a PPTX writes. A preview keeps that name first in
 * the CSS stack, so the real font is used when it is installed, and follows it with the open replacement from OPF
 * core's font policy, which the gallery bundles and serves itself (see styles/preview-fonts and
 * scripts/sync-preview-fonts.mjs). Open families are their own bundled face and need no replacement.
 */
export type PreviewFontCompatibility = "open" | "metric" | "visual" | "none";

export interface PreviewFontReplacement {
  /** Bundled family the preview draws when the selected one is not installed; null when the policy has none. */
  family: string | null;
  compatibility: PreviewFontCompatibility;
}

const replacements = replacementData.replacements as Record<string, PreviewFontReplacement>;

export const previewFontPolicy = replacementData.policy;

function unquote(name: string) {
  return name.trim().replace(/^["']|["']$/g, "");
}

/** The replacement recorded for a selected family, or undefined for a family the gallery does not name. */
export function previewFontReplacement(selected: string): PreviewFontReplacement | undefined {
  return replacements[unquote(selected)];
}

/**
 * Turn a scheme's stack (`"Aptos", sans-serif`) into its preview stack (`"Aptos", "Intos", sans-serif`). A family with
 * no distinct replacement (an open family, or one the policy has no replacement for) keeps its stack.
 */
export function previewFontStack(stack: string): string {
  const [first, ...rest] = stack.split(",");
  const selected = unquote(first);
  const replacement = previewFontReplacement(selected);
  const tail = rest.map((part) => part.trim()).filter(Boolean);
  const families = [`"${selected}"`];
  if (replacement?.family && replacement.family !== selected) families.push(`"${replacement.family}"`);
  return [...families, ...tail].join(", ");
}
