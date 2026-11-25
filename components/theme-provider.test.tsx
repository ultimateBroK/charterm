import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  computeThemeTransitionGeometry,
  computeWaveScale,
  resolveTransitionOrigin,
} from "./theme-provider";
import { ThemeToggle } from "@/components/layout/theme-toggle";

describe("Theme transition GPU radial wave", () => {
  it("computes radius covering the farthest viewport corner from click point", () => {
    const g = computeThemeTransitionGeometry({ x: 1400, y: 20 }, 1440, 900);
    expect(g.x).toBe(1400);
    expect(g.y).toBe(20);
    expect(g.endRadius).toBeCloseTo(Math.hypot(1400, 880), 4);
  });

  it("computes scale factor so 256px disc solid core covers entire viewport radius", () => {
    const endRadius = 1650;
    const scale = computeWaveScale(endRadius, 256, 0.82);
    // Effective solid radius after scaling must cover endRadius
    expect((256 / 2) * 0.82 * scale).toBeCloseTo(endRadius, 2);
  });

  it("defaults origin to top-right header area when none provided", () => {
    const g = computeThemeTransitionGeometry(null, 1280, 720);
    expect(g.x).toBe(1244);
    expect(g.y).toBe(24);
    expect(g.endRadius).toBeGreaterThan(1280);
  });

  it("extracts pointer coordinates or falls back to element center on keyboard click", () => {
    expect(
      resolveTransitionOrigin({ event: { clientX: 500, clientY: 120 } }),
    ).toEqual({ x: 500, y: 120 });

    const mockBtn = {
      getBoundingClientRect: () => ({
        left: 100,
        top: 20,
        width: 32,
        height: 32,
      }),
    } as unknown as EventTarget;

    expect(
      resolveTransitionOrigin({
        event: { clientX: 0, clientY: 0, currentTarget: mockBtn },
      }),
    ).toEqual({ x: 116, y: 36 });
  });

  it("renders ThemeToggle cleanly in SSR and uses no clip-path View Transition rules", async () => {
    const html = renderToString(<ThemeToggle />);
    expect(html).toContain("<button");
    expect(html).toContain("<svg");

    const css = await Bun.file("app/globals.css").text();
    expect(css).not.toContain("::view-transition-new(root)");
  });
});
