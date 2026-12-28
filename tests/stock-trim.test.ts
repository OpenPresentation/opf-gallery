import { describe, expect, it } from "vitest";
import { trimmer } from "../scripts/stock-trim.mjs";

const trim = trimmer(100, 50);

describe("cutting a drawing at its edge", () => {
  it("leaves a path alone that stays inside", () => {
    const circle = "M10 25a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z";
    expect(trim(circle)).toBe(circle);
  });

  it("cuts a square at one side, and leaves the cut open for its outline", () => {
    const square = "M80 10L120 10L120 40L80 40Z";
    expect(trim(square)).toBe("M100 40L80 40L80 10L100 10Z");
    expect(trim(square, true)).toBe("M100 40L80 40L80 10L100 10");
  });

  it("follows the corner of the drawing, in either direction", () => {
    expect(trim("M80 30L120 30L120 70L80 70Z")).toBe("M80 50L80 30L100 30L100 50Z");
    expect(trim("M80 30L80 70L120 70L120 30Z")).toBe("M100 30L80 30L80 50L100 50Z");
  });

  it("cuts a line into the pieces inside", () => {
    expect(trim("M-10 20L110 20")).toBe("M0 20L100 20");
    expect(trim("M20 40L30 60L40 40")).toBe("M20 40L25 50M35 50L40 40");
  });

  it("fills the drawing for a shape around it and drops one beside it", () => {
    expect(trim("M-10 -10L110 -10L110 60L-10 60Z")).toBe("M0 0L100 0L100 50L0 50Z");
    expect(trim("M-10 -10L110 -10L110 60L-10 60Z", true)).toBe("");
    expect(trim("M200 0L300 0L300 40Z")).toBe("");
  });

  it("cuts half ellipses as curves", () => {
    expect(trim("M80 25A20 10 0 0 1 120 25")).toMatch(/^M80 25C[\d. ]+ 100 15$/);
    expect(trim("M80 25A20 10 0 0 0 120 25")).toMatch(/^M80 25C[\d. ]+ 100 35$/);
  });
});
