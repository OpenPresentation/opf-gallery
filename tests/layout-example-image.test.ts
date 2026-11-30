import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_LUMINANCE, build, luminance } from "../scripts/build-layout-example-image.mjs";

describe("layout example placeholder image", () => {
  it("is the committed output of the generator", () => {
    expect(fs.readFileSync("data/layout-example-image.json", "utf8")).toBe(build().text);
  });

  it("is dark enough for light slide text (WCAG AA, 4.5:1 for #F0F0F0) over every pixel", () => {
    const { lightest } = build();
    expect(lightest).toBeLessThanOrEqual(MAX_LUMINANCE);
    // #F0F0F0 against the lightest pixel of the placeholder.
    const text = luminance(0xf0, 0xf0, 0xf0);
    expect((text + 0.05) / (lightest + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
