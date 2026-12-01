import { describe, expect, it } from "bun:test";
import {
  extractPaletteFromPixels,
  getFallbackCoverPalette,
  rgbToHex,
} from "./cover-palette";

function makeRgbaBuffer(
  pixels: Array<[number, number, number, number]>,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels.length * 4);
  pixels.forEach(([r, g, b, a], idx) => {
    out[idx * 4] = r;
    out[idx * 4 + 1] = g;
    out[idx * 4 + 2] = b;
    out[idx * 4 + 3] = a;
  });
  return out;
}

function hexToHue(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return h * 60;
}

function hueDistance(a: string, b: string): number {
  const diff = Math.abs(hexToHue(a) - hexToHue(b)) % 360;
  return diff > 180 ? 360 - diff : diff;
}

describe("lib/blog/cover-palette", () => {
  it("extracts distinct dominant and secondary hues from a warm amber + deep teal buffer", () => {
    const pixels: Array<[number, number, number, number]> = [];
    // 60% warm amber
    for (let i = 0; i < 60; i++) pixels.push([217, 119, 6, 255]);
    // 40% deep teal
    for (let i = 0; i < 40; i++) pixels.push([13, 148, 136, 255]);

    const palette = extractPaletteFromPixels(makeRgbaBuffer(pixels));
    expect(palette).not.toBeNull();
    expect(palette?.source).toBe("image");
    expect(palette!.dominant).toMatch(/^#[0-9a-f]{6}$/);
    expect(palette!.secondary).toMatch(/^#[0-9a-f]{6}$/);
    expect(palette!.accent).toMatch(/^#[0-9a-f]{6}$/);
    expect(hueDistance(palette!.dominant, palette!.secondary)).toBeGreaterThanOrEqual(30);
    // Dominant should be warm amber/orange (~25-45 deg)
    expect(hexToHue(palette!.dominant)).toBeGreaterThanOrEqual(15);
    expect(hexToHue(palette!.dominant)).toBeLessThanOrEqual(55);
  });

  it("handles pure monochrome grayscale buffers without NaN", () => {
    const pixels: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 50; i++) pixels.push([120, 120, 120, 255]);
    for (let i = 0; i < 50; i++) pixels.push([175, 175, 175, 255]);

    const palette = extractPaletteFromPixels(makeRgbaBuffer(pixels));
    expect(palette).not.toBeNull();
    expect(palette?.source).toBe("image");
    expect(palette!.dominant).toMatch(/^#[0-9a-f]{6}$/);
    expect(palette!.secondary).toMatch(/^#[0-9a-f]{6}$/);
    expect(palette!.accent).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("ignores transparent and near-black margins to focus on the central crimson subject", () => {
    const pixels: Array<[number, number, number, number]> = [];
    // Transparent margin
    for (let i = 0; i < 40; i++) pixels.push([0, 0, 0, 0]);
    // Pure black margin
    for (let i = 0; i < 40; i++) pixels.push([5, 5, 5, 255]);
    // Near-white margin
    for (let i = 0; i < 20; i++) pixels.push([252, 252, 252, 255]);
    // Central crimson subject
    for (let i = 0; i < 25; i++) pixels.push([210, 38, 60, 255]);

    const palette = extractPaletteFromPixels(makeRgbaBuffer(pixels));
    expect(palette).not.toBeNull();
    const hue = hexToHue(palette!.dominant);
    expect(hue < 25 || hue > 330).toBe(true);
  });

  it("returns null for empty or completely transparent pixel buffers", () => {
    expect(extractPaletteFromPixels(new Uint8ClampedArray(0))).toBeNull();
    expect(
      extractPaletteFromPixels(makeRgbaBuffer([[0, 0, 0, 0], [255, 255, 255, 0]])),
    ).toBeNull();
  });

  it("returns deterministic fallback palettes for all 6 themes and unknown fallback", () => {
    const themes = ["blue", "emerald", "amber", "red", "indigo", "purple"] as const;
    for (const theme of themes) {
      const p = getFallbackCoverPalette(theme);
      expect(p.source).toBe("fallback");
      expect(p.dominant).toMatch(/^#[0-9a-f]{6}$/);
      expect(p.secondary).toMatch(/^#[0-9a-f]{6}$/);
      expect(p.accent).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(getFallbackCoverPalette(undefined)).toEqual(getFallbackCoverPalette("blue"));
    expect(getFallbackCoverPalette("unknown")).toEqual(getFallbackCoverPalette("blue"));
    expect(rgbToHex({ r: 255, g: 0, b: 128 })).toBe("#ff0080");
  });
});
