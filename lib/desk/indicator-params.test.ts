import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  applyMutedVisibility,
  DEFAULT_INDICATOR_PARAMS,
  DEFAULT_PIVOT_LEVELS,
  formatIndicatorParamSummary,
  IND_PARAMS_PREF_KEY,
  isIndicatorParamModified,
  loadIndicatorParams,
  resetIndicatorParam,
  sanitizeIndicatorParams,
  saveIndicatorParams,
} from "./indicator-params";
import { PRESETS } from "./indicator-profiles";
import { computeEmaPack } from "@/lib/forex/indicators/suite/volume/anchored-vwap";
import { buildCleanBands, buildCleanLines, buildCleanSegments } from "./chart-cleaner";

let prevWindow: unknown;
let hadWindow = false;

function installMockStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };
  hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
  prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = { localStorage: mockStorage };
  return store;
}

describe("indicator-params", () => {
  beforeEach(() => {
    installMockStorage();
  });

  afterEach(() => {
    if (hadWindow) {
      (globalThis as Record<string, unknown>).window = prevWindow;
    } else {
      delete (globalThis as Record<string, unknown>).window;
    }
  });

  it("sanitizes invalid or out-of-range values back to safe bounds", () => {
    const out = sanitizeIndicatorParams({
      ema: { period: 9999, lineWidth: 99, color: "not-a-hex" },
      vwap: { anchor: "Invalid", stdevMult: 10, showBands: false, color: "#2962FF" },
      sr: { method: "swing_cluster", swingLength: 50, maxLevels: 1 },
      pp: { method: "camarilla", anchor: "weekly" },
    });

    expect(out.ema.period).toBe(300);
    expect(out.ema.lineWidth).toBe(2.5);
    expect(out.ema.color).toBe("");
    expect(out.vwap.anchor).toBe("Daily");
    expect(out.vwap.stdevMult).toBe(3);
    expect(out.vwap.showBands).toBe(false);
    expect(out.vwap.color).toBe("#2962FF");
    expect(out.sr.method).toBe("swing_cluster");
    expect(out.sr.swingLength).toBe(20);
    expect(out.sr.maxLevels).toBe(3);
    expect(out.pp.method).toBe("camarilla");
    expect(out.pp.anchor).toBe("weekly");
  });

  it("persists and loads IndicatorParams from localStorage", () => {
    expect(loadIndicatorParams()).toEqual(DEFAULT_INDICATOR_PARAMS);

    const next = {
      ...DEFAULT_INDICATOR_PARAMS,
      ema: { ...DEFAULT_INDICATOR_PARAMS.ema, period: 50, lineWidth: 2, color: "#3B82F6" },
    };
    saveIndicatorParams(next);

    const store = (globalThis as { window: { localStorage: { getItem: (k: string) => string | null } } }).window.localStorage;
    expect(store.getItem(IND_PARAMS_PREF_KEY)).not.toBeNull();
    expect(loadIndicatorParams()).toEqual(next);
  });

  it("detects modified params and resets individual indicators cleanly", () => {
    const modified = {
      ...DEFAULT_INDICATOR_PARAMS,
      ema: { ...DEFAULT_INDICATOR_PARAMS.ema, period: 200 },
    };
    expect(isIndicatorParamModified(modified, "ema")).toBe(true);
    expect(isIndicatorParamModified(modified, "vwap")).toBe(false);

    const reset = resetIndicatorParam(modified, "ema");
    expect(isIndicatorParamModified(reset, "ema")).toBe(false);
    expect(reset.ema.period).toBe(89);
  });

  it("applies muted visibility without mutating source IndicatorVisibility", () => {
    const base = { ...PRESETS.pivot_range };
    const effective = applyMutedVisibility(base, { pp: true });
    expect(base.pp).toBe(true);
    expect(effective.pp).toBe(false);
    expect(effective.vwap).toBe(true);
  });

  it("formats concise parameter summaries", () => {
    expect(formatIndicatorParamSummary("ema", DEFAULT_INDICATOR_PARAMS, true)).toBe("89");
    expect(formatIndicatorParamSummary("vwap", DEFAULT_INDICATOR_PARAMS, false)).toBe("D ±1.5σ");
    expect(formatIndicatorParamSummary("pp", DEFAULT_INDICATOR_PARAMS, true)).toBe("Fib · Auto");
  });

  it("computes custom EMA period and respects showBands/color in buildCleanLines", () => {
    const bars = Array.from({ length: 40 }, (_, i) => ({
      time: 1700000000 + i * 300,
      open: 100 + i * 0.5,
      high: 101 + i * 0.5,
      low: 99 + i * 0.5,
      close: 100.5 + i * 0.5,
      volume: 10,
    }));

    const ema21 = computeEmaPack(bars, { period: 21 });
    const ema89 = computeEmaPack(bars, { period: 89 });
    expect(ema21.ema89.length).toBe(40);
    expect(ema21.ema89[39]!.value).not.toBe(ema89.ema89[39]!.value);

    const customParams = {
      ...DEFAULT_INDICATOR_PARAMS,
      ema: {
        ...DEFAULT_INDICATOR_PARAMS.ema,
        period: 21,
        lineWidth: 2,
        lineStyle: "dashed" as const,
        showPriceLine: false,
        color: "#10B981",
      },
      vwap: {
        ...DEFAULT_INDICATOR_PARAMS.vwap,
        anchor: "Daily" as const,
        stdevMult: 1.5,
        showBands: false,
        color: "#F59E0B",
      },
    };

    const lines = buildCleanLines({
      suite: {
        ema: ema21,
        vwap: {
          vwap: bars.map((b) => ({ time: b.time, value: b.close })),
          upperBand: bars.map((b) => ({ time: b.time, value: b.close + 1 })),
          lowerBand: bars.map((b) => ({ time: b.time, value: b.close - 1 })),
        },
        smc: { bullObs: [], bearObs: [], bullBbs: [], bearBbs: [] },
        htf: { pdh: 0, pdl: 0, d2High: 0, d2Low: 0, pwh: 0, pwl: 0 },
        killzones: [],
        mtfDashboard: {
          htfBias: "neutral",
          ltfBias: "neutral",
          confluence: "0/0",
          bullCount: 0,
          totalTfs: 0,
          scales: [],
        },
      } as never,
      indicators: { ...PRESETS.clean, ema: true, vwap: true },
      candles: bars,
      isDark: true,
      indicatorParams: customParams,
    });

    const emaLine = lines.find((l) => l.key === "ema-21");
    expect(emaLine).toBeDefined();
    expect(emaLine?.color).toBe("#10B981");
    expect(emaLine?.lineWidth).toBe(2);
    expect(emaLine?.lineStyle).toBe(2);
    expect(emaLine?.lastValueVisible).toBe(false);

    const vwapLine = lines.find((l) => l.key === "vwap");
    expect(vwapLine?.color).toBe("#F59E0B");
    expect(lines.some((l) => l.key === "vwap-upper")).toBe(false);
    expect(lines.some((l) => l.key === "vwap-lower")).toBe(false);
  });

  it("filters specific Pivot lines (P, R1..R5, S1..S5), dividers, and prices in buildCleanSegments", () => {
    const bars = Array.from({ length: 20 }, (_, i) => ({
      time: 1700000000 + i * 300,
      open: 100,
      high: 105,
      low: 95,
      close: 102,
      volume: 10,
    }));

    const pivot = {
      history: [
        {
          periodKey: "2023-11-14",
          startTs: bars[0]!.time,
          endTs: bars[9]!.time,
          levels: {
            pivot: 100,
            r1: 103,
            r2: 106,
            r3: 109,
            s1: 97,
            s2: 94,
            s3: 91,
          },
        },
        {
          periodKey: "2023-11-15",
          startTs: bars[10]!.time,
          endTs: bars[19]!.time,
          levels: {
            pivot: 101,
            r1: 104,
            r2: 107,
            r3: 110,
            s1: 98,
            s2: 95,
            s3: 92,
          },
        },
      ],
    };

    const customParams = {
      ...DEFAULT_INDICATOR_PARAMS,
      pp: {
        ...DEFAULT_INDICATOR_PARAMS.pp,
        levels: {
          ...DEFAULT_PIVOT_LEVELS,
          R3: false,
          S3: false,
          P: false,
        },
        showHistory: false,
        showDividers: false,
        showPrices: false,
        lineStyle: "dashed" as const,
        lineWidth: 1.5,
      },
    };

    const segs = buildCleanSegments({
      pivot,
      indicators: { ...PRESETS.clean, pp: true },
      candles: bars,
      currentPrice: 102,
      decimals: 2,
      isDark: true,
      indicatorParams: customParams,
    });

    // Only current period (2023-11-15), without P, R3, S3, and without vertical divider
    expect(segs.some((s) => s.id.includes("2023-11-14"))).toBe(false);
    expect(segs.some((s) => s.id.endsWith("-sep"))).toBe(false);
    expect(segs.some((s) => s.id.endsWith("-P"))).toBe(false);
    expect(segs.some((s) => s.id.endsWith("-R3"))).toBe(false);
    expect(segs.some((s) => s.id.endsWith("-S3"))).toBe(false);

    const r1 = segs.find((s) => s.id === "pp-2023-11-15-R1");
    expect(r1).toBeDefined();
    expect(r1?.lineStyle).toBe("dashed");
    expect(r1?.lineWidth).toBe(1.5);
    expect(r1?.label).toBe("R1");
  });

  it("supports VWAP outer band #2 and cloud visibility toggle", () => {
    const bars = Array.from({ length: 10 }, (_, i) => ({
      time: 1700000000 + i * 300,
      open: 100,
      high: 102,
      low: 98,
      close: 100,
      volume: 10,
    }));

    const paramsWithBand2NoCloud = {
      ...DEFAULT_INDICATOR_PARAMS,
      vwap: {
        ...DEFAULT_INDICATOR_PARAMS.vwap,
        showBand2: true,
        stdevMult2: 3.0,
        showCloud: false,
      },
    };

    const lines = buildCleanLines({
      suite: {
        ema: { ema89: [] },
        vwap: {
          vwap: bars.map((b) => ({ time: b.time, value: 100 })),
          upperBand: bars.map((b) => ({ time: b.time, value: 101.5 })),
          lowerBand: bars.map((b) => ({ time: b.time, value: 98.5 })),
        },
      } as never,
      indicators: { ...PRESETS.clean, vwap: true },
      candles: bars,
      isDark: true,
      indicatorParams: paramsWithBand2NoCloud,
    });

    const upper2 = lines.find((l) => l.key === "vwap-upper-2");
    const lower2 = lines.find((l) => l.key === "vwap-lower-2");
    expect(upper2?.data[0]?.value).toBe(103);
    expect(lower2?.data[0]?.value).toBe(97);

    const bandsOff = buildCleanBands({
      lines,
      indicators: { ...PRESETS.clean, vwap: true },
      isDark: true,
      indicatorParams: paramsWithBand2NoCloud,
    });
    expect(bandsOff).toEqual([]);
  });

  it("sanitizes and summarizes trend_signals parameters cleanly", () => {
    const out = sanitizeIndicatorParams({
      trend_signals: {
        engine: "supertrend",
        sensitivity: 99,
        atrLen: 0,
        enableBe: true,
      },
    });
    expect(out.trend_signals.engine).toBe("supertrend");
    expect(out.trend_signals.sensitivity).toBe(10);
    expect(out.trend_signals.atrLen).toBe(1);
    expect(out.trend_signals.enableBe).toBe(true);
    expect(formatIndicatorParamSummary("trend_signals", out, true)).toBe("ST · 10.0x");
  });
});
