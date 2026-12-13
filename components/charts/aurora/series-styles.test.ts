import { describe, expect, it } from "bun:test";
import { getAuroraTheme } from "./theme";
import {
  CHART_APPEARANCE_TEMPLATES,
  resolveChartTheme,
} from "@/lib/desk/chart-appearance";
import {
  CHART_SERIES_STYLES,
  normalizeChartSeriesStyle,
  renderSeriesByStyle,
  resolveLiveMarketCandle,
  toHeikinAshiCandles,
} from "./series-styles";
import type { ChartSeriesStyle, ViewportState } from "./types";

function makeMockCtx() {
  const fills: Array<{ x: number; y: number; w: number; h: number }> = [];
  const strokes: number[] = [];
  const pathOps: string[] = [];

  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineJoin: "miter",
    lineCap: "butt",
    save: () => {},
    restore: () => {},
    beginPath: () => {
      pathOps.push("begin");
    },
    closePath: () => {
      pathOps.push("close");
    },
    rect: () => {},
    clip: () => {},
    moveTo: () => {
      pathOps.push("moveTo");
    },
    lineTo: () => {
      pathOps.push("lineTo");
    },
    arc: () => {
      pathOps.push("arc");
    },
    fillRect: (x: number, y: number, w: number, h: number) => {
      fills.push({ x, y, w, h });
    },
    strokeRect: () => {
      strokes.push(1);
    },
    fill: () => {
      pathOps.push("fill");
    },
    stroke: () => {
      strokes.push(1);
    },
    setLineDash: () => {},
    createLinearGradient: () => ({
      addColorStop: () => {},
    }),
  } as unknown as CanvasRenderingContext2D;

  return { ctx, fills, strokes, pathOps };
}

