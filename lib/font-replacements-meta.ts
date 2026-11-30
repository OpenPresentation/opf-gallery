// Client-safe vocabulary for open replacement fonts (no data import, so client components can use it).

export type FontReplacementStatus =
  | "open"
  | "metric-compatible"
  | "visual look-alike"
  | "no open replacement";

export type FontRole = "heading" | "body";

export const FONT_ROLE_LABELS: Record<FontRole, string> = {
  heading: "Heading",
  body: "Body",
};

/** Owner-facing label for how closely the preview font matches the selected font. */
export const FONT_STATUS_LABELS: Record<FontReplacementStatus, string> = {
  open: "open font, used directly",
  "metric-compatible": "metric-compatible",
  "visual look-alike": "look-alike only",
  "no open replacement": "no open replacement",
};

export const FONT_STATUS_HINTS: Record<FontReplacementStatus, string> = {
  open: "Open license, so the open font is the font itself.",
  "metric-compatible":
    "The open replacement has the same character advances as the selected font, so text is the same size on screen.",
  "visual look-alike":
    "The open replacement looks similar but its advances differ from the selected font, so line breaks and sizes can shift.",
  "no open replacement": "OPF's font policy names no open replacement for this font, so previews use a browser default.",
};

/** DOM id of the visible explanation of a status; badges point at it with aria-describedby. */
export function statusHintId(status: FontReplacementStatus): string {
  return `font-status-hint-${status.replaceAll(" ", "-")}`;
}

export const CORE_FONT_POLICY_URL =
  "https://github.com/OpenPresentation/opf/blob/main/docs/font-fidelity.md#font-policy-ff-31";

/** What a card or table needs to show for one font role, precomputed on the server. */
export interface FontRoleSummary {
  role: FontRole;
  selected: string;
  status: FontReplacementStatus;
  /** The open replacement font, or null when there is none. */
  previewFamily: string | null;
  /** False for an open family whose preview uses its renamed successor (Source Sans Pro -> Source Sans 3). */
  usedDirectly: boolean;
}

/** Label for a status; an open family previewed by its renamed successor is not "used directly". */
export function statusLabel(status: FontReplacementStatus, usedDirectly = true): string {
  return status === "open" && !usedDirectly ? "open font, renamed family" : FONT_STATUS_LABELS[status];
}

/** "Arimo (metric-compatible)", "Roboto (open font, used directly)", "no open replacement". */
export function replacementPhrase(summary: Pick<FontRoleSummary, "status" | "previewFamily" | "usedDirectly">): string {
  const label = statusLabel(summary.status, summary.usedDirectly);
  if (!summary.previewFamily) return label;
  return `${summary.previewFamily} (${label})`;
}

/**
 * What a gallery preview draws: "Aptos if installed, otherwise Roboto (look-alike only)". An open family is drawn as
 * itself; a family with no open replacement falls back to a browser default.
 */
export function previewsUsePhrase(summary: Pick<FontRoleSummary, "selected" | "status" | "previewFamily" | "usedDirectly">): string {
  if (summary.status === "open" && summary.usedDirectly) return `${summary.selected} (${statusLabel("open")})`;
  if (!summary.previewFamily) return `${summary.selected} if installed, otherwise a browser default (${statusLabel(summary.status)})`;
  return `${summary.selected} if installed, otherwise ${replacementPhrase(summary)}`;
}

/** Mean width difference as a percentage, e.g. 0.0215 -> "2.2%", 0 -> "0.0%". */
export function formatWidthDelta(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}
