import { describe, expect, it } from "bun:test";
import {
  CHART_APPEARANCE_TEMPLATES,
  DEFAULT_CHART_APPEARANCE,
  applyChartAppearanceTemplate,
  detectChartAppearanceTemplate,
  resolveChartTheme,
  type ChartAppearanceConfig,
} from "@/lib/desk/chart-appearance";
import {
  getAuroraTheme,
  getContrastTextColor,
} from "@auroragl/core";
import {
  buildCleanBoxes,
  buildCleanLines,
  buildCleanSegments,
} from "@/lib/desk/chart-cleaner";
import { type IndicatorVisibility } from "@/lib/desk/indicator-profiles";

const ALL_INDICATORS_ON: IndicatorVisibility = {
  sr: false,
  structure: false,
  mtf_dash: true,
  ema: true,
  vwap: true,
  ob: true,
  liq: true,
  htf: true,
  kz: true,
  orb_fvg: false,
  breaks: true,
  pp: true,
  trend_signals: false,
  xau_wave: false,
  asian_sweep: false,
};

describe("chart-appearance templates, theme resolution, and contrast guards", () => {
  it("resolves default template identically to base dark/light AuroraTheme", () => {
    const darkBase = getAuroraTheme(true);
    const darkResolved = resolveChartTheme(true, DEFAULT_CHART_APPEARANCE);

    expect(darkResolved.isDark).toBe(true);
    expect(darkResolved.background).toBe(darkBase.background);
    expect(darkResolved.bull).toBe(darkBase.bull);
    expect(darkResolved.bear).toBe(darkBase.bear);
    expect(darkResolved.borderWidth).toBe(0);
    expect(darkResolved.showGrid).toBe(true);

    const lightBase = getAuroraTheme(false);
    const lightResolved = resolveChartTheme(false, DEFAULT_CHART_APPEARANCE);
    expect(lightResolved.isDark).toBe(false);
    expect(lightResolved.background).toBe(lightBase.background);
    expect(lightResolved.bull).toBe(lightBase.bull);
    expect(lightResolved.bear).toBe(lightBase.bear);
  });

  it("resolves monochrome_paper template with white hollow bull, solid black bear, and contrast-safe live price color even in app dark mode", () => {
    const monoConfig = CHART_APPEARANCE_TEMPLATES.monochrome_paper.config;
    const resolved = resolveChartTheme(true, monoConfig);

    expect(resolved.isDark).toBe(false);
    expect(resolved.background).toBe("#ffffff");
    expect(resolved.scaleBackground).toBe("#ffffff");
    expect(resolved.text).toBe("#131722");
    expect(resolved.textMuted).toBe("#475569");
    expect(resolved.scaleText).toBe("#131722");
    expect(resolved.bull).toBe("#ffffff");
    expect(resolved.bullBorder).toBe("#111111");
    expect(resolved.bullWick).toBe("#111111");
    expect(resolved.bear).toBe("#111111");
    expect(resolved.bearBorder).toBe("#111111");
    expect(resolved.bearWick).toBe("#111111");
    expect(resolved.borderWidth).toBe(1.0);
    // White-on-white bull color must fall back to dark outline for the live price line & badge
    expect(resolved.livePriceBull).toBe("#111111");
    expect(resolved.livePriceBear).toBe("#111111");
    expect(getContrastTextColor(resolved.livePriceBull!)).toBe("#ffffff");
  });

  it("propagates showGrid: false to AuroraTheme and preserves it when switching templates", () => {
    const gridOff: ChartAppearanceConfig = {
      ...DEFAULT_CHART_APPEARANCE,
      showGrid: false,
    };
    const resolved = resolveChartTheme(true, gridOff);
    expect(resolved.showGrid).toBe(false);

    const switched = applyChartAppearanceTemplate(gridOff, "monochrome_paper");
    expect(switched.template).toBe("monochrome_paper");
    expect(switched.showGrid).toBe(false);
    expect(switched.background).toBe("#ffffff");
  });

  it("detects custom template on manual color edits and switches back when matching a built-in template", () => {
    const custom: ChartAppearanceConfig = {
      ...DEFAULT_CHART_APPEARANCE,
      bullColor: "#22d3ee",
    };
    expect(detectChartAppearanceTemplate(custom)).toBe("custom");
    expect(detectChartAppearanceTemplate(CHART_APPEARANCE_TEMPLATES.monochrome_paper.config)).toBe(
      "monochrome_paper",
    );
    expect(detectChartAppearanceTemplate(DEFAULT_CHART_APPEARANCE)).toBe("default");
  });

  it("picks high-contrast text colors for light and dark price badges", () => {
    expect(getContrastTextColor("#ffffff")).toBe("#0f172a");
    expect(getContrastTextColor("#e2e8f0")).toBe("#0f172a");
    expect(getContrastTextColor("#111111")).toBe("#ffffff");
    expect(getContrastTextColor("#00d67d")).toBe("#ffffff");
  });

  it("produces high-contrast TradingView-style indicator palettes when isDark is false", () => {
    const t0 = 1700000000;
    const candles = [
      { time: t0, open: 100, high: 105, low: 98, close: 103 },
      { time: t0 + 900, open: 103, high: 108, low: 101, close: 106 },
    ];
    const boxes = buildCleanBoxes({
      isDark: false,
      indicators: ALL_INDICATORS_ON,
      candles,
      currentPrice: 105,
      locale: "en",
      timeframe: "m15",
      suite: {
        smc: {
          bullObs: [{ top: 102, bottom: 99, startTime: t0, endTime: t0 + 900, mitigated: false, isBreaker: false, displacement: true, hasFvg: true }],
          bearObs: [{ top: 112, bottom: 109, startTime: t0, endTime: t0 + 900, mitigated: false, isBreaker: false, displacement: true, hasFvg: true }],
          bullBbs: [{ top: 98, bottom: 95, startTime: t0, endTime: t0 + 900, mitigated: false, isBreaker: true, displacement: true }],
          bearBbs: [{ top: 115, bottom: 113, startTime: t0, endTime: t0 + 900, mitigated: false, isBreaker: true, displacement: true }],
        },
        killzones: [
          { name: "London", high: 108, low: 98, startTime: t0, endTime: t0 + 900, range: 10 },
        ],
      } as any,
    });

    const bullOb = boxes.find((b) => b.id === "smc-bull-ob-0")!;
    const bearOb = boxes.find((b) => b.id === "smc-bear-ob-0")!;
    const bullBb = boxes.find((b) => b.id === "smc-bull-bb-0")!;
    const bearBb = boxes.find((b) => b.id === "smc-bear-bb-0")!;
    const kz = boxes.find((b) => b.subKind === "killzone")!;

    expect(bullOb.color).toBe("rgba(13, 148, 136, 0.20)");
    expect(bullOb.labelColor).toBe("#065F46");
    expect(bullOb.labelBgColor).toBe("rgba(255, 255, 255, 0.82)");

    expect(bearOb.color).toBe("rgba(225, 29, 72, 0.20)");
    expect(bearOb.labelColor).toBe("#881337");

    expect(bullBb.color).toBe("rgba(59, 130, 246, 0.16)");
    expect(bullBb.labelColor).toBe("#1E40AF");

    expect(bearBb.color).toBe("rgba(217, 119, 6, 0.18)");
    expect(bearBb.labelColor).toBe("#92400E");

    expect(kz.labelColor).toBe("#B91C1C");
    expect(kz.labelBgColor).toBe("rgba(255, 255, 255, 0.84)");

    const lines = buildCleanLines({
      isDark: false,
      indicators: ALL_INDICATORS_ON,
      candles,
      suite: {
        ema: {
          ema89: [
            { time: t0, value: 101 },
            { time: t0 + 900, value: 102 },
          ],
        },
      } as any,
    });
    const ema = lines.find((l) => l.key === "ema-89")!;
    expect(ema.color).toBe("#EF4444");

    const segments = buildCleanSegments({
      isDark: false,
      indicators: ALL_INDICATORS_ON,
      candles,
      currentPrice: 105,
      pivot: {
        pivot: 105,
        r1: 110,
        s1: 100,
      },
    });
    const pSeg = segments.find((s) => s.id.endsWith("-P"))!;
    const r1Seg = segments.find((s) => s.id.endsWith("-R1"))!;
    const s1Seg = segments.find((s) => s.id.endsWith("-S1"))!;
    expect(pSeg.color).toBe("#EA580C");
    expect(r1Seg.color).toBe("#2563EB");
    expect(s1Seg.color).toBe("#DC2626");
    expect(pSeg.labelBgColor).toBe("rgba(255, 255, 255, 0.88)");
  });

  it("propagates textScale (compact / standard / large) to AuroraTheme and preserves it across template switches", () => {
    const compact = resolveChartTheme(true, { ...DEFAULT_CHART_APPEARANCE, textScale: "compact" });
    const standard = resolveChartTheme(true, { ...DEFAULT_CHART_APPEARANCE, textScale: "standard" });
    const large = resolveChartTheme(true, { ...DEFAULT_CHART_APPEARANCE, textScale: "large" });

    expect(compact.textScale).toBe(1.0);
    expect(standard.textScale).toBe(1.09);
    expect(large.textScale).toBe(1.18);

    const switched = applyChartAppearanceTemplate(
      { ...DEFAULT_CHART_APPEARANCE, textScale: "large" },
      "monochrome_paper",
    );
    expect(switched.textScale).toBe("large");

    const overridden = resolveChartTheme(true, DEFAULT_CHART_APPEARANCE, "compact");
    expect(overridden.textScale).toBe(1.0);
    const overriddenLarge = resolveChartTheme(true, DEFAULT_CHART_APPEARANCE, "large");
    expect(overriddenLarge.textScale).toBe(1.18);
  });
});
