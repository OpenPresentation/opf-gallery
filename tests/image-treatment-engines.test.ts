import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { fromPptx, toPptx } from "@openpresentation/opf-pptx";
import { toSvg } from "@openpresentation/opf-render/svg";
import { validate } from "@openpresentation/opf/validator";
import { galleryCatalog } from "@/lib/gallery-catalog";
import { buildImageTreatmentOpfObject } from "@/lib/image-treatment-snippets";
import { imageTreatmentItems } from "@/lib/reference-data";

// OPF 0.15 (FA-24): the 15 image treatments are image backgrounds and image blocks, drawn by the renderer and written
// natively by the PPTX exporter. opf-pptx replaced jszip with @node-projects/jszip (same API), so resolve whichever the
// installed engine depends on.
const pptxRequire = createRequire(require.resolve("@openpresentation/opf-pptx"));
const JSZip = (() => {
  try {
    return pptxRequire("@node-projects/jszip").default;
  } catch {
    return pptxRequire("jszip");
  }
})();
type Payload = Record<string, any>;
const options = { catalogs: [galleryCatalog] };

describe("image treatments on the engines", () => {
  const docs = imageTreatmentItems.map((item) => [item.slug, buildImageTreatmentOpfObject(item) as Payload] as const);

  it("renders and exports every treatment with no diagnostic", async () => {
    for (const [slug, document] of docs) {
      expect(validate(document, { only: ["format"] }).valid, slug).toBe(true);
      const rendered: string[] = [];
      expect(toSvg(document, { ...options, onDiagnostic: (diagnostic: { code: string }) => rendered.push(diagnostic.code) })[0], slug).toContain("<image");
      expect(rendered, slug).toEqual([]);
      const exported: string[] = [];
      await toPptx(document, { ...options, onDiagnostic: (diagnostic: { code: string }) => exported.push(diagnostic.code) });
      expect(exported, slug).toEqual([]);
    }
    // Renders and exports every treatment on both engines: about 2.5 s on an idle machine, over the 5 s default on a busy
    // one (it timed out once while a build ran alongside). Same budget style as the other engine-heavy tests.
  }, 60_000);

  it("writes the watermark as a faded grayscale picture and imports it back as the same image block", async () => {
    const document = docs.find(([slug]) => slug === "watermark")![1];
    expect(document.slides[0].blocks[0]).toMatchObject({ opacity: 0.1, recolor: "grayscale", fit: "contain" });
    const bytes = await toPptx(document, options);
    const zip = await JSZip.loadAsync(bytes);
    const slide: string = await zip.file("ppt/slides/slide1.xml").async("string");
    expect(slide).toContain('alphaModFix amt="10000"');
    expect(slide).toContain("<a:grayscl/>");
    expect(Object.keys(zip.files).filter((name) => /^ppt\/media\/[^/]+\.\w+$/.test(name))).toHaveLength(1);
    const imported = (await fromPptx(bytes)) as { slides: Payload[] };
    const block = (imported.slides[0].blocks ?? []).find((entry: Payload) => entry.image !== undefined) ?? imported.slides[0];
    expect(block.opacity).toBe(0.1);
    expect(block.recolor).toBe("grayscale");
  });

  it("writes the duotone background as a native duotone picture fill", async () => {
    const document = docs.find(([slug]) => slug === "duotone")![1];
    const zip = await JSZip.loadAsync(await toPptx(document, options));
    const slide: string = await zip.file("ppt/slides/slide1.xml").async("string");
    expect(slide).toContain("<a:duotone>");
  });
});
