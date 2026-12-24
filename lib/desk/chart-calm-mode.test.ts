import { describe, expect, it } from "bun:test";
import {
  DEFAULT_CALM_MODE,
  buildCalmDecisionSummary,
  buildMutedMapForLens,
  sanitizeCalmMode,
} from "./chart-calm-mode";
import { DEFAULT_INDICATORS } from "./indicator-profiles";

describe("chart-calm-mode", () => {
  it("sanitizes partial calm mode payloads with defaults", () => {
    const out = sanitizeCalmMode({ proximityFocus: false, focusLens: "levels" });
    expect(out.proximityFocus).toBe(false);
    expect(out.focusLens).toBe("levels");
    expect(out.compactLegend).toBe(DEFAULT_CALM_MODE.compactLegend);
    expect(out.alignLabelsRight).toBe(true);
  });

  it("builds non-destructive muted maps for quick focus lenses", () => {
    const active = {
      ...DEFAULT_INDICATORS,
      htf: true,
      pp: true,
      ema: true,
      mtf_dash: true,
      breaks: true,
      kz: true,
    };

    const trendMuted = buildMutedMapForLens("trend", active, {});
    expect(trendMuted.ema).toBeUndefined();
    expect(trendMuted.htf).toBeUndefined();
    expect(trendMuted.mtf_dash).toBeUndefined();
    expect(trendMuted.pp).toBe(true);
    expect(trendMuted.breaks).toBe(true);
    expect(trendMuted.kz).toBe(true);

    const levelsMuted = buildMutedMapForLens("levels", active, trendMuted);
    expect(levelsMuted.htf).toBeUndefined();
    expect(levelsMuted.pp).toBeUndefined();
    expect(levelsMuted.ema).toBe(true);
    expect(levelsMuted.mtf_dash).toBe(true);

    const balancedMuted = buildMutedMapForLens("balanced", active, levelsMuted);
    expect(Object.keys(balancedMuted).length).toBe(0);

    const nakedMuted = buildMutedMapForLens("naked", active, {});
    expect(nakedMuted.htf).toBe(true);
    expect(nakedMuted.pp).toBe(true);
    expect(nakedMuted.ema).toBe(true);
  });

  it("computes nearest support, nearest resistance, EMA stance, and MTF ratio from live values", () => {
    const summary = buildCalmDecisionSummary({
      currentPrice: 3655.69,
      decimals: 2,
      emaPeriod: 89,
      emaValue: 3622.4,
      showEma: true,
      showHtf: true,
      showPivot: true,
      htf: { pdh: 3627.5, pdl: 3566.5, pwl: 3612.8 },
      pivotLevels: { pivot: 3672.95, r1: 3724.14, s1: 3621.76, s2: 3590.14 },
      mtfDashboard: { bullCount: 2, totalCount: 3 },
    });

    expect(summary).not.toBeNull();
    expect(summary!.aboveEma).toBe(true);
    expect(summary!.nearestSupport?.label).toBe("PDH");
    expect(summary!.nearestSupport?.price).toBe(3627.5);
    expect(summary!.nearestResistance?.label).toBe("P");
    expect(summary!.nearestResistance?.price).toBe(3672.95);
    expect(summary!.mtfBullCount).toBe(2);
    expect(summary!.mtfTotalCount).toBe(3);
  });
});
