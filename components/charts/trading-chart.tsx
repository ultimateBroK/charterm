"use client";

import { useCallback, useEffect, useRef, useState, lazy, Suspense, memo } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type Logical,
  type LogicalRange,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { RotateCcwIcon } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BoxPrimitive } from "./box-primitive";
import { CandleAnimator } from "./aurora/candle-animator";
const LazyAuroraChart = lazy(() =>
  import("./aurora-chart").then((m) => ({ default: m.AuroraChart }))
);

export const AuroraChart = (props: TradingChartProps) => (
  <Suspense
    fallback={
      <div className="w-full h-full flex items-center justify-center bg-background text-xs text-muted-foreground animate-pulse">
        Đang khởi tạo WebGL Chart...
      </div>
    }
  >
    <LazyAuroraChart {...props} />
  </Suspense>
);

export type TradingCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type TradingLevel = {
  price: number;
  title: string;
  color: string;
  dashed?: boolean;
};

export type TradingLine = {
  key: string;
  color: string;
  data: Array<{ time: number; value: number }>;
  lineWidth?: number;
  lineStyle?: number;
  priceLineVisible?: boolean;
  lastValueVisible?: boolean;
  autoscale?: boolean;
};

/** Sub-pane series (volatility, e.g. ATR) */
export type TradingPaneSeries = {
  key: string;
  color: string;
  data: Array<{ time: number; value: number; color?: string }>;
  lineWidth?: number;
  kind?: "line" | "histogram";
  lastValueVisible?: boolean;
};

export type TradingPaneRef = {
  value: number;
  color: string;
  title?: string;
  dashed?: boolean;
};

export type TradingPane = {
  id: string;
  label?: string;
  /** Relative stretch vs main pane (default 1; main uses ~3) */
  stretch?: number;
  series: TradingPaneSeries[];
  refs?: TradingPaneRef[];
};

export type TradingMarker = {
  time: number;
  position: "aboveBar" | "belowBar" | "inBar";
  color: string;
  shape: "circle" | "square" | "arrowUp" | "arrowDown";
  text?: string;
  price?: number;
};

export type TradingBox = {
  id: string;
  top: number;
  bottom: number;
  startBarIndex?: number;
  endBarIndex?: number;
  startTime?: number;
  endTime?: number;
  color: string;
  borderColor?: string;
  borderStyle?: "solid" | "dashed" | "dotted";
  borderWidth?: number;
  label?: string;
  labelAlign?:
    | "top-left"
    | "top-center"
    | "top-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right"
    | "center";
  labelColor?: string;
  labelBgColor?: string;
  extendRight?: boolean;
  extendLeft?: boolean;
  /** Dashed border (breaker / swept states) */
  dashed?: boolean;
  /** Dashed midline across the box, e.g. FVG Consequent Encroachment (50%) */
  midline?: boolean;
  /** Label for the midline (e.g. "CE 50%", "50% MT", "50% EQ") */
  midlineLabel?: string;
  /** Custom midline color override */
  midlineColor?: string;
  /** Internal Fibonacci / OTE / dealing range levels within the box */
  internalLevels?: Array<{
    ratio: number;
    label?: string;
    color?: string;
    dashed?: boolean;
  }>;
  /** Optical glass rendering with top specular highlight and gradient */
  glassStyle?: boolean;
  /** Semantic kind for price action */
  kind?: "fvg" | "ob" | "breaker" | "dealing_range" | "session" | "risk_reward" | "custom";
  /** Specialized session sub-kind (weekend break separator, live halt projection, etc.) */
  subKind?: "weekend_separator" | "live_halt" | "daily_break" | "holiday_separator";
  /** True if this is a vertical period separator rather than a filled wide box */
  isSeparator?: boolean;
  /** True if this is a live weekend/holiday halt projection extending into future space */
  isLiveHalt?: boolean;
  /** Calculated price gap between Friday close and Monday open (in points/pips) */
  gapPips?: number;
  /** Gap direction */
  gapDirection?: "up" | "down" | "flat";
  /** Formatted gap text (e.g. "+12.4 pips", "-35.0 pts") */
  gapText?: string;
  /** Next reopen time string for HUD card (e.g. "05:00 Thứ Hai") */
  reopenTimeStr?: string;
  /** Language setting for HUD card formatting */
  locale?: "vi" | "en";
  /** Session/Killzone label tag (for kind === 'session') */
  sessionTag?: string;
  /** Risk/Reward long/short position tool overlay */
  riskReward?: {
    entry: number;
    target: number;
    stop: number;
    ratio: number;
    pipsGain?: number;
    pipsRisk?: number;
  };
};

export type TradingSegment = {
  id: string;
  /** Start point (bar index or Unix timestamp seconds) */
  x1?: number;
  t1?: number;
  y1: number;
  /** End point */
  x2?: number;
  t2?: number;
  y2: number;
  color: string;
  lineWidth?: number;
  lineStyle?: "solid" | "dashed" | "dotted";
  extend?: "none" | "right" | "left" | "both";
  endpoint?: "none" | "arrow_right" | "arrow_left" | "arrow_both" | "circle";
  label?: string;
  labelPosition?: "left" | "center" | "right";
  labelColor?: string;
  labelBgColor?: string;
  kind?: "bos" | "choch" | "mss" | "trendline" | "liquidity" | "ray" | "vertical" | "custom";
};

export type TradingPolyline = {
  id: string;
  points: Array<{
    x?: number;
    time?: number;
    price: number;
    label?: string; // "HH", "HL", "LH", "LL"
    labelPosition?: "above" | "below";
  }>;
  color: string;
  lineWidth?: number;
  lineStyle?: "solid" | "dashed" | "dotted";
  fillColor?: string;
  kind?: "zigzag" | "channel" | "pattern" | "custom";
};

export type TradingBand = {
  id: string;
  upperKey?: string;
  lowerKey?: string;
  upperData?: Array<{ time: number; value: number }>;
  lowerData?: Array<{ time: number; value: number }>;
  color: string;
  kind?: "bb" | "cloud" | "channel" | "custom";
};

export type TradingPriceScaleMode = "normal" | "logarithmic" | "percentage" | "indexedTo100";

