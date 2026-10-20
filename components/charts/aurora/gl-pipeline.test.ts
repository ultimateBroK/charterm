import { describe, expect, it } from "bun:test";
import { parseColorToVec4 } from "./gl-pipeline";

describe("parseColorToVec4", () => {
  it("parses 6-digit hex color", () => {
    const [r, g, b, a] = parseColorToVec4("#22c55e");
    expect(r).toBeCloseTo(0.1333, 3);
    expect(g).toBeCloseTo(0.7725, 3);
    expect(b).toBeCloseTo(0.3686, 3);
    expect(a).toBe(1.0);
  });

  it("parses 3-digit hex color", () => {
    const [r, g, b, a] = parseColorToVec4("#fff");
    expect(r).toBe(1.0);
    expect(g).toBe(1.0);
    expect(b).toBe(1.0);
    expect(a).toBe(1.0);
  });

  it("parses rgba string", () => {
    const [r, g, b, a] = parseColorToVec4("rgba(239, 68, 68, 0.75)");
    expect(r).toBeCloseTo(0.9372, 3);
    expect(g).toBeCloseTo(0.2666, 3);
    expect(b).toBeCloseTo(0.2666, 3);
    expect(a).toBeCloseTo(0.75, 2);
  });
});
