// Ported from app/api/composition.json/route.ts (D-59). The response takes no input, so it is prerendered.
import { presentation } from "@openpresentation/opf/schemas";

export const prerender = true;

export const GET = (): Response =>
  Response.json({
    name: "OPF dynamic composition",
    description: "Slide.composition overrides layout composition defaults. Groups compose their blocks independently. Gap and padding are fractions of the container short edge. Text metrics are deterministic estimates; inspect final output with your fonts.",
    schema: presentation.$defs.Composition,
    contentSchema: presentation.$defs.ContentPayload,
    nesting: { maxDepth: 32, inherited: ["minFontSizePx", "overflow"], groupPaddingDefault: 0 },
    examples: ["auto", "row", "column", "grid"].map(mode => ({
      $schema: "https://openpresentation.org/schema/opf/v1",
      name: `${mode} composition`,
      slides: [{ title: "Content with room to breathe", composition: { mode }, blocks: [
        { text: "State the decision." }, { text: "Show the evidence." }, { text: "Name the next step." }
      ] }]
    }))
  });
