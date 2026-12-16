import { describe, expect, it } from "bun:test";
import { DEFAULT_INDICATOR_PARAMS } from "@/lib/desk/indicator-params";
import {
  buildForecastChartOverlays,
  type ForecastResult,
} from "@/lib/desk/forecast-indicator";
import {
  computeThrottleFetchDelay,
  isForecastResultAligned,
} from "@/components/panels/terminal-canvas/use-forecast-indicator";
import { filterPrimitivesForReplay } from "@/components/panels/terminal-canvas/use-bar-replay";

const SAMPLE_RESULT: ForecastResult = {
  success: true,
  ready: true,
  totalBars: 120,
  latestPUp: 0.64,
  latestDirection: "bull",
  series: [
    { index: 118, time: 1700000900, pUp: 0.51, confidence: 0.02, signal: "neutral" },
    { index: 119, time: 1700001800, pUp: 0.64, confidence: 0.28, signal: "bull" },
  ],
  trajectory: {
    anchorIndex: 119,
    anchorTime: 1700001800,
    anchorPrice: 2050,
    analogCount: 24,
    meanSimilarity: 0.78,
    points: [
      { step: 1, time: 1700002700, p25: 2048, p50: 2052, p75: 2055 },
      { step: 2, time: 1700003600, p25: 2047, p50: 2055, p75: 2060 },
    ],
  },
  turningPoints: [
    {
      barIndex: 119,
      time: 1700001800,
      direction: "bull",
      setupKind: "reversal",
      probability: 0.64,
      entry: 2050,
      stop: 2042,
      target: 2066,
      rrRatio: 2.0,
    },
  ],
  metrics: {
    evaluatedBars: 80,
    dirAccuracy: 0.55,
    baselineMomentumAccuracy: 0.50,
    brierScore: 0.247,
    pinballLossMean: 0.86,
    baselineRwPinballLoss: 0.89,
    signalCount: 12,
    signalWinrate: 0.58,
    profitFactor: 1.5,
    maxDrawdownR: 1.8,
    turningPointCount: 5,
    turningPointWinrate: 0.6,
    turningPointExpectancyR: 0.35,
  },
};

describe("buildForecastChartOverlays", () => {
  it("emits only trajectory bands & polylines when displayMode is trajectory", () => {
    const out = buildForecastChartOverlays(
      SAMPLE_RESULT,
      { ...DEFAULT_INDICATOR_PARAMS.forecast, displayMode: "trajectory" },
      true,
    );
    expect(out.bands.some((b) => b.id === "forecast-proj-cone")).toBe(true);
    expect(out.polylines.some((p) => p.id === "forecast-proj-median")).toBe(true);
    expect(out.markers.length).toBe(0);
    expect(out.panes.length).toBe(0);
    expect(out.boxes.length).toBe(0);
  });

  it("emits markers & probability sub-pane when displayMode is signal_pane", () => {
    const out = buildForecastChartOverlays(
      SAMPLE_RESULT,
      { ...DEFAULT_INDICATOR_PARAMS.forecast, displayMode: "signal_pane" },
      true,
    );
    expect(out.markers.length).toBe(1);
    expect(out.markers[0]?.shape).toBe("arrowUp");
    expect(out.panes.length).toBe(1);
    expect(out.panes[0]?.id).toBe("forecast-prob");
    expect(out.panes[0]?.series.length).toBe(1);
    expect(out.panes[0]?.series[0]?.kind).toBe("line");
    expect(out.bands.length).toBe(0);
    expect(out.boxes.length).toBe(0);
  });

  it("emits turning-point boxes & segments when displayMode is structure", () => {
    const out = buildForecastChartOverlays(
      SAMPLE_RESULT,
      { ...DEFAULT_INDICATOR_PARAMS.forecast, displayMode: "structure" },
      true,
    );
    expect(out.boxes.length).toBe(1);
    expect(out.boxes[0]?.kind).toBe("risk_reward");
    expect(out.segments.some((s) => s.id.startsWith("forecast-proj-tp-"))).toBe(true);
    expect(out.bands.length).toBe(0);
    expect(out.panes.length).toBe(0);
  });

  it("emits all 3 layers simultaneously when displayMode is all", () => {
    const out = buildForecastChartOverlays(
      SAMPLE_RESULT,
      { ...DEFAULT_INDICATOR_PARAMS.forecast, displayMode: "all" },
      true,
    );
    expect(out.bands.length).toBe(1);
    expect(out.polylines.length).toBe(1);
    expect(out.markers.length).toBe(1);
    expect(out.panes.length).toBe(1);
    expect(out.boxes.length).toBe(1);
    expect(out.segments.length).toBe(1);
  });

  it("preserves causal forecast-proj-* forward primitives in filterPrimitivesForReplay", () => {
    const overlays = buildForecastChartOverlays(
      SAMPLE_RESULT,
      { ...DEFAULT_INDICATOR_PARAMS.forecast, displayMode: "all" },
      true,
    );

    const filtered = filterPrimitivesForReplay({
      cursorTime: 1700001800,
      boxes: overlays.boxes,
      lines: [],
      segments: [
        ...overlays.segments,
        {
          id: "future-non-forecast",
          t1: 1700002700,
          t2: 1700003600,
          y1: 2050,
          y2: 2055,
          color: "#fff",
        },
      ],
      polylines: overlays.polylines,
      bands: overlays.bands,
      markers: overlays.markers,
      marks: [],
      levels: [],
    });

    expect(filtered.polylines.some((p) => p.id === "forecast-proj-median")).toBe(true);
    expect(filtered.polylines[0]?.points.length).toBe(3);
    expect(filtered.bands[0]?.upperData?.length).toBe(3);
    expect(filtered.segments.some((s) => s.id.startsWith("forecast-proj-tp-"))).toBe(true);
    expect(filtered.segments.some((s) => s.id === "future-non-forecast")).toBe(false);
  });

  it("throttles 250ms live ticks without starving fetches and rejects future/stale replay results", () => {
    expect(
      computeThrottleFetchDelay({
        datasetChanged: true,
        lastFetchAtMs: 1000,
        nowMs: 1050,
        throttleMs: 1000,
      }),
    ).toBe(40);

    // 250ms after previous fetch: schedules remaining 750ms instead of resetting forever
    expect(
      computeThrottleFetchDelay({
        datasetChanged: false,
        lastFetchAtMs: 1000,
        nowMs: 1250,
        throttleMs: 1000,
      }),
    ).toBe(750);

    // Past throttle window: fires immediately (0ms)
    expect(
      computeThrottleFetchDelay({
        datasetChanged: false,
        lastFetchAtMs: 1000,
        nowMs: 2100,
        throttleMs: 1000,
      }),
    ).toBe(0);

    expect(
      isForecastResultAligned(SAMPLE_RESULT, [
        { time: 1700000900, open: 2040, high: 2050, low: 2038, close: 2045 },
      ]),
    ).toBe(false);

    expect(
      isForecastResultAligned(SAMPLE_RESULT, [
        { time: 1700001800, open: 2045, high: 2055, low: 2042, close: 2050 },
      ]),
    ).toBe(true);
  });
});
