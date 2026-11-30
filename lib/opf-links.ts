// Client-safe OPF link helpers: no catalogs, no snippet builders.
export type OpfDimension =
  | "layouts"
  | "color-schemes"
  | "font-schemes"
  | "backgrounds"
  | "narratives"
  | "charts"
  | "themes"
  | "audiences"
  | "tones"
  | "purposes"
  | "languages"
  | "socials"
  | "headers-footers"
  | "blocks"
  | "image-treatments"
  | "diagrams";

export function buildPlaygroundUrl(dimension: OpfDimension, slug: string): string {
  const playgroundDimension =
    dimension === "themes"
      ? "theme"
      : dimension === "color-schemes"
        ? "colors"
        : dimension === "tones"
          ? "tone"
          : dimension === "purposes"
            ? "purpose"
          : dimension === "socials"
            ? "socialPlatforms"
            : dimension === "languages"
              ? "language"
              : dimension;
  return `https://www.pptx.dev/inspector?config=${playgroundDimension}:${slug}`;
}

const OPF_DIMENSIONS: ReadonlySet<string> = new Set([
  "layouts",
  "color-schemes",
  "font-schemes",
  "backgrounds",
  "narratives",
  "charts",
  "themes",
  "audiences",
  "tones",
  "purposes",
  "languages",
  "socials",
  "headers-footers",
  "blocks",
  "image-treatments",
  "diagrams",
]);

export function isOpfDimension(value: string): value is OpfDimension {
  return OPF_DIMENSIONS.has(value);
}

export function parseEditorConfig(
  value: string | null | undefined
): { dimension: OpfDimension; slug: string } | null {
  if (!value) return null;
  const colon = value.indexOf(":");
  if (colon <= 0) return null;
  const dimension = value.slice(0, colon);
  const slug = value.slice(colon + 1).trim();
  if (!isOpfDimension(dimension) || !slug) return null;
  return { dimension, slug };
}

export function buildEditorUrl(dimension: OpfDimension, slug: string): string {
  return `/editor?config=${encodeURIComponent(`${dimension}:${slug}`)}`;
}