describe("AuroraChart series styles", () => {
  const baseViewport: ViewportState = {
    logicalRange: { from: 0, to: 10 },
    priceRange: { min: 100, max: 140 },
    targetPriceRange: { min: 100, max: 140 },
    dimensions: {
      width: 800,
      height: 500,
      dpr: 1,
      priceScaleWidth: 65,
      timeScaleHeight: 22,
      plotWidth: 735,
      plotHeight: 478,
    },
    subPanes: [],
  };

  it("exposes all 13 TradingView-parity series styles and normalizes unknown inputs to candles", () => {
    expect(CHART_SERIES_STYLES.length).toBe(13);
    expect(normalizeChartSeriesStyle("heikin_ashi")).toBe("heikin_ashi");
    expect(normalizeChartSeriesStyle("hollow_candles")).toBe("hollow_candles");
    expect(normalizeChartSeriesStyle("unknown_style")).toBe("candles");
    expect(normalizeChartSeriesStyle(undefined)).toBe("candles");
  });

  it("toHeikinAshiCandles computes exact HA open/high/low/close while preserving time and volume", () => {
    const ha = toHeikinAshiCandles([
      { time: 1000, open: 100, high: 112, low: 98, close: 110, volume: 10 },
      { time: 1060, open: 110, high: 120, low: 108, close: 118, volume: 20 },
    ]);
    expect(ha.length).toBe(2);
    expect(ha[0]!.time).toBe(1000);
    expect(ha[0]!.volume).toBe(10);
    expect(ha[0]!.open).toBe(105); // (100+110)/2
    expect(ha[0]!.close).toBe(105); // (100+112+98+110)/4
    expect(ha[0]!.high).toBe(112);
    expect(ha[0]!.low).toBe(98);

    expect(ha[1]!.open).toBe(105); // (105+105)/2
    expect(ha[1]!.close).toBe(114); // (110+120+108+118)/4
    expect(ha[1]!.high).toBe(120);
    expect(ha[1]!.low).toBe(105);
  });

  it("renderSeriesByStyle renders all 11 non-WebGL2 series styles without throwing", () => {
    const theme = getAuroraTheme(true);
    const count = 8;
    const data = new Float32Array(count * 8);
    for (let i = 0; i < count; i++) {
      const o = 110 + i * 2;
      const c = i % 2 === 0 ? o + 3 : o - 2;
      data[i * 8 + 0] = i;
      data[i * 8 + 1] = 1000 + i * 60;
      data[i * 8 + 2] = o;
      data[i * 8 + 3] = Math.max(o, c) + 2;
      data[i * 8 + 4] = Math.min(o, c) - 2;
      data[i * 8 + 5] = c;
      data[i * 8 + 6] = 100;
      data[i * 8 + 7] = c >= o ? 1 : 0;
    }

    const styles: ChartSeriesStyle[] = [
      "bars",
      "hollow_candles",
      "hlc_bars",
      "line",
      "line_markers",
      "step_line",
      "area",
      "hlc_area",
      "baseline",
      "columns",
      "high_low",
    ];

    for (const style of styles) {
      const { ctx, fills, strokes, pathOps } = makeMockCtx();
      renderSeriesByStyle(ctx, style, data, count, baseViewport, theme, 16, 478);
      expect(fills.length + strokes.length + pathOps.length).toBeGreaterThan(0);
    }
  });

  it("synchronizes all 11 2D styles with monochrome_paper and custom canvas themes without invisible white-on-white strokes", () => {
    const monoTheme = resolveChartTheme(
      true,
      CHART_APPEARANCE_TEMPLATES.monochrome_paper.config,
    );
    expect(monoTheme.background).toBe("#ffffff");
    expect(monoTheme.bull).toBe("#ffffff");
    expect(monoTheme.livePriceBull).toBe("#111111");

    const count = 6;
    const data = new Float32Array(count * 8);
    for (let i = 0; i < count; i++) {
      const o = 110 + i * 2;
      const c = i % 2 === 0 ? o + 3 : o - 2;
      data[i * 8 + 0] = i;
      data[i * 8 + 1] = 1000 + i * 60;
      data[i * 8 + 2] = o;
      data[i * 8 + 3] = Math.max(o, c) + 2;
      data[i * 8 + 4] = Math.min(o, c) - 2;
      data[i * 8 + 5] = c;
      data[i * 8 + 6] = 100;
      data[i * 8 + 7] = c >= o ? 1 : 0;
    }

    const trackedStyles: ChartSeriesStyle[] = [
      "bars",
      "hollow_candles",
      "hlc_bars",
      "line",
      "line_markers",
      "step_line",
      "area",
      "hlc_area",
      "baseline",
      "columns",
      "high_low",
    ];

    for (const style of trackedStyles) {
      const usedStrokes: string[] = [];
      const usedFills: string[] = [];
      const ctx = {
        _fillStyle: "",
        _strokeStyle: "",
        get fillStyle() {
          return this._fillStyle;
        },
        set fillStyle(v: string) {
          this._fillStyle = v;
        },
        get strokeStyle() {
          return this._strokeStyle;
        },
        set strokeStyle(v: string) {
          this._strokeStyle = v;
        },
        lineWidth: 1,
        lineJoin: "miter",
        lineCap: "butt",
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        closePath: () => {},
        rect: () => {},
        clip: () => {},
        moveTo: () => {},
        lineTo: () => {},
        arc: () => {},
        fillRect: () => {
          if (typeof ctx._fillStyle === "string") usedFills.push(ctx._fillStyle.toLowerCase());
        },
        strokeRect: () => {
          if (typeof ctx._strokeStyle === "string") usedStrokes.push(ctx._strokeStyle.toLowerCase());
        },
        fill: () => {
          if (typeof ctx._fillStyle === "string") usedFills.push(ctx._fillStyle.toLowerCase());
        },
        stroke: () => {
          if (typeof ctx._strokeStyle === "string") usedStrokes.push(ctx._strokeStyle.toLowerCase());
        },
        setLineDash: () => {},
        createLinearGradient: () => ({ addColorStop: () => {} }),
      } as unknown as CanvasRenderingContext2D;

      renderSeriesByStyle(ctx, style, data, count, baseViewport, monoTheme, 16, 478);

      const nonWhiteDraws = [...usedFills, ...usedStrokes].filter(
        (c) => c !== "#ffffff" && c !== "rgba(255, 255, 255, 0.94)",
      );
      expect(nonWhiteDraws.length).toBeGreaterThan(0);

      // Also verify zoomed-out narrow bars (candleWidth=1) never become invisible white-on-white
      const narrowFills: string[] = [];
      const narrowStrokes: string[] = [];
      const narrowCtx = {
        ...ctx,
        set fillStyle(v: string) {
          ctx._fillStyle = v;
        },
        get fillStyle() {
          return ctx._fillStyle;
        },
        set strokeStyle(v: string) {
          ctx._strokeStyle = v;
        },
        get strokeStyle() {
          return ctx._strokeStyle;
        },
        fillRect: () => {
          if (typeof ctx._fillStyle === "string") narrowFills.push(ctx._fillStyle.toLowerCase());
        },
        strokeRect: () => {
          if (typeof ctx._strokeStyle === "string") narrowStrokes.push(ctx._strokeStyle.toLowerCase());
        },
        fill: () => {
          if (typeof ctx._fillStyle === "string") narrowFills.push(ctx._fillStyle.toLowerCase());
        },
        stroke: () => {
          if (typeof ctx._strokeStyle === "string") narrowStrokes.push(ctx._strokeStyle.toLowerCase());
        },
      } as unknown as CanvasRenderingContext2D;
      renderSeriesByStyle(narrowCtx, style, data, count, baseViewport, monoTheme, 1, 478);
      const narrowVisible = [...narrowFills, ...narrowStrokes].filter(
        (c) => c !== "#ffffff" && c !== "rgba(255, 255, 255, 0.94)",
      );
      expect(narrowVisible.length).toBeGreaterThan(0);
    }
  });

  it("resolveLiveMarketCandle uses real market OHLC instead of synthetic Heikin Ashi close", () => {
    const raw = [
      { time: 1000, open: 100, high: 112, low: 98, close: 110, volume: 10 },
      { time: 1060, open: 110, high: 120, low: 108, close: 118, volume: 20 },
    ];
    const ha = toHeikinAshiCandles(raw);
    const mockBuffer = {
      getCandle: (idx: number) => {
        const c = ha[idx];
        return c ? { time: Number(c.time), open: c.open, high: c.high, low: c.low, close: c.close } : null;
      },
    };
    const resolved = resolveLiveMarketCandle(mockBuffer, ha.length, raw);
    expect(resolved?.close).toBe(118);
    expect(resolved?.close).not.toBe(ha[1]!.close);
  });
});