export type TradingPriceScaleConfig = {
  /** Autoscaling automatically adjusts price scale to fit visible data. Default: true */
  autoScale?: boolean;
  /** Price scale mode: 'normal' (linear), 'logarithmic', 'percentage', 'indexedTo100'. Default: 'normal' */
  mode?: TradingPriceScaleMode;
  /** Invert price scale so upwards is downwards. Default: false */
  invertScale?: boolean;
  /** Align price scale labels to prevent overlapping. Default: true */
  alignLabels?: boolean;
  /** Price scale top and bottom margins (0 to 1). Default: { top: 0.1, bottom: 0.1 } */
  scaleMargins?: { top: number; bottom: number };
  /** Draw border between price scale and chart area. Default: true */
  borderVisible?: boolean;
  /** Border color. Default: 'rgba(148, 163, 184, 0.12)' */
  borderColor?: string;
  /** Show top and bottom corner labels only if entire text is visible. Default: false */
  entireTextOnly?: boolean;
};

export const DEFAULT_PRICE_SCALE_CONFIG: Required<TradingPriceScaleConfig> = {
  autoScale: true,
  mode: "normal",
  invertScale: false,
  alignLabels: true,
  scaleMargins: { top: 0.1, bottom: 0.1 },
  borderVisible: true,
  borderColor: "rgba(148, 163, 184, 0.12)",
  entireTextOnly: false,
};

import { crosshairBus } from "@/lib/terminal/crosshair-bus";

export type TradingChartProps = {
  candles: TradingCandle[];
  lines?: TradingLine[];
  levels?: TradingLevel[];
  markers?: TradingMarker[];
  boxes?: TradingBox[];
  segments?: TradingSegment[];
  polylines?: TradingPolyline[];
  bands?: TradingBand[];
  /** Sub-panes under the main price chart (volatility, e.g. ATR) */
  panes?: TradingPane[];
  height?: number;
  decimals?: number;
  className?: string;
  /** Initial visible bars from the right (rest via scroll/zoom) */
  visibleBars?: number;
  /** Additional margin bars to extend on the right (right-edge padding) */
  extraRightBars?: number;
  /** Force total chart height (including sub-panes) to fit within specified height without expanding */
  fitContainerHeight?: boolean;
  /** Unique pane ID for crosshair sync in multi-pane layouts */
  paneId?: string;
  /** Whether to sync crosshair across panes */
  syncCrosshair?: boolean;
  /** Custom or default price scale configuration */
  priceScale?: TradingPriceScaleConfig;
  /** Whether to show on-chart reset/default scale button. Default: true */
  showScaleReset?: boolean;
  engine?: "aurora" | "lightweight";
  /** Live candle close countdown string e.g. "00:42" or "03:15" */
  countdown?: string;
  /** Callback fired when user scrolls near the earliest candle history (prepend trigger) */
  onLoadOlderCandles?: (earliestTimeSec: number) => Promise<void> | void;
  /** Whether chart is currently loading older historical candles */
  isLoadingOlder?: boolean;
};

type HoverInfo = {
  time: string;
  o: string;
  h: string;
  l: string;
  c: string;
  up: boolean;
};

type SeriesHandle = ISeriesApi<"Line"> | ISeriesApi<"Histogram">;

function fmtPrice(n: number, decimals: number) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "—";
  return n.toFixed(decimals);
}

