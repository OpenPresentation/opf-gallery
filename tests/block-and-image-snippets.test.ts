import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf/validator";
import { composeSlide } from "@openpresentation/opf/composition";
import sample from "@/data/image-treatment-sample.json";
import { readFileSync } from "node:fs";
import { buildContentBlockOpfObject, type ContentBlockSnippetInput } from "@/lib/opf-snippets";
import {
  IMAGE_TREATMENT_RECIPES,
  buildImageTreatmentOpfObject,
  imageTreatmentApiItems,
} from "@/lib/image-treatment-snippets";
import { catalogDimensions, contentBlockItems, imageTreatmentItems } from "@/lib/reference-data";
import { buildCatalogApiBody } from "@/lib/catalog-api";

type Payload = Record<string, any>;
const flat = (payload: Payload): Payload[] => [payload, ...((payload.blocks ?? []) as Payload[]).flatMap(flat)];

describe("content block metrics", () => {
  // Splitting of gallery metric strings is covered by tests/content-block-metrics.test.ts (main).
  it("keeps every authored metric's text in the OPF payload", () => {
    for (const block of contentBlockItems) {
      const doc = buildContentBlockOpfObject(block) as { slides: Payload[] };
      block.opf.slides.forEach((slide, index) => {
        const metrics = flat(doc.slides[index]).filter((payload) => payload.metric !== undefined);
        expect(metrics.length, block.slug).toBe(slide.metrics?.length ?? 0);
        metrics.forEach((payload, i) => {
          const metric = payload.metric;
          const text = typeof metric === "string" ? metric : `${metric.label} ${metric.value}`;
          for (const word of slide.metrics![i].split(/\s+/)) expect(text, block.slug).toContain(word);
        });
      });
    }
  });

  it("gives chart metrics their own row above the chart", () => {
    const block = contentBlockItems.find((item) => item.slug === "financial-snapshot")!;
    const slide = (buildContentBlockOpfObject(block) as { slides: Payload[] }).slides[0];
    expect(slide.composition).toEqual({ mode: "column", weights: [1, 2] });
    expect(slide.blocks[0].blocks.map((payload: Payload) => payload.metric.label)).toEqual([
      "Revenue",
      "Gross margin",
      "Burn",
      "Runway",
    ]);
  });

  it("gives every stacked payload a weight when a chart block also has bullets", () => {
    const block: ContentBlockSnippetInput = {
      ...contentBlockItems.find((item) => item.slug === "financial-snapshot")!,
      slug: "synthetic-chart-bullets-metrics",
    };
    block.opf = {
      ...block.opf,
      slides: [{ ...block.opf.slides[0], bullets: ["Plan beats forecast", "Burn flat"], table: { headers: ["A", "B"], rows: [["1", "2"]] } }],
    };
    const slide = (buildContentBlockOpfObject(block) as { slides: Payload[] }).slides[0];
    expect(slide.blocks.map((payload: Payload) => Object.keys(payload).find((key) => key !== "composition"))).toEqual([
      "list",
      "blocks",
      "chart",
      "table",
    ]);
    expect(slide.composition).toEqual({ mode: "column", weights: [1, 1, 2, 1] });
    expect(validate(buildContentBlockOpfObject(block), { only: ["format"] }).valid).toBe(true);
  });

  it("embeds the narrative it names, so block references resolve with no catalog registered", () => {
    for (const block of contentBlockItems) {
      const doc = buildContentBlockOpfObject(block) as Payload;
      expect(doc.catalogs.default.source, block.slug).toBe("https://www.pptx.gallery");
      expect(doc.catalogs.default.narratives?.[doc.narrative], block.slug).toBeTruthy();
      const lint = validate(doc, { only: ["format", "references", "policy"] });
      expect(lint.findings.filter((d: Payload) => d.path === "/narrative"), block.slug).toEqual([]);
    }
  });
});

