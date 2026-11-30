// Ported from app/api/pagination.json/route.ts (D-59). The response takes no input, and its pagination uses runtime
// code generation that Cloudflare Workers forbid, so it is computed once at build time.
import { paginate } from "@openpresentation/opf/pagination";

export const prerender = true;

export const GET = (): Response => {
  const source = {
    name: "Pagination example",
    slides: [{ id: "draft", title: "Keep the draft readable", text: "Keep the evidence and the recommendation clear. Preserve every word when continuing onto another slide. ".repeat(35) }],
  };
  const result = paginate(source);
  return Response.json({
    name: "OPF pagination",
    description: "An explicit authoring transform into ordinary OPF slides. Preview and export the returned presentation. Text is preserved, not summarized.",
    defaults: { minFontSizePx: 24, maxSlides: 100 },
    limits: "Text metrics are estimates. Atomic items that cannot fit require an edit. Specialized charts and timelines still need visual inspection.",
    source,
    result,
  });
};
