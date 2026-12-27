import data from "../data/graphic-redirects.json";

/** Permanent redirects for the pages of the first drawings, which one family of drawings replaced (docs/drawing-style.md). */
export const graphicRedirects = () => (["graphics", "backgrounds"] as const).flatMap((gallery) =>
  Object.entries(data[gallery]).map(([id, next]) => ({ source: `/${gallery}/${id}`, destination: next ? `/${gallery}/${next}` : `/${gallery}`, permanent: true as const })));