describe("image treatment snippets", () => {
  const docs = imageTreatmentItems.map((item) => [item.slug, buildImageTreatmentOpfObject(item) as Payload] as const);

  it("has a recipe for every catalog treatment", () => {
    expect(Object.keys(IMAGE_TREATMENT_RECIPES).sort()).toEqual(imageTreatmentItems.map((item) => item.slug).sort());
  });

  it("is self-contained: every asset reference ships in the document", () => {
    for (const [slug, doc] of docs) {
      const refs = [...JSON.stringify({ ...doc, assets: undefined }).matchAll(/"asset:([\w-]+)"/g)].map((m) => m[1]);
      expect(refs.length, slug).toBeGreaterThan(0);
      for (const id of refs) {
        expect(doc.assets?.[id]?.src, `${slug} asset:${id}`).toMatch(/^data:image\/png;base64,/);
        expect(doc.assets[id].alt, `${slug} asset:${id}`).toBeTruthy();
      }
      expect(Object.keys(doc.assets).sort(), slug).toEqual([...new Set(refs)].sort());
    }
  });

  it("validates and lints clean", () => {
    for (const [slug, doc] of docs) {
      expect(validate(doc, { only: ["format"] }).valid, slug).toBe(true);
      const lint = validate(doc, { only: ["format", "references", "policy"] });
      expect(lint.counts.error, slug).toBe(0);
      expect(lint.counts.warning, `${slug}: ${JSON.stringify(lint.findings)}`).toBe(0);
    }
  });

  it("maps every treatment to a distinct OPF structure", () => {
    const structure = (doc: Payload) =>
      JSON.stringify({ design: doc.design, slide: doc.slides[0], assets: Object.keys(doc.assets) }, (key, value) =>
        typeof value === "string" && ["text", "title"].includes(key) ? "#" : value,
      );
    const shapes = docs.map(([, doc]) => structure(doc));
    expect(new Set(shapes).size).toBe(shapes.length);
  });

  it("carries a CC0 sample image, published byte-for-byte under /samples/", () => {
    expect(sample.license).toBe("CC0-1.0");
    for (const [id, file] of [["hero", "image-treatment-hero.png"], ["cutout", "image-treatment-cutout.png"]] as const) {
      const bytes = Buffer.from(sample[id].src.split(",")[1], "base64");
      expect(readFileSync(`public/samples/${file}`).equals(bytes), file).toBe(true);
    }
  });

  it("serves catalog API snippets with URL-referenced sample images", () => {
    for (const item of imageTreatmentApiItems()) {
      const doc = item.opfSnippet as Payload;
      expect(validate(doc, { only: ["format"] }).valid, item.slug).toBe(true);
      for (const asset of Object.values(doc.assets) as Payload[]) {
        expect(asset.src, item.slug).toMatch(/^https:\/\/opf\.gallery\/samples\/image-treatment-(hero|cutout)\.png$/);
      }
      const { assets: _url, ...rest } = doc;
      const { assets: _inline, ...inline } = buildImageTreatmentOpfObject(item) as Payload;
      expect(rest, item.slug).toEqual(inline);
    }
  });

  it("keeps snippet builders, catalogs and sample images out of client-imported modules", () => {
    const imports = (file: string) => [...readFileSync(file, "utf8").matchAll(/from "(@\/[^"]+)"/g)].map((m) => m[1]);
    // reference-data is imported by client components for catalog data only.
    expect(imports("lib/reference-data.ts").filter((id) => id.startsWith("@/lib/"))).toEqual([]);
    expect(imports("lib/opf-links.ts")).toEqual([]);
    expect(imports("components/catalog-item-actions.tsx")).not.toContain("@/lib/opf-snippets");
    expect(imports("lib/opf-snippets.ts")).not.toContain("@/data/image-treatment-sample.json");
  });

  it("serves block and image-treatment snippets from the catalog API", () => {
    const blocks = buildCatalogApiBody(catalogDimensions.find((d) => d.slug === "blocks")!);
    expect(blocks.items.length).toBe(contentBlockItems.length);
    for (const item of blocks.items as Payload[]) {
      expect(item.opfSnippet, item.slug).toEqual(buildContentBlockOpfObject(item as ContentBlockSnippetInput));
    }
    const images = buildCatalogApiBody(catalogDimensions.find((d) => d.slug === "image-treatments")!);
    for (const item of images.items as Payload[]) expect(item.opfSnippet.assets.hero?.src ?? "https://", item.slug).toMatch(/^https:\/\//);
    expect(JSON.stringify(images).length).toBeLessThan(100_000);
  });

  it("draws the full-bleed photo as an image background on the whole canvas", () => {
    const doc = docs.find(([slug]) => slug === "full-bleed")![1];
    const geometry = composeSlide(doc.slides[0], { width: 1280, height: 720 });
    expect(geometry.backgroundImage?.box).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
    expect(geometry.backgroundImage?.overlay?.opacity).toBe(0.2);
  });

  it("writes every picture setting inside `image`, as core's image-treatments fixture", () => {
    const slide = (slug: string) => docs.find(([id]) => id === slug)![1].slides[0];
    const block = (slug: string) => slide(slug).blocks[0].image;
    expect(slide("duotone").design.background.image.recolor).toEqual({ dark: "accent1", light: "light1" });
    expect(block("side-by-side").placement).toEqual({ edge: "start", size: 0.46 });
    expect(block("masked-shape")).toMatchObject({ shape: "hexagon", aspectRatio: 1.1547, placement: { edge: "end", inset: 57.6 } });
    expect(block("circular-crop")).toMatchObject({ shape: "ellipse", placement: { edge: "start", size: 0.4, inset: 57.6 } });
    expect(block("caption-overlay").overlay).toEqual({ color: "dark1", opacity: 0.75, edge: "bottom", size: 0.25 });
    expect(block("watermark")).toMatchObject({ opacity: 0.1, recolor: "grayscale", fit: "contain" });
    expect(block("rounded-card")).toMatchObject({ shape: { name: "roundedRectangle", adjust: { adj: 0.05 } }, stroke: { color: "accent5", width: 1 } });
    expect(block("device-frame")).toMatchObject({ shape: { name: "roundedRectangle", adjust: { adj: 0.12 } }, stroke: { color: "dark1", width: 12 } });
    const placed = composeSlide(slide("image-strip"), { width: 1280, height: 720 }).items.find((item: Payload) => item.field === "image");
    expect(placed?.image?.box).toEqual({ x: 0, y: 504, width: 1280, height: 216 });
  });
});
