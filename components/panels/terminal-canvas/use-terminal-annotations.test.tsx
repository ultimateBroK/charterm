import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import {
  isIndicatorDatasetChanged,
  useTerminalAnnotations,
} from "./use-terminal-annotations";
import { DEFAULT_INDICATORS, type IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import { DEFAULT_INDICATOR_PARAMS, type IndicatorParams } from "@/lib/desk/indicator-params";

const ALL_INDICATORS_ON: IndicatorVisibility = {
  sr: true,
  structure: true,
  mtf_dash: true,
  ema: true,
  vwap: true,
  ob: true,
  liq: true,
  htf: true,
  kz: true,
  orb_fvg: true,
  breaks: true,
  pp: true,
  trend_signals: false,
  xau_wave: false,
  asian_sweep: false,
};
import { DEFAULT_TRADE_OVERLAY_CONFIG } from "@/lib/desk/trade-overlays";
import type { Candle } from "@/lib/charts/types";
import type { Mt5PendingOrder, Mt5Position } from "@/lib/mt5/types";
import type { DeskSeriesResponse } from "@/lib/desk";

function AnnotationsTestConsumer({
  candles,
  proprSnapshotCandles,
  positions,
  pendingOrders,
  symbol,
  timeframe,
  indicators = DEFAULT_INDICATORS,
  indicatorParams,
  isReplayActive = false,
  onCapture,
}: {
  candles: Candle[];
  proprSnapshotCandles?: Candle[];
  positions: Mt5Position[];
  pendingOrders?: Mt5PendingOrder[];
  symbol: string;
  timeframe: string;
  indicators?: IndicatorVisibility;
  indicatorParams?: IndicatorParams;
  isReplayActive?: boolean;
  onCapture: (res: ReturnType<typeof useTerminalAnnotations>) => void;
}) {
  const result = useTerminalAnnotations({
    candles,
    proprSnapshotCandles,
    liveCandle: null,
    isReplayActive,
    seriesData: null,
    smcData: null,
    positions,
    pendingOrders,
    history: [],
    symbol,
    timeframe,
    indicators,
    indicatorParams,
    tradeOverlayConfig: DEFAULT_TRADE_OVERLAY_CONFIG,
    locale: "vi",
    isDark: true,
    brokerOffsetHours: 2,
  });
  onCapture(result);
  return <div data-segments={result.combinedSegments.length} />;
}

describe("useTerminalAnnotations", () => {
  it("adds the London sweep box and confirms the plan only after the M5 bar closes", () => {
    const midnight = Date.UTC(2026, 11, 14) / 1000;
    const candles = Array.from({ length: 91 }, (_, i) => ({
      time: midnight + i * 300,
      open: 100,
      high: 105,
      low: i === 90 ? 94 : 95,
      close: i === 90 ? 96 : 100,
      volume: i === 90 ? 200 : 100,
    }));
    for (const replay of [false, true]) {
      renderToString(
        <AnnotationsTestConsumer
          candles={candles}
          positions={[]}
          symbol="XAUUSD"
          timeframe="m5"
          indicators={{ ...DEFAULT_INDICATORS, asian_sweep: true }}
          isReplayActive={replay}
          onCapture={({ combinedMarkers, combinedSegments, chartBoxes }) => {
            expect(chartBoxes.filter(b => b.id.startsWith("asian-range-"))).toHaveLength(1);
            expect(combinedMarkers.filter(m => m.text === "LON BUY")).toHaveLength(replay ? 1 : 0);
            expect(combinedSegments.filter(s => s.id.startsWith("asian-plan-"))).toHaveLength(replay ? 4 : 0);
          }}
        />,
      );
    }
  });

  it("waits for Propr volume on rollover and ignores newer snapshots during replay", () => {
    const midnight = Date.UTC(2026, 11, 14) / 1000;
    const bars = Array.from({ length: 92 }, (_, i) => ({
      time: midnight + i * 300, open: 100, high: 105, low: i === 90 ? 94 : 95,
      close: i === 90 ? 96 : 100, volume: i === 90 ? 2 : 1,
    }));
    for (const [snapshotLength, replay, expected] of [
      [91, false, 0], [92, false, 1], [92, true, 0],
    ] as const) {
      renderToString(
        <AnnotationsTestConsumer
          candles={replay ? bars.slice(0, 90) : bars}
          proprSnapshotCandles={bars.slice(0, snapshotLength)}
          positions={[]}
          symbol="XAUUSD"
          timeframe="m5"
          indicators={{ ...DEFAULT_INDICATORS, asian_sweep: true }}
          isReplayActive={replay}
          onCapture={({ combinedMarkers }) => {
            expect(combinedMarkers.filter(m => m.text === "LON BUY")).toHaveLength(expected);
          }}
        />,
      );
    }
  });

  it("shows the XAU wave plan on the confirmed replay bar and leaves an open live bar alone", () => {
    const midnight = Date.UTC(2025, 0, 6) / 1000;
    const candles = Array.from({ length: 58 }, (_, i) => ({
      time: midnight + i * 900,
      open: 100,
      high: 102,
      low: i === 57 ? 95 : 98,
      close: i === 57 ? 101 : 100,
    }));
    for (const replay of [false, true]) {
      renderToString(
        <AnnotationsTestConsumer
          candles={candles}
          positions={[]}
          symbol="XAUUSD"
          timeframe="m15"
          indicators={{ ...DEFAULT_INDICATORS, xau_wave: true }}
          indicatorParams={{
            ...DEFAULT_INDICATOR_PARAMS,
            xau_wave: { ...DEFAULT_INDICATOR_PARAMS.xau_wave, mode: "classic" },
          }}
          isReplayActive={replay}
          onCapture={({ combinedMarkers, combinedSegments }) => {
            expect(combinedMarkers.filter(m => m.text === "XAU BUY")).toHaveLength(replay ? 1 : 0);
            expect(combinedSegments.filter(s => s.id.startsWith("xau-wave-"))).toHaveLength(replay ? 3 : 0);
          }}
        />,
      );
    }
  });

  it("detects dataset changes immediately across timeframe and symbol switches even with same lastBar time", () => {
    const sharedTopOfHour = 1763308800;
    const h1Candles: Candle[] = [
      { time: sharedTopOfHour - 3600, open: 2900, high: 2910, low: 2895, close: 2905 },
      { time: sharedTopOfHour, open: 2905, high: 2920, low: 2900, close: 2915 },
    ];
    const m15Candles: Candle[] = [
      { time: sharedTopOfHour - 900, open: 2908, high: 2912, low: 2904, close: 2910 },
      { time: sharedTopOfHour, open: 2910, high: 2920, low: 2909, close: 2915 },
    ];

    expect(
      isIndicatorDatasetChanged(
        { symbol: "XAUUSD", timeframe: "h1", candles: h1Candles },
        { symbol: "XAUUSD", timeframe: "m15", candles: m15Candles },
      ),
    ).toBe(true);

    expect(
      isIndicatorDatasetChanged(
        { symbol: "XAUUSD", timeframe: "h1", candles: h1Candles },
        { symbol: "EURUSD", timeframe: "h1", candles: h1Candles },
      ),
    ).toBe(true);

    // Same dataset on intra-bar live tick should not force immediate sync
    expect(
      isIndicatorDatasetChanged(
        { symbol: "XAUUSD", timeframe: "m15", candles: m15Candles },
        {
          symbol: "XAUUSD",
          timeframe: "m15",
          candles: [
            m15Candles[0]!,
            { ...m15Candles[1]!, close: 2916 },
          ],
        },
      ),
    ).toBe(false);
  });

  it("produces open position ray and levels for current timeframe candles", () => {
    const base = Math.floor(Date.now() / 1000) - 7200;
    const candles: Candle[] = [
      { time: base, open: 2900, high: 2910, low: 2895, close: 2905 },
      { time: base + 3600, open: 2905, high: 2925, low: 2902, close: 2920 },
    ];
    const positions: Mt5Position[] = [
      {
        ticket: 888,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.5,
        openPrice: 2908,
        currentPrice: 2920,
        sl: 2895,
        tp: 2945,
        profit: 600,
        swap: 0,
        commission: 0,
        openTime: new Date((base + 4200) * 1000).toISOString(),
      },
    ];

    let captured: ReturnType<typeof useTerminalAnnotations> | null = null;
    renderToString(
      <AnnotationsTestConsumer
        candles={candles}
        positions={positions}
        symbol="XAUUSD"
        timeframe="h1"
        onCapture={(res) => {
          captured = res;
        }}
      />,
    );

    expect(captured).not.toBeNull();
    const ray = captured!.combinedSegments.find((s) => s.id === "pos-ray-888");
    const slRay = captured!.combinedSegments.find((s) => s.id === "pos-sl-888");
    const tpRay = captured!.combinedSegments.find((s) => s.id === "pos-tp-888");
    expect(ray).toBeDefined();
    expect(ray?.extend).toBe("right");
    expect(slRay?.extend).toBe("right");
    expect(slRay?.labelPosition).toBe("right");
    expect(tpRay?.extend).toBe("right");
    expect(tpRay?.labelPosition).toBe("right");
    expect(captured!.combinedLevels.length).toBe(0);
  });

  it("backfills EMA, VWAP, Killzones, and Pivot history across prepended historical candles", () => {
    const startSec = Math.floor(new Date("2026-11-10T00:00:00Z").getTime() / 1000);
    // 5 days of M15 candles (480 bars) so auto pivot anchor resolves to daily
    const fullCandles: Candle[] = Array.from({ length: 480 }, (_, i) => {
      const price = 4000 + Math.sin(i / 12) * 15;
      return {
        time: startSec + i * 900,
        open: price,
        high: price + 4,
        low: price - 4,
        close: price + 1,
        volume: 100,
      };
    });
    // Server seriesData only covers the last 96 candles (day 5)
    const serverStartSec = fullCandles[384]!.time;
    const mockSeriesData = {
      symbol: "XAUUSD",
      label: "Gold",
      timeframe: "m15",
      from: new Date(serverStartSec * 1000).toISOString(),
      to: new Date(fullCandles[479]!.time * 1000).toISOString(),
      source: "gate",
      snapshot: {
        kind: "forex_snapshot",
        symbol: "XAUUSD",
        label: "Gold",
        timeframe: "m15",
        from: "",
        to: "",
        bars: 96,
        last: 4000,
        changePct: 0,
        rangePct: 1,
        volatilityPct: 0.5,
        trend: "sideways",
        decimals: 2,
        cached: false,
      },
      candle: {
        kind: "candlestick",
        id: "desk-XAUUSD-m15",
        data: fullCandles.slice(384),
      },
      indicators: {
        atr: { value: 5, pct: 0.1, overlay: [] },
        pivot: {
          method: "fibonacci",
          anchor: "daily",
          pivot: 4000,
          r1: 4010,
          r2: 4020,
          r3: 4030,
          s1: 3990,
          s2: 3980,
          s3: 3970,
          basis: { high: 4015, low: 3985, close: 4000, period: "prior_day", periodKey: "2026-11-14" },
          history: [
            {
              periodKey: "2026-11-14",
              startTs: serverStartSec * 1000,
              endTs: fullCandles[479]!.time * 1000,
              levels: { pivot: 4000, r1: 4010, r2: 4020, r3: 4030, s1: 3990, s2: 3980, s3: 3970 },
              basis: { high: 4015, low: 3985, close: 4000, fromKey: "2026-11-13" },
            },
          ],
        },
        sr: { supports: [], resistances: [], method: "none", swingLength: 0, levels: [] },
        suite: {
          vwap: { vwap: [{ time: serverStartSec, value: 4000 }], upperBand: [], lowerBand: [] },
          ema: { ema89: [{ time: serverStartSec, value: 4000 }] },
          orderFlow: { sessions: [], vpocs: [], currentSession: null },
          smc: { bullObs: [], bearObs: [], bullBbs: [], bearBbs: [] },
          htf: {},
          killzones: [],
          mtfDashboard: {
            scorePct: 50,
            bullCount: 5,
            bearCount: 5,
            totalCount: 10,
            ratingText: "NEUTRAL",
            ema89Trend: { isAbove: true, emaValue: 4000 },
            timeframes: [],
          },
        },
      },
      fetchedAt: new Date().toISOString(),
    } as unknown as DeskSeriesResponse;

    function FullHistoryConsumer({ onCapture }: { onCapture: (res: ReturnType<typeof useTerminalAnnotations>) => void }) {
      const result = useTerminalAnnotations({
        candles: fullCandles,
        liveCandle: null,
        seriesData: mockSeriesData,
        smcData: null,
        positions: [],
        history: [],
        symbol: "XAUUSD",
        timeframe: "m15",
        indicators: ALL_INDICATORS_ON,
        tradeOverlayConfig: DEFAULT_TRADE_OVERLAY_CONFIG,
        locale: "vi",
        isDark: true,
        brokerOffsetHours: 2,
      });
      onCapture(result);
      return <div />;
    }

    let captured: ReturnType<typeof useTerminalAnnotations> | null = null;
    renderToString(<FullHistoryConsumer onCapture={(res) => { captured = res; }} />);

    expect(captured).not.toBeNull();
    const emaLine = captured!.chartLines.find((l) => l.key === "ema-89");
    expect(emaLine?.data.length).toBe(480);
    expect(emaLine?.data[0]?.time).toBe(startSec);
    expect(emaLine?.lineWidth).toBe(1);

    const vwapLine = captured!.chartLines.find((l) => l.key === "vwap");
    expect(vwapLine?.data.length).toBe(480);

    expect(captured!.chartBands.length).toBe(1);
    expect(captured!.chartBands[0]?.id).toBe("vwap-cloud");

    // Backfilled older killzone boxes from days 1..4
    const kzBoxes = captured!.chartBoxes.filter((b) => b.kind === "session" && b.subKind === "killzone");
    expect(kzBoxes.length).toBeGreaterThan(2);

    // Backfilled older pivot periods beyond the single server period
    const pivotSegs = captured!.combinedSegments.filter((s) => s.id.startsWith("pp-"));
    expect(pivotSegs.length).toBeGreaterThan(11);
  });

  it("exposes liquidity sweep segments, markers, and MT5 SL exposure warnings when liq indicator is active", () => {
    const base = 1710000000;
    const step = 900;
    const sweepCandles: Candle[] = [
      { time: base + step * 0, open: 2012, high: 2016, low: 2008, close: 2010 },
      { time: base + step * 1, open: 2010, high: 2014, low: 2006, close: 2009 },
      { time: base + step * 2, open: 2009, high: 2013, low: 2004, close: 2007 },
      { time: base + step * 3, open: 2007, high: 2010, low: 2001, close: 2004 },
      { time: base + step * 4, open: 2004, high: 2007, low: 1998, close: 2001 },
      // Swing low @ 1990 (with 5 bars on each side)
      { time: base + step * 5, open: 2001, high: 2003, low: 1990, close: 1997 },
      { time: base + step * 6, open: 1997, high: 2004, low: 1995, close: 2002 },
      { time: base + step * 7, open: 2002, high: 2007, low: 1999, close: 2005 },
      { time: base + step * 8, open: 2005, high: 2009, low: 2001, close: 2007 },
      { time: base + step * 9, open: 2007, high: 2011, low: 2003, close: 2009 },
      { time: base + step * 10, open: 2009, high: 2013, low: 2005, close: 2010 },
      { time: base + step * 11, open: 2010, high: 2014, low: 2006, close: 2012 },
    ];
    const positions: Mt5Position[] = [
      {
        ticket: 999,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.2,
        openPrice: 2006,
        sl: 1991,
        tp: 2030,
        currentPrice: 2010,
        profit: 80,
        swap: 0,
        commission: 0,
        openTime: new Date(base * 1000).toISOString(),
      },
    ];

    let captured: ReturnType<typeof useTerminalAnnotations> | null = null;
    renderToString(
      <AnnotationsTestConsumer
        candles={sweepCandles}
        positions={positions}
        symbol="XAUUSD"
        timeframe="m15"
        indicators={{ ...DEFAULT_INDICATORS, liq: true }}
        onCapture={(res) => {
          captured = res;
        }}
      />,
    );

    expect(captured).not.toBeNull();
    expect(captured!.liquiditySweeps?.unsweptSsl.some((p) => p.level === 1990)).toBe(true);
    expect(captured!.combinedSegments.some((s) => s.kind === "liquidity")).toBe(true);
    expect(captured!.slWarnings.length).toBe(1);
    expect(captured!.slWarnings[0]?.ticket).toBe(999);
  });

  it("includes pending limit orders in combinedSegments", () => {
    const base = Math.floor(Date.now() / 1000) - 7200;
    const candles: Candle[] = [
      { time: base, open: 2900, high: 2910, low: 2895, close: 2905 },
      { time: base + 3600, open: 2905, high: 2925, low: 2902, close: 2920 },
    ];
    const pendingOrders: Mt5PendingOrder[] = [
      {
        id: "ord-limit-1",
        symbol: "XAUUSD",
        side: "BUY",
        orderType: "limit",
        volume: 0.5,
        price: 2890,
        sl: 2880,
        tp: 2940,
        createdAt: new Date((base + 1200) * 1000).toISOString(),
      },
    ];

    let captured: ReturnType<typeof useTerminalAnnotations> | null = null;
    renderToString(
      <AnnotationsTestConsumer
        candles={candles}
        positions={[]}
        pendingOrders={pendingOrders}
        symbol="XAUUSD"
        timeframe="h1"
        onCapture={(res) => {
          captured = res;
        }}
      />,
    );

    expect(captured).not.toBeNull();
    expect(captured!.combinedSegments.some((s) => s.id === "limit-ray-ord-limit-1")).toBe(true);
    expect(captured!.combinedSegments.some((s) => s.id === "limit-sl-ord-limit-1")).toBe(true);
    expect(captured!.combinedSegments.some((s) => s.id === "limit-tp-ord-limit-1")).toBe(true);
  });

  it("synthesizes suite.mtfDashboard and suite.htf when backend suite omits them (charterm_server parity)", () => {
    const startSec = 1_760_000_000;
    const candles: Candle[] = Array.from({ length: 120 }, (_, i) => {
      const open = 3600 + i * 0.5;
      const close = open + (i % 3 === 0 ? -0.3 : 0.8);
      return {
        time: startSec + i * 300,
        open,
        high: Math.max(open, close) + 1.2,
        low: Math.min(open, close) - 1.1,
        close,
      };
    });

    const rustLikeSeries = {
      symbol: "XAUUSD",
      label: "Gold / USD",
      timeframe: "m5",
      from: "",
      to: "",
      source: "gate",
      snapshot: {
        kind: "forex_snapshot",
        symbol: "XAUUSD",
        label: "Gold / USD",
        timeframe: "m5",
        from: "",
        to: "",
        bars: candles.length,
        last: candles[candles.length - 1]!.close,
        changePct: 1.2,
        rangePct: 2.0,
        volatilityPct: 0.4,
        trend: "bull",
        decimals: 2,
        cached: false,
      },
      candle: { kind: "candlestick", id: "candle-XAUUSD-m5", data: candles },
      indicators: {
        atr: { value: 2.5, pct: 0.07, overlay: [] },
        pivot: null,
        sr: { supports: [], resistances: [], method: "aio_pattern", swingLength: 0, levels: [] },
        suite: {
          vwap: { vwap: [{ time: startSec, value: 3600 }], upperBand: [], lowerBand: [] },
          ema: { ema89: [{ time: startSec, value: 3600 }] },
        },
      },
      fetchedAt: new Date().toISOString(),
    } as unknown as DeskSeriesResponse;

    let captured: ReturnType<typeof useTerminalAnnotations> | null = null;
    function MtfFallbackConsumer() {
      const res = useTerminalAnnotations({
        candles,
        liveCandle: null,
        seriesData: rustLikeSeries,
        smcData: null,
        positions: [],
        history: [],
        symbol: "XAUUSD",
        timeframe: "m5",
        indicators: { ...DEFAULT_INDICATORS, mtf_dash: true, htf: true },
        tradeOverlayConfig: DEFAULT_TRADE_OVERLAY_CONFIG,
        locale: "vi",
        isDark: false,
      });
      captured = res;
      return <div />;
    }

    renderToString(<MtfFallbackConsumer />);

    expect(captured).not.toBeNull();
    expect(captured!.suite?.mtfDashboard).toBeDefined();
    expect(captured!.suite?.mtfDashboard?.timeframes?.length).toBeGreaterThan(0);
    expect(captured!.suite?.htf).toBeDefined();
  });

  it("produces identical MTF Matrix ratings across m1 and h1 views when canonical mtfAnchors are supplied", () => {
    const startSec = 1_760_000_000;
    const makeSeries = (count: number, stepSec: number, slope: number): Candle[] =>
      Array.from({ length: count }, (_, i) => {
        const open = 3700 + i * slope;
        const close = open + slope;
        return {
          time: startSec + i * stepSec,
          open,
          high: Math.max(open, close) + 1.5,
          low: Math.min(open, close) - 1.5,
          close,
        };
      });

    const mtfAnchors = {
      m1Bars: makeSeries(120, 60, 0.2),
      m5Bars: makeSeries(120, 300, 0.35),
      h1Bars: makeSeries(120, 3600, -1.0),
      h4Bars: makeSeries(80, 14400, -2.0),
      htfBars: makeSeries(60, 86400, -4.0),
    };

    const runFor = (tf: string, chartCandles: Candle[]) => {
      let out: ReturnType<typeof useTerminalAnnotations> | null = null;
      function C() {
        out = useTerminalAnnotations({
          candles: chartCandles,
          liveCandle: null,
          seriesData: null,
          smcData: null,
          positions: [],
          history: [],
          symbol: "XAUUSD",
          timeframe: tf,
          indicators: { ...DEFAULT_INDICATORS, mtf_dash: true },
          tradeOverlayConfig: DEFAULT_TRADE_OVERLAY_CONFIG,
          locale: "vi",
          isDark: false,
          mtfAnchors,
        });
        return <div />;
      }
      renderToString(<C />);
      return out!;
    };

    const res1m = runFor("m1", mtfAnchors.m1Bars);
    const res1h = runFor("h1", mtfAnchors.h1Bars);
    expect(res1m.suite?.mtfDashboard?.bullCount).toBe(res1h.suite?.mtfDashboard?.bullCount);
    expect(res1m.suite?.mtfDashboard?.timeframes).toEqual(res1h.suite?.mtfDashboard?.timeframes);
  });

  it("synchronizes Pivot Points and HTF Levels across m1 and m5 when canonical D1 mtfAnchors.htfBars are supplied", () => {
    const d1Bars: Candle[] = [
      {
        time: Math.floor(Date.UTC(2026, 11, 13, 23, 0, 0) / 1000),
        open: 3650,
        high: 3725,
        low: 3639,
        close: 3704,
      },
      {
        time: Math.floor(Date.UTC(2026, 11, 14, 23, 0, 0) / 1000),
        open: 3704,
        high: 3715,
        low: 3660,
        close: 3697,
      },
    ];

    const m1Candles: Candle[] = [
      {
        time: Math.floor(Date.UTC(2026, 11, 14, 15, 0, 0) / 1000),
        open: 3670,
        high: 3700,
        low: 3650,
        close: 3676,
      },
      {
        time: Math.floor(Date.UTC(2026, 11, 15, 10, 0, 0) / 1000),
        open: 3690,
        high: 3702,
        low: 3685,
        close: 3697,
      },
    ];

    const m5Candles: Candle[] = [
      {
        time: Math.floor(Date.UTC(2026, 11, 13, 23, 5, 0) / 1000),
        open: 3650,
        high: 3725,
        low: 3639,
        close: 3680,
      },
      {
        time: Math.floor(Date.UTC(2026, 11, 14, 21, 55, 0) / 1000),
        open: 3680,
        high: 3710,
        low: 3665,
        close: 3704,
      },
      {
        time: Math.floor(Date.UTC(2026, 11, 15, 10, 0, 0) / 1000),
        open: 3690,
        high: 3702,
        low: 3685,
        close: 3697,
      },
    ];

    const runChart = (tf: string, chartCandles: Candle[]) => {
      let out: ReturnType<typeof useTerminalAnnotations> | null = null;
      function C() {
        out = useTerminalAnnotations({
          candles: chartCandles,
          liveCandle: null,
          seriesData: null,
          smcData: null,
          positions: [],
          history: [],
          symbol: "XAUUSD",
          timeframe: tf,
          indicators: { ...DEFAULT_INDICATORS, pp: true, htf: true },
          tradeOverlayConfig: DEFAULT_TRADE_OVERLAY_CONFIG,
          locale: "vi",
          isDark: true,
          mtfAnchors: { htfBars: d1Bars },
        });
        return <div />;
      }
      renderToString(<C />);
      return out!;
    };

    const resM1 = runChart("m1", m1Candles);
    const resM5 = runChart("m5", m5Candles);

    const ppM1 = resM1.combinedSegments.filter((s) => s.id.startsWith("pp-2026-12-15-")).map((s) => s.y1);
    const ppM5 = resM5.combinedSegments.filter((s) => s.id.startsWith("pp-2026-12-15-")).map((s) => s.y1);

    expect(ppM1.length).toBeGreaterThan(3);
    expect(ppM1).toEqual(ppM5);
    expect(resM1.suite?.htf?.pdh).toBe(3725);
    expect(resM1.suite?.htf?.pdl).toBe(3639);
    expect(resM1.suite?.htf).toEqual(resM5.suite?.htf);
  });
});
