import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ColorAccentSlot } from "@openpresentation/opf/composition";
import { ThemeVariants } from "@/components/theme-variants";
import { colorPalettes } from "@/lib/reference-data";
import { variantBackground, variantColors, variantJson, type ThemeVariant } from "@/lib/theme-variants";

const scheme = colorPalettes.find((palette) => palette.id === "cool-horizon")!;
const alt: ColorAccentSlot[] = ["accent6", "accent5", "accent4", "accent1", "accent3", "accent2"];
const variants: ThemeVariant[] = [
  { id: "light", name: "Light", variant: "light1" },
  { id: "accent", name: "Accent ground", variant: "accent1" },
  { id: "dark-alt", name: "Dark alt", variant: { background: "dark1", accents: alt } },
];

// Theme variants (gallery 4.0.0, OPF core 0.23.0): maps over the theme's one color scheme.
describe("theme variants", () => {
  it("reads a variant's colors off the one scheme: dark swaps text and background, an alt reorders the accents", () => {
    const light = variantColors("light1", scheme);
    expect(light).toMatchObject({ background: scheme.light1, text: scheme.dark1 });
    expect(light.accents).toEqual([scheme.accent1, scheme.accent2, scheme.accent3, scheme.accent4, scheme.accent5, scheme.accent6]);
    const dark = variantColors({ background: "dark1", accents: alt }, scheme);
    expect(dark).toMatchObject({ background: scheme.dark1, text: scheme.light1 });
    expect(dark.accents[0]).toBe(scheme.accent6);
    expect(variantColors("dark2", scheme).background).toBe(scheme.dark2);
    // surface is bg2 of core's color map: the other slot of the pair; dark2 maps to itself, light2 to light1 (OPF 0.39.1), so cards show on it
    expect(light.surface).toBe(scheme.light2);
    expect(dark.surface).toBe(scheme.dark2);
    expect(variantColors("light2", scheme).surface).toBe(scheme.light1);
    expect(variantColors("dark2", scheme).surface).toBe(scheme.dark2);
    expect(variantBackground({ background: "light2", accents: alt })).toBe("light2");
  });

  it("writes the value a document puts in design.variant", () => {
    expect(JSON.parse(variantJson("dark1"))).toEqual({ design: { variant: "dark1" } });
    expect(JSON.parse(variantJson({ background: "dark1", accents: alt })).design.variant.accents).toEqual(alt);
  });

  it("lists each variant with its value including accent backgrounds", () => {
    const html = renderToStaticMarkup(createElement(ThemeVariants, { themeName: "Classic", variants, scheme }));
    expect(html).toContain("Variants");
    expect(html).toContain("Dark alt");
    expect(html).toContain("design.variant");
    expect(html).toContain("the theme&#x27;s color scheme");
    expect(html).toContain("Accent ground");
    expect(html).toMatch(/&quot;variant&quot;: &quot;accent1&quot;/);
    expect(html).toMatch(/&quot;background&quot;: &quot;dark1&quot;/);
  });

  it("llms.txt describes design.variant, tone and the removed dark theme", async () => {
    const { GET } = await import("@/src/pages/llms.txt");
    const text = await GET().text();
    expect(text).toContain("`design.variant`");
    expect(text).toContain("`tone`");
    expect(text).toContain("the retired `dark` theme");
    expect(text).toContain("or any of `accent1` through `accent6` as the background slot");
    expect(text).not.toMatch(/pins (an earlier )?core/);
  });

  it("renders nothing for a theme that lists no variants", () => {
    expect(renderToStaticMarkup(createElement(ThemeVariants, { themeName: "Classic", variants: undefined, scheme }))).toBe("");
    expect(renderToStaticMarkup(createElement(ThemeVariants, { themeName: "Classic", variants: [], scheme }))).toBe("");
  });
});

// The same maps as core's resolveColorRoles, so the swatches on the theme pages cannot drift from the engines.
describe("theme variants against the installed core", () => {
  const slots = [
    "light1", "light2", "dark1", "dark2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6",
  ] as const;
  it("matches resolveColorRoles for every background slot and for an accent order", async () => {
    const { resolveColorRoles } = await import("@openpresentation/opf/composition");
    for (const background of slots) {
      const roles = resolveColorRoles({ ...scheme }, { variant: background });
      expect(variantColors(background, scheme), background).toMatchObject({ background: roles.background, text: roles.text, surface: roles.surface });
    }
    const ordered = resolveColorRoles({ ...scheme }, { variant: { background: "dark1", accents: alt } });
    expect(variantColors({ background: "dark1", accents: alt }, scheme).accents).toEqual(ordered.accents);
  });

  it("is the value that every gallery theme variant carries, and normalizes under core", async () => {
    const { gallery } = await import("@openpresentation/gallery");
    const { isColorVariant, normalizeColorVariant } = await import("@openpresentation/opf/composition");
    const themes = Object.entries(gallery.themes);
    expect(themes.some(([id]) => id === "dark")).toBe(false);
    for (const [id, theme] of themes) {
      for (const variant of (theme as { variants?: ThemeVariant[] }).variants ?? []) {
        expect(isColorVariant(variant.variant), `${id}.${variant.id}`).toBe(true);
        expect(slots, `${id}.${variant.id}`).toContain(normalizeColorVariant(variant.variant)!.background);
      }
    }
  });
});
