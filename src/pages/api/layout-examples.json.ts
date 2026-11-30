// Ported from app/api/layout-examples.json/route.ts (D-59). The response takes no input, so it is prerendered.
import { getLayoutExamples, LAYOUT_EXAMPLES_NOTICE } from "@/lib/layout-examples";

export const prerender = true;

export const GET = (): Response =>
  Response.json({
    schemaVersion: 1,
    notice: LAYOUT_EXAMPLES_NOTICE,
    examples: getLayoutExamples(),
  });
