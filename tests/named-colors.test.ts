import { describe, expect, it } from "vitest";
import { colorPalettes, getNamedColorSwatches, NAMED_COLOR_NAMES, type ColorPalette } from "@/lib/reference-data";

const base = colorPalettes[0] as ColorPalette;

describe("named colors on scheme pages", () => {
  it("shows all five names for every scheme", () => {
    for (const palette of colorPalettes) {
      const swatches = getNamedColorSwatches(palette);
      expect(swatches.map((s) => s.label)).toEqual([...NAMED_COLOR_NAMES]);
      for (const s of swatches) expect(s.hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("falls back to OPF's defaults when a scheme leaves a name unset", () => {
    const plain = { ...base, good: undefined, bad: undefined, neutral: undefined, highlight: undefined, muted: undefined };
    const byName = Object.fromEntries(getNamedColorSwatches(plain).map((s) => [s.label, s]));
    expect(byName.good).toMatchObject({ takes: "accent5", hex: plain.accent5, explicit: false });
    expect(byName.bad).toMatchObject({ takes: "accent4", hex: plain.accent4, explicit: false });
    expect(byName.neutral).toMatchObject({ takes: "accent6", hex: plain.accent6, explicit: false });
    expect(byName.highlight).toMatchObject({ takes: "accent1", hex: plain.accent1, explicit: false });
    expect(byName.muted).toMatchObject({ takes: "tint of text", explicit: false });
    expect(byName.muted.hex).not.toBe(plain.light1);
  });

  it("uses the scheme's own hex or slot", () => {
    const own = { ...base, good: "#2E7D4F", bad: "accent2" };
    const byName = Object.fromEntries(getNamedColorSwatches(own).map((s) => [s.label, s]));
    expect(byName.good).toMatchObject({ hex: "#2E7D4F", explicit: true });
    expect(byName.bad).toMatchObject({ takes: "accent2", hex: own.accent2, explicit: true });
  });
});
