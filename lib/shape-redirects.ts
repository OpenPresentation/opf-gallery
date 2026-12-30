import shapeRedirectData from "../data/shape-redirects.json";

/** PowerPoint's preset names that OPF 0.40 renamed, mapped to the OPF name. */
export const renamedShapes: Readonly<Record<string, string>> = shapeRedirectData.redirects;

/** Permanent redirects for the shape pages of the earlier names. */
export function shapeRedirects() {
  return Object.entries(renamedShapes).map(([preset, name]) => ({ source: `/shapes/${preset}`, destination: `/shapes/${name}`, permanent: true as const }));
}