function fmtTime(sec: number) {
  const d = new Date(sec * 1000);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${mi}`;
}

type NormalizedCandle = Omit<TradingCandle, "time"> & { time: UTCTimestamp };

function normalizeCandles(
  candles: TradingCandle[],
  prevNormalized?: NormalizedCandle[],
): NormalizedCandle[] {
  if (!candles || candles.length === 0) return [];
  const n = candles.length;

  // Fast path: if candle count hasn't changed and only the last candle's OHLC updated
  if (prevNormalized && prevNormalized.length === n && n > 1) {
    const lastInput = candles[n - 1]!;
    const prevLast = prevNormalized[n - 1]!;
    const firstInput = candles[0]!;
    const prevFirst = prevNormalized[0]!;
    const lastTimeSec = lastInput.time > 1e11 ? Math.floor(lastInput.time / 1000) : Math.floor(lastInput.time);
    const firstTimeSec = firstInput.time > 1e11 ? Math.floor(firstInput.time / 1000) : Math.floor(firstInput.time);
    const prevTimeSec = candles[n - 2]!.time > 1e11 ? Math.floor(candles[n - 2]!.time / 1000) : Math.floor(candles[n - 2]!.time);
    if (
      firstTimeSec === (prevFirst.time as number) &&
      lastTimeSec === (prevLast.time as number) &&
      prevTimeSec === (prevNormalized[n - 2]!.time as number)
    ) {
      if (
        typeof lastInput.open === "number" &&
        Number.isFinite(lastInput.open) &&
        typeof lastInput.high === "number" &&
        Number.isFinite(lastInput.high) &&
        typeof lastInput.low === "number" &&
        Number.isFinite(lastInput.low) &&
        typeof lastInput.close === "number" &&
        Number.isFinite(lastInput.close)
      ) {
        const updated = prevNormalized.slice();
        updated[n - 1] = {
          time: lastTimeSec as UTCTimestamp,
          open: lastInput.open,
          high: lastInput.high,
          low: lastInput.low,
          close: lastInput.close,
        };
        return updated;
      }
    }
  }

  const data = candles
    .filter(
      (c) =>
        c != null &&
        typeof c.time === "number" &&
        Number.isFinite(c.time) &&
        c.time > 0 &&
        typeof c.open === "number" &&
        Number.isFinite(c.open) &&
        typeof c.high === "number" &&
        Number.isFinite(c.high) &&
        typeof c.low === "number" &&
        Number.isFinite(c.low) &&
        typeof c.close === "number" &&
        Number.isFinite(c.close),
    )
    .map((c) => ({
      time: (c.time > 1e11 ? Math.floor(c.time / 1000) : Math.floor(c.time)) as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }))
    .sort((a, b) => (a.time as number) - (b.time as number));

  const deduped: typeof data = [];
  for (const row of data) {
    if (deduped.length && deduped[deduped.length - 1]!.time === row.time) {
      deduped[deduped.length - 1] = row;
    } else {
      deduped.push(row);
    }
  }
  return deduped;
}

function normalizeLinePoints(data: TradingLine["data"]) {
  const pts = (data || [])
    .filter(
      (d) =>
        d != null &&
        typeof d.time === "number" &&
        Number.isFinite(d.time) &&
        d.time > 0 &&
        typeof d.value === "number" &&
        Number.isFinite(d.value),
    )
    .map((d) => ({
      time: d.time as UTCTimestamp,
      value: d.value,
    }))
    .sort((a, b) => (a.time as number) - (b.time as number));

  const deduped: typeof pts = [];
  for (const row of pts) {
    if (deduped.length && deduped[deduped.length - 1]!.time === row.time) {
      deduped[deduped.length - 1] = row;
    } else {
      deduped.push(row);
    }
  }
  return deduped;
}

function normalizePanePoints(data: TradingPaneSeries["data"]) {
  const pts = (data || [])
    .filter(
      (d) =>
        d != null &&
        typeof d.time === "number" &&
        Number.isFinite(d.time) &&
        d.time > 0 &&
        typeof d.value === "number" &&
        Number.isFinite(d.value),
    )
    .map((d) => ({
      time: d.time as UTCTimestamp,
      value: d.value,
      ...(d.color ? { color: d.color } : {}),
    }))
    .sort((a, b) => (a.time as number) - (b.time as number));

  const deduped: typeof pts = [];
  for (const row of pts) {
    if (deduped.length && deduped[deduped.length - 1]!.time === row.time) {
      deduped[deduped.length - 1] = row;
    } else {
      deduped.push(row);
    }
  }
  return deduped;
}

/**
 * Interactive TradingView lightweight-charts candlestick:
 * scroll / pinch-zoom / crosshair — suitable for 1k+ bars.
 *
 * Overlay updates (price lines / levels / sub-panes) must NOT
 * remount the chart or reset the visible range.
 */
const LightweightTradingChart = memo(function LightweightTradingChart({
  candles,
  lines = [],
  levels = [],
  markers = [],
  boxes = [],
  segments = [],
  polylines = [],
  bands = [],
  panes = [],
  height = 460,
  decimals = 2,
  className,
  visibleBars = 120,
  extraRightBars = 12,
  fitContainerHeight = false,
  paneId,
  syncCrosshair = false,
  priceScale,
  showScaleReset = true,
}: TradingChartProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [scaleMode, setScaleMode] = useState<TradingPriceScaleMode>(
    priceScale?.mode ?? DEFAULT_PRICE_SCALE_CONFIG.mode,
  );

  useEffect(() => {
    if (priceScale?.mode) {
      setScaleMode(priceScale.mode);
    }
  }, [priceScale?.mode]);

  // Extra vertical room when oscillator panes are active (stable base height), or fit exactly when fitContainerHeight is true
  const paneCount = panes.length;
  const totalHeight = fitContainerHeight ? height : height + paneCount * 96;
  const totalStretch = 3.2 + panes.reduce((acc, p) => acc + (p.stretch ?? 1), 0);
  const mainPaneHeight = panes.length > 0 ? Math.round((totalHeight * 3.2) / totalStretch) : totalHeight;
  const fitContainerHeightRef = useRef(fitContainerHeight);
  fitContainerHeightRef.current = fitContainerHeight;

  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lineSeriesRef = useRef<Map<string, ISeriesApi<"Line">>>(new Map());
  const paneSeriesRef = useRef<
    Map<string, { series: SeriesHandle; paneIndex: number; kind: string }>
  >(new Map());
  const paneRefLinesRef = useRef<Map<string, IPriceLine[]>>(new Map());
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const visibleRangeRef = useRef<LogicalRange | null>(null);
  const prevCandlesCountRef = useRef<number>(0);
  const prevFirstBarTimeRef = useRef<number>(0);
  const totalHeightRef = useRef<number>(totalHeight);
  totalHeightRef.current = totalHeight;

  const syncCrosshairRef = useRef(syncCrosshair);
  syncCrosshairRef.current = syncCrosshair;
  const paneIdRef = useRef(paneId);
  paneIdRef.current = paneId;

  const dedupedCandlesRef = useRef<NormalizedCandle[]>([]);
  const visibleBarsRef = useRef(visibleBars);
  visibleBarsRef.current = visibleBars;
  const resolvedExtraRightBars = extraRightBars !== undefined
    ? extraRightBars
    : Math.min(12, Math.max(6, Math.round(visibleBars * 0.08)));
  const extraRightBarsRef = useRef(resolvedExtraRightBars);
  extraRightBarsRef.current = resolvedExtraRightBars;
  const resetToDefaultScale = useCallback(() => {
    const c = chartRef.current;
    if (!c) return;
    const n = dedupedCandlesRef.current.length;
    if (n > 0) {
      const from = Math.max(0, n - visibleBarsRef.current);
      try {
        c.timeScale().setVisibleLogicalRange({
          from: from - 0.5,
          to: n + (extraRightBarsRef.current ?? 12) + 0.5,
        });
      } catch {
        /* ignore */
      }
    }
    try {
      c.priceScale("right").applyOptions({
        autoScale: true,
        scaleMargins: priceScale?.scaleMargins ?? DEFAULT_PRICE_SCALE_CONFIG.scaleMargins,
        mode:
          scaleMode === "logarithmic"
            ? PriceScaleMode.Logarithmic
            : scaleMode === "percentage"
              ? PriceScaleMode.Percentage
              : scaleMode === "indexedTo100"
                ? PriceScaleMode.IndexedTo100
                : PriceScaleMode.Normal,
      });
    } catch {
      /* ignore */
    }
    scheduleUpdateOverlaysRef.current();
  }, [priceScale?.scaleMargins, scaleMode]);

  const resetToDefaultScaleRef = useRef(resetToDefaultScale);
  resetToDefaultScaleRef.current = resetToDefaultScale;

  const toggleScaleMode = useCallback(() => {
    const nextMode: TradingPriceScaleMode = scaleMode === "logarithmic" ? "normal" : "logarithmic";
    setScaleMode(nextMode);
    const c = chartRef.current;
    if (!c) return;
    try {
      c.priceScale("right").applyOptions({
        mode: nextMode === "logarithmic" ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal,
        autoScale: true,
      });
    } catch {
      /* ignore */
    }
    scheduleUpdateOverlaysRef.current();
  }, [scaleMode]);

  const { resolvedTheme } = useTheme();
  const isDarkTheme = resolvedTheme !== "light";
  const isDarkRef = useRef(isDarkTheme);
  isDarkRef.current = isDarkTheme;

  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [ready, setReady] = useState(false);
  const boxPrimitiveRef = useRef<BoxPrimitive | null>(null);
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const animatorRef = useRef<CandleAnimator>(new CandleAnimator());
  const animatorRafRef = useRef<number | null>(null);
  const candlesRef = useRef(candles);
  candlesRef.current = candles;

  const boxRafIdRef = useRef<number | null>(null);
  const scheduleUpdateOverlays = useCallback(() => {
    if (boxRafIdRef.current !== null) {
      cancelAnimationFrame(boxRafIdRef.current);
    }
    boxRafIdRef.current = requestAnimationFrame(() => {
      boxRafIdRef.current = null;
      if (boxPrimitiveRef.current) {
        boxPrimitiveRef.current.updateData(boxes, segments, polylines, bands, candlesRef.current, mainPaneHeight, extraRightBars);
      }
    });
  }, [boxes, segments, polylines, bands, mainPaneHeight, extraRightBars]);

  const scheduleUpdateOverlaysRef = useRef<() => void>(scheduleUpdateOverlays);
  useEffect(() => {
    scheduleUpdateOverlaysRef.current = scheduleUpdateOverlays;
  }, [scheduleUpdateOverlays]);

  // Coalesce box primitive data updates via RAF
  useEffect(() => {
    scheduleUpdateOverlays();
    return () => {
      if (boxRafIdRef.current !== null) {
        cancelAnimationFrame(boxRafIdRef.current);
        boxRafIdRef.current = null;
      }
    };
  }, [scheduleUpdateOverlays]);

  // Update series markers plugin data whenever markers change
  useEffect(() => {
    if (!markersPluginRef.current) return;
    const mapped: SeriesMarker<Time>[] = (markers || [])
      .slice()
      .sort((a, b) => a.time - b.time)
      .map((m) => ({
        time: m.time as UTCTimestamp,
        position: m.position,
        color: m.color,
        shape: m.shape,
        text: m.text,
      }));
    markersPluginRef.current.setMarkers(mapped);
  }, [markers]);

  // Create chart once on mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: isDarkRef.current ? "rgba(148, 163, 184, 0.85)" : "rgba(51, 65, 85, 0.9)",
        fontSize: 11,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        panes: {
          separatorColor: isDarkRef.current ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.1)",
          separatorHoverColor: isDarkRef.current ? "rgba(0, 230, 153, 0.6)" : "rgba(16, 185, 129, 0.6)",
          enableResize: true,
        },
      },
      grid: {
        vertLines: { color: isDarkRef.current ? "rgba(255, 255, 255, 0.035)" : "rgba(0, 0, 0, 0.05)" },
        horzLines: { color: isDarkRef.current ? "rgba(255, 255, 255, 0.045)" : "rgba(0, 0, 0, 0.06)" },
      },
      crosshair: {
        mode: CrosshairMode.Magnet,
        vertLine: {
          color: isDarkRef.current ? "rgba(0, 230, 153, 0.45)" : "rgba(16, 185, 129, 0.45)",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isDarkRef.current ? "rgba(0, 214, 125, 0.95)" : "rgba(5, 150, 105, 0.95)",
        },
        horzLine: {
          color: isDarkRef.current ? "rgba(0, 230, 153, 0.45)" : "rgba(16, 185, 129, 0.45)",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isDarkRef.current ? "rgba(0, 214, 125, 0.95)" : "rgba(5, 150, 105, 0.95)",
        },
      },
      rightPriceScale: {
        borderColor: priceScale?.borderColor ?? DEFAULT_PRICE_SCALE_CONFIG.borderColor,
        borderVisible: priceScale?.borderVisible ?? DEFAULT_PRICE_SCALE_CONFIG.borderVisible,
        alignLabels: priceScale?.alignLabels ?? DEFAULT_PRICE_SCALE_CONFIG.alignLabels,
        scaleMargins: priceScale?.scaleMargins ?? DEFAULT_PRICE_SCALE_CONFIG.scaleMargins,
        autoScale: priceScale?.autoScale ?? DEFAULT_PRICE_SCALE_CONFIG.autoScale,
        mode:
          scaleMode === "logarithmic"
            ? PriceScaleMode.Logarithmic
            : scaleMode === "percentage"
              ? PriceScaleMode.Percentage
              : scaleMode === "indexedTo100"
                ? PriceScaleMode.IndexedTo100
                : PriceScaleMode.Normal,
        invertScale: priceScale?.invertScale ?? DEFAULT_PRICE_SCALE_CONFIG.invertScale,
        entireTextOnly: priceScale?.entireTextOnly ?? DEFAULT_PRICE_SCALE_CONFIG.entireTextOnly,
      },
      localization: {
        locale: isVi ? "vi-VN" : "en-US",
        dateFormat: "yyyy-MM-dd",
        timeFormatter: (time: number) => {
          const d = new Date(time * 1000);
          const datePart = d.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          });
          const timePart = d.toLocaleTimeString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          });
          return `${datePart} ${timePart}`;
        },
      },
      timeScale: {
        borderColor: isDarkRef.current ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.1)",
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 50,
        barSpacing: 6,
        minBarSpacing: 2,
        tickMarkFormatter: (time: number, tickMarkType: number) => {
          const d = new Date(time * 1000);
          if (tickMarkType === 3 || tickMarkType === 4) {
            return d.toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            });
          }
          if (tickMarkType === 2) {
            return d.toLocaleDateString(undefined, {
              day: "numeric",
              month: "short",
            });
          }
          if (tickMarkType === 1) {
            return d.toLocaleDateString(undefined, {
              month: "short",
            });
          }
          if (tickMarkType === 0) {
            return d.toLocaleDateString(undefined, {
              year: "numeric",
            });
          }
          return d.toLocaleDateString(undefined);
        },
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    const isDark = isDarkRef.current;
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: isDark ? "#00d67d" : "#16a34a",
      downColor: isDark ? "#ff4660" : "#dc2626",
      borderUpColor: isDark ? "#00d67d" : "#16a34a",
      borderDownColor: isDark ? "#ff4660" : "#dc2626",
      wickUpColor: isDark ? "#00d67d" : "#16a34a",
      wickDownColor: isDark ? "#ff4660" : "#dc2626",
      priceLineVisible: true,
      lastValueVisible: true,
      priceFormat: {
        type: "price",
        precision: decimals,
        minMove: Math.pow(10, -decimals),
      },
    });

    const boxPrimitive = new BoxPrimitive();
    boxPrimitive.updateData(boxes, segments, polylines, bands, candles, mainPaneHeight, extraRightBars);
    candleSeries.attachPrimitive(boxPrimitive);
    boxPrimitiveRef.current = boxPrimitive;

    const mappedMarkers: SeriesMarker<Time>[] = (markers || [])
      .slice()
      .sort((a, b) => a.time - b.time)
      .map((m) => ({
        time: m.time as UTCTimestamp,
        position: m.position,
        color: m.color,
        shape: m.shape,
        text: m.text,
      }));
    const markersPlugin = createSeriesMarkers(candleSeries, mappedMarkers);
    markersPluginRef.current = markersPlugin;

    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range) visibleRangeRef.current = range;
    });

    let crosshairRafId: number | null = null;
    chart.subscribeCrosshairMove((param) => {
      if (crosshairRafId != null) cancelAnimationFrame(crosshairRafId);
      crosshairRafId = requestAnimationFrame(() => {
        if (!param.time || !param.seriesData?.size) {
          setHover(null);
          return;
        }
        const raw = param.seriesData.get(candleSeries) as
          | { open: number; high: number; low: number; close: number }
          | undefined;
        if (!raw) {
          setHover(null);
          return;
        }
        const t =
          typeof param.time === "number"
            ? param.time
            : typeof param.time === "string"
              ? Date.parse(param.time) / 1000
              : null;
        setHover({
          time: t != null ? fmtTime(t) : "",
          o: fmtPrice(raw.open, decimals),
          h: fmtPrice(raw.high, decimals),
          l: fmtPrice(raw.low, decimals),
          c: fmtPrice(raw.close, decimals),
          up: raw.close >= raw.open,
        });

        if (syncCrosshairRef.current && paneIdRef.current && t != null) {
          crosshairBus.emit({
            sourcePaneId: paneIdRef.current,
            time: t,
            price: raw.close,
          });
        }
      });
    });
    let resizeRafId: number | null = null;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
      }
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = null;
        if (chartRef.current && fitContainerHeightRef.current) {
          const { width, height: observedHeight } = entry.contentRect;
          if (width > 0 && observedHeight > 0) {
            try {
              chartRef.current.applyOptions({
                width: Math.round(width),
                height: Math.round(observedHeight),
              });
            } catch {
              /* ignore */
            }
          }
        }
        scheduleUpdateOverlaysRef.current();
      });
    });
    ro.observe(el);

    const onDoubleClick = () => {
      resetToDefaultScaleRef.current();
    };

    el.addEventListener("dblclick", onDoubleClick);

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    prevCandlesCountRef.current = 0;
    prevFirstBarTimeRef.current = 0;
    setReady(true);

    return () => {
      if (animatorRafRef.current !== null) {
        cancelAnimationFrame(animatorRafRef.current);
        animatorRafRef.current = null;
      }
      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
      }
      ro.disconnect();
      el.removeEventListener("dblclick", onDoubleClick);
      if (boxPrimitiveRef.current && candleSeriesRef.current) {
        try {
          candleSeriesRef.current.detachPrimitive(boxPrimitiveRef.current);
        } catch {
          /* already disposed */
        }
        boxPrimitiveRef.current = null;
      }
      if (markersPluginRef.current) {
        try {
          markersPluginRef.current.detach();
        } catch {
          /* already disposed */
        }
        markersPluginRef.current = null;
      }
      try {
        chart.remove();
      } catch {
        /* already disposed */
      }
      chartRef.current = null;
      candleSeriesRef.current = null;
      lineSeriesRef.current.clear();
      paneSeriesRef.current.clear();
      paneRefLinesRef.current.clear();
      priceLinesRef.current = [];
      prevCandlesCountRef.current = 0;
      prevFirstBarTimeRef.current = 0;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize crosshair from other chart panes
  useEffect(() => {
    if (!syncCrosshair || !paneId || !ready) return;
    const unsub = crosshairBus.subscribe((evt) => {
      if (evt.sourcePaneId === paneId) return;
      if (evt.time != null && candles.length > 0) {
        // Find closest matching candle within 60s
        const match = candles.find((c) => Math.abs(c.time - evt.time!) <= 60);
        if (match) {
          setHover({
            time: fmtTime(match.time),
            o: fmtPrice(match.open, decimals),
            h: fmtPrice(match.high, decimals),
            l: fmtPrice(match.low, decimals),
            c: fmtPrice(match.close, decimals),
            up: match.close >= match.open,
          });
        }
      } else {
        setHover(null);
      }
    });
    return unsub;
  }, [syncCrosshair, paneId, ready, candles, decimals]);


  // Dynamically resize chart height without recreation when panes or height prop change
  useEffect(() => {
    if (fitContainerHeight) return;
    totalHeightRef.current = totalHeight;
    const chart = chartRef.current;
    if (!chart || !ready) return;

    try {
      chart.applyOptions({ height: totalHeight });
    } catch {
      /* ignore */
    }
    scheduleUpdateOverlaysRef.current();
  }, [totalHeight, ready, fitContainerHeight]);

  // Apply candle data (only when OHLC actually changes — not on overlay toggles)
  useEffect(() => {
    const series = candleSeriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart || !ready) return;

    const deduped = normalizeCandles(candles, dedupedCandlesRef.current);
    if (deduped.length === 0) return;
    dedupedCandlesRef.current = deduped;

    const firstBarTime = Number(deduped[0]!.time);
    const lastBar = deduped[deduped.length - 1]!;
    const prevCount = prevCandlesCountRef.current;
    const prevFirstTime = prevFirstBarTimeRef.current;

    const isSameBarUpdate =
      prevFirstTime === firstBarTime && deduped.length === prevCount;

    const isAppendedBarsUpdate =
      prevFirstTime === firstBarTime &&
      prevCount > 0 &&
      deduped.length > prevCount &&
      deduped.length <= prevCount + 50;

    const isLiveUpdate = isSameBarUpdate || isAppendedBarsUpdate;

    try {
      if (isSameBarUpdate) {
        // Smoothly animate the active candle on live ticks
        animatorRef.current.updateTarget(lastBar as unknown as TradingCandle);

        if (animatorRafRef.current === null) {
          const loop = (now: number) => {
            const updated = animatorRef.current.step(now);
            if (updated) {
              const current = animatorRef.current.getCurrent();
              try {
                series.update(current as unknown as NormalizedCandle);
              } catch {
                /* ignore */
              }
            }
            if (animatorRef.current.isCurrentlyAnimating()) {
              animatorRafRef.current = requestAnimationFrame(loop);
            } else {
              animatorRafRef.current = null;
            }
          };
          animatorRafRef.current = requestAnimationFrame(loop);
        }
      } else {
        if (animatorRafRef.current !== null) {
          cancelAnimationFrame(animatorRafRef.current);
          animatorRafRef.current = null;
        }
        if (isAppendedBarsUpdate) {
          // One or more bars appended (new candle or gap fillers) — update sequentially to avoid resetting viewport
          for (let i = Math.max(0, prevCount - 1); i < deduped.length; i++) {
            series.update(deduped[i]!);
          }
          animatorRef.current.updateTarget(lastBar as unknown as TradingCandle, true);
        } else {
          series.setData(deduped);
          if (deduped.length > 0) {
            animatorRef.current.updateTarget(lastBar as unknown as TradingCandle, true);
          } else {
            animatorRef.current.reset();
          }
        }
      }
    } catch {
      if (animatorRafRef.current !== null) {
        cancelAnimationFrame(animatorRafRef.current);
        animatorRafRef.current = null;
      }
      try {
        series.setData(deduped);
      } catch {
        /* ignore */
      }
    }

    prevCandlesCountRef.current = deduped.length;
    prevFirstBarTimeRef.current = firstBarTime;

    if (!isLiveUpdate) {
      const n = deduped.length;
      const from = Math.max(0, n - visibleBars);
      try {
        chart.timeScale().setVisibleLogicalRange({
          from: from - 0.5,
          to: n + (extraRightBarsRef.current ?? 12) + 0.5,
        });
        chart.priceScale("right").applyOptions({
          autoScale: priceScale?.autoScale ?? DEFAULT_PRICE_SCALE_CONFIG.autoScale,
          scaleMargins: priceScale?.scaleMargins ?? DEFAULT_PRICE_SCALE_CONFIG.scaleMargins,
        });
      } catch {
        /* ignore */
      }
    }
    if (!isSameBarUpdate) {
      scheduleUpdateOverlaysRef.current();
    }
  }, [candles, ready, visibleBars, extraRightBars, priceScale?.autoScale, priceScale?.scaleMargins]);

  // Dynamically apply price scale options (mode, margins, autoScale)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;

    const mode =
      scaleMode === "logarithmic"
        ? PriceScaleMode.Logarithmic
        : scaleMode === "percentage"
          ? PriceScaleMode.Percentage
          : scaleMode === "indexedTo100"
            ? PriceScaleMode.IndexedTo100
            : PriceScaleMode.Normal;

    try {
      chart.priceScale("right").applyOptions({
        autoScale: priceScale?.autoScale ?? DEFAULT_PRICE_SCALE_CONFIG.autoScale,
        mode,
        invertScale: priceScale?.invertScale ?? DEFAULT_PRICE_SCALE_CONFIG.invertScale,
        alignLabels: priceScale?.alignLabels ?? DEFAULT_PRICE_SCALE_CONFIG.alignLabels,
        scaleMargins: priceScale?.scaleMargins ?? DEFAULT_PRICE_SCALE_CONFIG.scaleMargins,
        borderVisible: priceScale?.borderVisible ?? DEFAULT_PRICE_SCALE_CONFIG.borderVisible,
        borderColor: priceScale?.borderColor ?? DEFAULT_PRICE_SCALE_CONFIG.borderColor,
        entireTextOnly: priceScale?.entireTextOnly ?? DEFAULT_PRICE_SCALE_CONFIG.entireTextOnly,
      });
      scheduleUpdateOverlaysRef.current();
    } catch {
      /* ignore */
    }
  }, [priceScale, scaleMode, ready]);

  // Theme-Aware Chart Styling: Update colors dynamically when light/dark theme switches
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;

    const isDark = resolvedTheme !== "light";
    try {
      chart.applyOptions({
        layout: {
          textColor: isDark ? "rgba(148, 163, 184, 0.85)" : "rgba(51, 65, 85, 0.9)",
          panes: {
            separatorColor: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.1)",
            separatorHoverColor: isDark ? "rgba(0, 230, 153, 0.6)" : "rgba(16, 185, 129, 0.6)",
          },
        },
        grid: {
          vertLines: { color: isDark ? "rgba(255, 255, 255, 0.035)" : "rgba(0, 0, 0, 0.05)" },
          horzLines: { color: isDark ? "rgba(255, 255, 255, 0.045)" : "rgba(0, 0, 0, 0.06)" },
        },
        crosshair: {
          vertLine: {
            color: isDark ? "rgba(0, 230, 153, 0.45)" : "rgba(16, 185, 129, 0.45)",
            labelBackgroundColor: isDark ? "rgba(0, 214, 125, 0.95)" : "rgba(5, 150, 105, 0.95)",
          },
          horzLine: {
            color: isDark ? "rgba(0, 230, 153, 0.45)" : "rgba(16, 185, 129, 0.45)",
            labelBackgroundColor: isDark ? "rgba(0, 214, 125, 0.95)" : "rgba(5, 150, 105, 0.95)",
          },
        },
        timeScale: {
          borderColor: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.1)",
        },
        rightPriceScale: {
          borderColor: priceScale?.borderColor ?? (isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.1)"),
        },
      });
      const candleSeries = candleSeriesRef.current;
      if (candleSeries) {
        const up = isDark ? "#00d67d" : "#16a34a";
        const down = isDark ? "#ff4660" : "#dc2626";
        candleSeries.applyOptions({
          upColor: up,
          downColor: down,
          borderUpColor: up,
          borderDownColor: down,
          wickUpColor: up,
          wickDownColor: down,
        });
      }
    } catch {
      /* ignore */
    }
  }, [resolvedTheme, ready, priceScale?.borderColor]);

  // Price overlay lines on main pane — add/remove without remounting
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;

    const map = lineSeriesRef.current;
    const keep = new Set(lines.map((l) => l.key));

    for (const [key, s] of [...map.entries()]) {
      if (!keep.has(key)) {
        try {
          chart.removeSeries(s);
        } catch {
          /* series already gone */
        }
        map.delete(key);
      }
    }

    for (const line of lines) {
      try {
        let s = map.get(line.key);
        if (!s) {
          s = chart.addSeries(LineSeries, {
            color: line.color,
            lineWidth: (line.lineWidth ?? 1) as 1 | 2 | 3 | 4,
            ...(line.lineStyle != null ? { lineStyle: line.lineStyle as LineStyle } : {}),
            priceFormat: {
              type: "price",
              precision: decimals,
              minMove: Math.pow(10, -decimals),
            },
            priceLineVisible: line.priceLineVisible ?? false,
            lastValueVisible: line.lastValueVisible ?? false,
            crosshairMarkerVisible: false,
            ...(line.autoscale ? {} : { autoscaleInfoProvider: () => null }),
          });
          map.set(line.key, s);
        } else {
          s.applyOptions({
            color: line.color,
            lineWidth: (line.lineWidth ?? 1) as 1 | 2 | 3 | 4,
            ...(line.lineStyle != null ? { lineStyle: line.lineStyle as LineStyle } : {}),
            priceLineVisible: line.priceLineVisible ?? false,
            lastValueVisible: line.lastValueVisible ?? false,
            priceFormat: {
              type: "price",
              precision: decimals,
              minMove: Math.pow(10, -decimals),
            },
            ...(line.autoscale ? {} : { autoscaleInfoProvider: () => null }),
          });
        }
        const pts = normalizeLinePoints(line.data);
        s.setData(pts);
      } catch {
        const broken = map.get(line.key);
        if (broken) {
          try {
            chart.removeSeries(broken);
          } catch {
            /* ignore */
          }
          map.delete(line.key);
        }
      }
    }
  }, [lines, ready, decimals]);

  // Dynamically update priceFormat when currency pair decimals prop changes (e.g. 5 decimals vs 2 decimals)
  useEffect(() => {
    const series = candleSeriesRef.current;
    if (!series || !ready) return;

    const pf = {
      type: "price" as const,
      precision: decimals,
      minMove: Math.pow(10, -decimals),
    };

    try {
      series.applyOptions({ priceFormat: pf });
    } catch {
      /* ignore */
    }

    for (const [, l] of lineSeriesRef.current) {
      try {
        l.applyOptions({ priceFormat: pf });
      } catch {
        /* ignore */
      }
    }
  }, [decimals, ready]);


  // Horizontal price levels (pivot / S/R / SMC) — recreate lines only
  useEffect(() => {
    const series = candleSeriesRef.current;
    if (!series || !ready) return;

    for (const pl of priceLinesRef.current) {
      try {
        series.removePriceLine(pl);
      } catch {
        /* ignore */
      }
    }
    priceLinesRef.current = [];

    for (const lvl of levels) {
      if (!Number.isFinite(lvl.price)) continue;
      try {
        const pl = series.createPriceLine({
          price: lvl.price,
          color: lvl.color,
          lineWidth: 1,
          lineStyle: lvl.dashed === false ? LineStyle.Solid : LineStyle.Dashed,
          axisLabelVisible: true,
          title: lvl.title,
        });
        priceLinesRef.current.push(pl);
      } catch {
        /* skip bad level */
      }
    }
  }, [levels, ready]);

  // Volatility sub-panes (e.g. ATR)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;

    const map = paneSeriesRef.current;
    const refMap = paneRefLinesRef.current;

    // Desired series keys with pane assignment (pane 1..)
    const desired = new Map<
      string,
      { paneIndex: number; series: TradingPaneSeries; paneId: string }
    >();
    panes.forEach((pane, i) => {
      const paneIndex = i + 1;
      for (const s of pane.series) {
        desired.set(s.key, { paneIndex, series: s, paneId: pane.id });
      }
    });

    const clearRefs = (key: string, s: SeriesHandle) => {
      const refs = refMap.get(key);
      if (!refs) return;
      for (const pl of refs) {
        try {
          s.removePriceLine(pl);
        } catch {
          /* ignore */
        }
      }
      refMap.delete(key);
    };

    // Remove obsolete or relocated (paneIndex/kind changed) series
    for (const [key, entry] of [...map.entries()]) {
      const want = desired.get(key);
      const kind = want?.series.kind ?? "line";
      if (
        !want ||
        want.paneIndex !== entry.paneIndex ||
        kind !== entry.kind
      ) {
        clearRefs(key, entry.series);
        try {
          chart.removeSeries(entry.series);
        } catch {
          /* ignore */
        }
        map.delete(key);
      }
    }

    // Remove empty extra panes (keep pane 0)
    try {
      const needed = panes.length + 1;
      while (chart.panes().length > needed) {
        chart.removePane(chart.panes().length - 1);
      }
    } catch {
      /* ignore */
    }

    // Add / update series
    for (const [key, { paneIndex, series: spec, paneId }] of desired) {
      try {
        let entry = map.get(key);
        const kind = spec.kind ?? "line";
        if (!entry) {
          let s: SeriesHandle;
          if (kind === "histogram") {
            s = chart.addSeries(
              HistogramSeries,
              {
                color: spec.color,
                priceLineVisible: false,
                lastValueVisible: Boolean(spec.lastValueVisible),
                base: 0,
                priceFormat: { type: "price", precision: 5, minMove: 0.00001 },
              },
              paneIndex,
            );
          } else {
            s = chart.addSeries(
              LineSeries,
              {
                color: spec.color,
                lineWidth: (spec.lineWidth ?? 1) as 1 | 2 | 3 | 4,
                priceLineVisible: false,
                lastValueVisible: Boolean(spec.lastValueVisible),
                crosshairMarkerVisible: false,
                priceFormat: {
                  type: "price",
                  precision: 2,
                  minMove: 0.01,
                },
              },
              paneIndex,
            );
          }
          try {
            s.priceScale().applyOptions({
              autoScale: true,
              scaleMargins: { top: 0.1, bottom: 0.1 },
            });
          } catch {
            /* ignore */
          }
          entry = { series: s, paneIndex, kind };
          map.set(key, entry);
        } else if (kind === "histogram") {
          (entry.series as ISeriesApi<"Histogram">).applyOptions({
            color: spec.color,
            lastValueVisible: Boolean(spec.lastValueVisible),
          });
        } else {
          (entry.series as ISeriesApi<"Line">).applyOptions({
            color: spec.color,
            lineWidth: (spec.lineWidth ?? 1) as 1 | 2 | 3 | 4,
            lastValueVisible: Boolean(spec.lastValueVisible),
          });
        }

        const pts = normalizePanePoints(spec.data);
        entry.series.setData(pts);

        // Reference lines — attach to the first series of each pane
        const pane = panes.find((p) => p.id === paneId);
        const isFirst =
          pane?.series[0]?.key === key && (pane.refs?.length ?? 0) > 0;
        clearRefs(key, entry.series);
        if (isFirst && pane?.refs) {
          const created: IPriceLine[] = [];
          for (const r of pane.refs) {
            if (!Number.isFinite(r.value)) continue;
            try {
              created.push(
                entry.series.createPriceLine({
                  price: r.value,
                  color: r.color,
                  lineWidth: 1,
                  lineStyle:
                    r.dashed === false ? LineStyle.Solid : LineStyle.Dashed,
                  axisLabelVisible: true,
                  title: r.title ?? "",
                }),
              );
            } catch {
              /* skip */
            }
          }
          if (created.length) refMap.set(key, created);
        }
      } catch {
        const broken = map.get(key);
        if (broken) {
          clearRefs(key, broken.series);
          try {
            chart.removeSeries(broken.series);
          } catch {
            /* ignore */
          }
          map.delete(key);
        }
      }
    }

    // Stretch: main pane heavier, oscillators lighter
    try {
      const chartPanes = chart.panes();
      if (chartPanes[0]) chartPanes[0].setStretchFactor(3.2);
      for (let i = 0; i < panes.length; i++) {
        const p = chartPanes[i + 1];
        if (p) p.setStretchFactor(panes[i]!.stretch ?? 1);
      }
    } catch {
      /* ignore */
    }
  }, [panes, ready]);

  const last = candles.length ? candles[candles.length - 1] : null;
  const show = hover ?? (last
    ? {
        time: fmtTime(last.time),
        o: fmtPrice(last.open, decimals),
        h: fmtPrice(last.high, decimals),
        l: fmtPrice(last.low, decimals),
        c: fmtPrice(last.close, decimals),
        up: last.close >= last.open,
      }
    : null);

  return (
    <div className={cn("relative w-full", fitContainerHeight && "h-full flex flex-col min-h-0", className)} data-slot="trading-chart">
      {show ? (
        <div className="glass-chip pointer-events-none absolute top-1 left-1 z-10 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-md px-2 py-1 font-mono text-[10px] sm:text-[11px]">
          <span className="text-muted-foreground">{show.time}</span>
          <span>
            <span className="text-muted-foreground">O</span>{" "}
            <span className={show.up ? "text-bull" : "text-bear"}>
              {show.o}
            </span>
          </span>
          <span>
            <span className="text-muted-foreground">H</span>{" "}
            <span className="text-foreground/90">{show.h}</span>
          </span>
          <span>
            <span className="text-muted-foreground">L</span>{" "}
            <span className="text-foreground/90">{show.l}</span>
          </span>
          <span>
            <span className="text-muted-foreground">C</span>{" "}
            <span className={show.up ? "text-bull" : "text-bear"}>
              {show.c}
            </span>
          </span>
        </div>
      ) : null}

      {showScaleReset !== false ? (
        <div className="absolute top-1 right-[72px] z-20 flex items-center gap-1">
          <button
            type="button"
            onClick={toggleScaleMode}
            className={cn(
              "glass-chip flex items-center justify-center rounded px-1.5 py-0.5 text-[9px] font-mono font-semibold transition-all active:scale-95 shadow-xs cursor-pointer select-none",
              scaleMode === "logarithmic"
                ? "bg-primary/20 text-primary border border-primary/40"
                : "text-muted-foreground/80 hover:bg-muted/70 hover:text-foreground",
            )}
            title={
              isVi
                ? scaleMode === "logarithmic"
                  ? "Chuyển sang tỷ lệ Tuyến tính (Linear Scale)"
                  : "Chuyển sang tỷ lệ Logarit (Logarithmic Scale)"
                : scaleMode === "logarithmic"
                  ? "Switch to Linear Scale"
                  : "Switch to Logarithmic Scale"
            }
          >
            {scaleMode === "logarithmic" ? "LOG" : "LIN"}
          </button>
          <button
            type="button"
            onClick={resetToDefaultScale}
            className="glass-chip flex items-center gap-1 rounded px-2 py-0.5 text-[9px] sm:text-[10px] font-medium text-muted-foreground/80 transition-all hover:bg-muted/70 hover:text-foreground active:scale-95 shadow-xs cursor-pointer select-none"
            title={
              isVi
                ? "Đặt lại scale giá và thời gian mặc định (hoặc nhấp đúp vào biểu đồ)"
                : "Reset price and time scale to default (or double click chart)"
            }
          >
            <RotateCcwIcon className="size-2.5 opacity-70" />
            <span className="hidden sm:inline">
              {isVi ? "Mặc định scale" : "Reset Scale"}
            </span>
            <span className="sm:hidden">
              {isVi ? "Mặc định" : "Auto"}
            </span>
          </button>
        </div>
      ) : null}

      <div
        ref={containerRef}
        style={fitContainerHeight ? undefined : { height: totalHeight }}
        className={cn(
          "relative w-full overflow-hidden rounded-lg",
          fitContainerHeight ? "flex-1 min-h-0 h-full" : undefined,
        )}
      />

      {(() => {
        const legendLines = lines.filter((l) => !l.key.startsWith("pp-") && !l.key.startsWith("bb-"));
        const pivotSegs =
          lines.filter((l) => l.key.startsWith("pp-")).length +
          segments.filter((s) => s.id.startsWith("pp-")).length;
        const bbOn = lines.some((l) => l.key.startsWith("bb-"));
        const paneLabels = Array.from(
          new Set(panes.map((p) => p.label ?? p.id.toUpperCase())),
        );
        if (
          legendLines.length === 0 &&
          pivotSegs === 0 &&
          !bbOn &&
          paneLabels.length === 0
        ) {
          return null;
        }
        return (
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground/80">
            {legendLines.map((l) => (
              <span key={l.key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ background: l.color }}
                />
                {l.key.toUpperCase()}
              </span>
            ))}
            {bbOn ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ background: "rgba(148, 163, 184, 0.85)" }}
                />
                BB
              </span>
            ) : null}
            {pivotSegs > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ background: "rgba(251, 140, 0, 0.95)" }}
                />
                Fib pivots
              </span>
            ) : null}
            {paneLabels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded bg-muted/40 px-1.5 py-0.5 text-[9px] font-medium tracking-wide uppercase"
              >
                {label}
              </span>
            ))}
            <span className="tabular-nums opacity-50">
              {candles.length} bars
            </span>
          </div>
        );
      })()}
    </div>
  );
});

export const TradingChart = memo(function TradingChart(props: TradingChartProps) {
  // Defaults to institutional Aurora Engine (WebGL2 + Kinematics) unless explicitly opted out with engine="lightweight"
  const useAurora = props.engine !== "lightweight";

  if (useAurora) {
    return (
      <Suspense
        fallback={
          <div className="w-full h-full flex items-center justify-center bg-background text-xs text-muted-foreground animate-pulse">
            Đang khởi tạo WebGL Chart...
          </div>
        }
      >
        <LazyAuroraChart {...props} />
      </Suspense>
    );
  }

  return <LightweightTradingChart {...props} />;
});
