import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomePage from "@/src/pages/index.astro";
import { renderAstro } from "./helpers/astro";
import { AgentsSection } from "@/components/home/agents-section";
import { TypeSection } from "@/components/home/type-section";
import { ImageTreatmentPreview } from "@/components/image-treatment-preview";
import { buildImageTreatmentOpfObject } from "@/lib/image-treatment-snippets";
import { catalogDimensions, getFontSchemeBySlug, getThemePreview, getThemeBySlug, imageTreatmentItems } from "@/lib/reference-data";
import { previewFontStack } from "@/lib/preview-fonts";
import { gallery } from "@openpresentation/gallery";
import { schemaEntries } from "@openpresentation/opf/schemas";
import charts from "@/data/charts.json";

const html = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);

describe("current Gallery presentation contracts", () => {
  it("teaches the published CLI conversion verb", () => {
    const text = html(createElement(AgentsSection)).replace(/<[^>]*>/g, "");
    expect(text).toContain("opf convert deck.opf.json deck.pptx");
    expect(text).not.toContain("opf export");
  });
  it("shows the actual overlay/card recipe rather than an unexported blur", () => {
    const treatment = imageTreatmentItems.find(item => item.slug === "background-blur")!;
    expect(treatment.name).not.toMatch(/blur/i);
    expect(treatment.description).not.toMatch(/blurred/i);
    const preview = html(createElement(ImageTreatmentPreview, { treatment }));
    expect(preview).not.toMatch(/class="[^"]*\bblur-|filter:\s*blur/);
    const document = buildImageTreatmentOpfObject(treatment) as { slides: { design: unknown }[] };
    expect(document.slides[0].design).toMatchObject({ surface: "card", background: { image: { overlay: { color: "light1", opacity: 0.4 } } } });
  });
  it("uses each of the six named schemes' actual heading/body stacks and weights", () => {
    const markup = html(createElement(TypeSection));
    for (const id of ["aptos", "tenorite", "seaford", "impact", "calibri", "consolas"]) {
      const scheme = getFontSchemeBySlug(id)!;
      expect(markup).toContain(`data-font-scheme="${id}"`);
      for (const role of ["heading", "body"] as const) {
        const stack = previewFontStack(scheme[role === "heading" ? "headingStack" : "bodyStack"]).replaceAll('"', "&quot;");
        const weight = scheme[role === "heading" ? "headingWeight" : "bodyWeight"];
        expect(markup).toContain(`font-family:${stack};font-weight:${weight}`);
      }
    }
    expect(markup).toContain("otherwise Intos");
    expect(markup).not.toContain("system-installed everywhere");
  });
  it("binds every homepage Night mock to its actual dark record palette", async () => {
    const theme = getThemeBySlug("night")!;
    const palette = getThemePreview(theme);
    expect(theme.background).toBe("dark1");
    expect(palette.background).toBe(gallery.colorSchemes[theme.colorScheme as "night"].dark1);
    expect(palette.text).toBe(gallery.colorSchemes[theme.colorScheme as "night"].light1);
    const markup = await renderAstro(HomePage);
    expect(markup).toContain(`--paper:${palette.background};--ink:${palette.text}`);
    expect(markup).not.toContain("Light surface");
  });
  it("links current design fields to actual schema properties", () => {
    const schema = schemaEntries.find(entry => entry.file === "schemas/opf.schema.json")!.schema;
    for (const [slug, field] of [["color-schemes", "colorScheme"], ["font-schemes", "fontScheme"]]) {
      const dimension = catalogDimensions.find(item => item.slug === slug)!;
      expect(dimension.opfSchemaName).toBe(`design.${field}`);
      const pointer = decodeURIComponent(new URL(dimension.opfSchemaUrl).hash.slice(1));
      expect(pointer).toBe(`/$defs/Design/properties/${field}`);
      const resolved = pointer.slice(1).split("/").reduce((value, part) => value[part.replaceAll("~1", "/").replaceAll("~0", "~")], schema as any);
      expect(resolved.oneOf).toBeDefined();
    }
    expect(charts.notes.find(note => note.title === "Preset references")!.detail).toContain("chart.type");
    // No gap list or fidelity claim on the public charts page (no-public-support-status rule).
    expect(charts).not.toHaveProperty("gaps");
  });
});
