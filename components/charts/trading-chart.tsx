"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type Logical,
  type LogicalRange,
  type UTCTimestamp,
} from "lightweight-charts";

import { cn } from "@/lib/utils";

export type TradingCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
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
};

/** Oscillator / sub-pane series (RSI, MACD, ADX, ATR…) */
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
  text: string;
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
  label?: string;
};

import { crosshairBus } from "@/lib/terminal/crosshair-bus";

export type TradingChartProps = {
  candles: TradingCandle[];
  lines?: TradingLine[];
  levels?: TradingLevel[];
  markers?: TradingMarker[];
  boxes?: TradingBox[];
  /** Sub-panes under the main price chart (RSI / MACD / ADX / ATR) */
  panes?: TradingPane[];
  height?: number;
  decimals?: number;
  className?: string;
  /** Initial visible bars from the right (rest via scroll/zoom) */
  visibleBars?: number;
  /** Additional margin bars to extend on the right (e.g. for future forecasts) */
  extraRightBars?: number;
  /** Force total chart height (including sub-panes) to fit within specified height without expanding */
  fitContainerHeight?: boolean;
  /** Unique pane ID for crosshair sync in multi-pane layouts */
  paneId?: string;
  /** Whether to sync crosshair across panes */
  syncCrosshair?: boolean;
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
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${mi}`;
}

function normalizeCandles(candles: TradingCandle[]) {
  const data = (candles || [])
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
      time: c.time as UTCTimestamp,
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
 * Overlay updates (EMA lines / price levels / oscillator panes) must NOT
 * remount the chart or reset the visible range.
 */
export function TradingChart({
  candles,
  lines = [],
  levels = [],
  markers = [],
  boxes = [],
  panes = [],
  height = 460,
  decimals = 2,
  className,
  visibleBars = 120,
  extraRightBars = 0,
  fitContainerHeight = false,
  paneId,
  syncCrosshair = false,
}: TradingChartProps) {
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
  const candlesFingerprintRef = useRef<string>("");
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [ready, setReady] = useState(false);

  const [renderedMarkers, setRenderedMarkers] = useState<
    Array<{
      id: string;
      x: number;
      y: number;
      text: string;
      position: "aboveBar" | "belowBar";
    }>
  >([]);

  const [renderedBoxes, setRenderedBoxes] = useState<
    Array<{
      id: string;
      x: number;
      y: number;
      width: number;
      height: number;
      color: string;
      borderColor?: string;
      label?: string;
    }>
  >([]);

  const candleMap = useMemo(() => {
    const map = new Map<number, TradingCandle>();
    for (const c of candles) map.set(c.time, c);
    return map;
  }, [candles]);

  // Extra vertical room when oscillator panes are active (stable base height), or fit exactly when fitContainerHeight is true
  const paneCount = panes.length;
  const totalHeight = fitContainerHeight ? height : height + paneCount * 96;
  const totalStretch = 3.2 + panes.reduce((acc, p) => acc + (p.stretch ?? 1), 0);
  const mainPaneHeight = panes.length > 0 ? Math.round((totalHeight * 3.2) / totalStretch) : totalHeight;

  const updateMarkerOverlay = useCallback(() => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    if (!chart || !series || !markers.length) {
      setRenderedMarkers((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const timeScale = chart.timeScale();
    const list: Array<{
      id: string;
      x: number;
      y: number;
      text: string;
      position: "aboveBar" | "belowBar";
    }> = [];

    for (let i = 0; i < markers.length; i++) {
      const m = markers[i]!;
      const candle = candleMap.get(m.time);
      if (!candle) continue;

      const x = timeScale.timeToCoordinate(m.time as UTCTimestamp);
      if (x == null || x < 0) continue;

      const price = m.position === "aboveBar" ? candle.high : candle.low;
      const y = series.priceToCoordinate(price);
      if (y == null) continue;

      const markerY = Math.round(m.position === "aboveBar" ? y - 22 : y + 6);
      if (markerY < 0 || markerY > mainPaneHeight) continue;

      list.push({
        id: `${m.time}-${i}`,
        x: Math.round(x),
        y: markerY,
        text: m.text,
        position: m.position === "aboveBar" ? "aboveBar" : "belowBar",
      });
    }

    setRenderedMarkers((prev) => {
      if (
        prev.length === list.length &&
        prev.every(
          (p, idx) =>
            p.id === list[idx]?.id &&
            p.x === list[idx]!.x &&
            p.y === list[idx]!.y,
        )
      ) {
        return prev;
      }
      return list;
    });
  }, [markers, candleMap, mainPaneHeight]);

  const updateBoxOverlay = useCallback(() => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    if (!chart || !series || !boxes.length) {
      setRenderedBoxes((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const timeScale = chart.timeScale();
    const containerW = containerRef.current?.clientWidth ?? 800;
    const n = candles.length;

    const list: Array<{
      id: string;
      x: number;
      y: number;
      width: number;
      height: number;
      color: string;
      borderColor?: string;
      label?: string;
    }> = [];

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]!;
      const yTop = series.priceToCoordinate(b.top);
      const yBottom = series.priceToCoordinate(b.bottom);
      if (yTop == null || yBottom == null) continue;

      const rawMinY = Math.min(yTop, yBottom);
      const rawMaxY = Math.max(yTop, yBottom);

      // If the box is outside the main pane visible area, skip
      if (rawMinY >= mainPaneHeight || rawMaxY <= 0) continue;

      const y = Math.max(0, rawMinY);
      const clampedBottom = Math.min(mainPaneHeight, rawMaxY);
      const h = Math.max(clampedBottom - y, 2);

      let x: number | null = null;
      if (typeof b.startBarIndex === "number" && b.startBarIndex >= 0) {
        const coord = timeScale.logicalToCoordinate(b.startBarIndex as Logical);
        if (coord != null) x = coord;
      }
      if (x == null && b.startTime) {
        const coord = timeScale.timeToCoordinate(b.startTime as UTCTimestamp);
        if (coord != null) x = coord;
      }
      if (x == null) x = 0;

      let xEnd: number | null = null;
      if (typeof b.endBarIndex === "number" && b.endBarIndex >= 0) {
        const coord = timeScale.logicalToCoordinate(b.endBarIndex as Logical);
        if (coord != null) xEnd = coord;
      }
      if (xEnd == null && b.endTime) {
        const coord = timeScale.timeToCoordinate(b.endTime as UTCTimestamp);
        if (coord != null) xEnd = coord;
      }
      if (xEnd == null) {
        const endLogical = n - 1 + (extraRightBars || 0);
        const coord = timeScale.logicalToCoordinate(endLogical as Logical);
        xEnd = coord != null ? coord : containerW;
      }

      const w = Math.max(xEnd - x, 12);

      list.push({
        id: b.id || `box-${i}`,
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(w),
        height: Math.round(h),
        color: b.color,
        borderColor: b.borderColor,
        label: b.label,
      });
    }

    setRenderedBoxes((prev) => {
      if (
        prev.length === list.length &&
        prev.every(
          (p, idx) =>
            p.id === list[idx]?.id &&
            p.x === list[idx]!.x &&
            p.y === list[idx]!.y &&
            p.width === list[idx]!.width &&
            p.height === list[idx]!.height,
        )
      ) {
        return prev;
      }
      return list;
    });
  }, [boxes, candles.length, extraRightBars, mainPaneHeight]);

  // Create chart once (recreate only if base height changes — not pane toggles)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      height: totalHeight,
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "rgba(148, 163, 184, 0.85)",
        fontSize: 11,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        panes: {
          separatorColor: "rgba(148, 163, 184, 0.18)",
          separatorHoverColor: "rgba(52, 211, 153, 0.45)",
          enableResize: true,
        },
      },
      grid: {
        vertLines: { color: "rgba(148, 163, 184, 0.06)" },
        horzLines: { color: "rgba(148, 163, 184, 0.08)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "rgba(52, 211, 153, 0.35)",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: "rgba(16, 185, 129, 0.85)",
        },
        horzLine: {
          color: "rgba(52, 211, 153, 0.35)",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: "rgba(16, 185, 129, 0.85)",
        },
      },
      rightPriceScale: {
        borderColor: "rgba(148, 163, 184, 0.12)",
        scaleMargins: { top: 0.08, bottom: 0.08 },
        autoScale: true,
      },
      timeScale: {
        borderColor: "rgba(148, 163, 184, 0.12)",
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 4,
        barSpacing: 6,
        minBarSpacing: 2,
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

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#34d399",
      downColor: "#f87171",
      borderUpColor: "#34d399",
      borderDownColor: "#f87171",
      wickUpColor: "#34d399",
      wickDownColor: "#f87171",
      priceLineVisible: true,
      lastValueVisible: true,
      priceFormat: {
        type: "price",
        precision: decimals,
        minMove: Math.pow(10, -decimals),
      },
      autoscaleInfoProvider: (
        original: () => {
          priceRange: { minValue: number; maxValue: number } | null;
        } | null,
      ) => {
        const base = original();
        if (!base?.priceRange) return base;
        return {
          priceRange: {
            minValue: base.priceRange.minValue,
            maxValue: base.priceRange.maxValue,
          },
        };
      },
    });

    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range) visibleRangeRef.current = range;
      updateMarkerOverlay();
      updateBoxOverlay();
    });

    chart.subscribeCrosshairMove((param) => {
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

      if (syncCrosshair && paneId && t != null) {
        crosshairBus.emit({
          sourcePaneId: paneId,
          time: t,
          price: raw.close,
        });
      }
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    candlesFingerprintRef.current = "";
    setReady(true);

    return () => {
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
      setReady(false);
    };
    // height base only — pane toggles resize via applyOptions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, paneId, syncCrosshair]);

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

  // Event-driven & interaction-bound overlay position sync
  useEffect(() => {
    if (!ready) return;

    updateMarkerOverlay();
    updateBoxOverlay();

    const chart = chartRef.current;
    if (chart) {
      chart.timeScale().subscribeVisibleLogicalRangeChange(updateBoxOverlay);
      chart.timeScale().subscribeVisibleLogicalRangeChange(updateMarkerOverlay);
    }

    const container = containerRef.current;
    if (!container) return;

    let rAfId: number | null = null;
    const handlePointerMove = (e: PointerEvent) => {
      if (e.buttons > 0) {
        if (rAfId !== null) cancelAnimationFrame(rAfId);
        rAfId = requestAnimationFrame(() => {
          updateMarkerOverlay();
          updateBoxOverlay();
        });
      }
    };

    container.addEventListener("pointermove", handlePointerMove);

    return () => {
      if (rAfId !== null) cancelAnimationFrame(rAfId);
      container.removeEventListener("pointermove", handlePointerMove);
      if (chart) {
        try {
          chart.timeScale().unsubscribeVisibleLogicalRangeChange(updateBoxOverlay);
          chart.timeScale().unsubscribeVisibleLogicalRangeChange(updateMarkerOverlay);
        } catch {
          /* ignore */
        }
      }
    };
  }, [ready, updateMarkerOverlay, updateBoxOverlay]);

  // Resize chart when oscillator panes open/close without full remount
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    try {
      chart.applyOptions({ autoSize: false, height: totalHeight });
    } catch {
      /* ignore */
    }
  }, [totalHeight, ready]);

  // Apply candle data (only when OHLC actually changes — not on overlay toggles)
  useEffect(() => {
    const series = candleSeriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart || !ready) return;

    const deduped = normalizeCandles(candles);
    if (deduped.length === 0) return;

    const fingerprint = `${deduped.length}:${deduped[0]!.time}:${deduped[deduped.length - 1]!.time}:${deduped[deduped.length - 1]!.close}`;
    const isSameSeries = fingerprint === candlesFingerprintRef.current;
    candlesFingerprintRef.current = fingerprint;

    try {
      series.setData(deduped);
    } catch {
      return;
    }

    if (!isSameSeries) {
      const saved = visibleRangeRef.current;
      if (
        saved &&
        Number.isFinite(saved.from) &&
        Number.isFinite(saved.to) &&
        saved.to - saved.from > 2
      ) {
        try {
          chart.timeScale().setVisibleLogicalRange(saved);
          return;
        } catch {
          /* fall through */
        }
      }
      const n = deduped.length;
      const from = Math.max(0, n - visibleBars);
      chart.timeScale().setVisibleLogicalRange({
        from: from - 0.5,
        to: n + (extraRightBars || 0) + 0.5,
      });
    }
  }, [candles, ready, visibleBars, extraRightBars]);

  // EMA / overlay lines on main pane — add/remove without remounting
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
            autoscaleInfoProvider: () => null,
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

  // Dynamically update Price Action overlay markers (Pinbar, Engulfing, Rejection)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;

    updateMarkerOverlay();
    const timeScale = chart.timeScale();
    try {
      timeScale.subscribeVisibleLogicalRangeChange(updateMarkerOverlay);
    } catch {
      /* ignore */
    }
    return () => {
      try {
        timeScale.unsubscribeVisibleLogicalRangeChange(updateMarkerOverlay);
      } catch {
        /* ignore */
      }
    };
  }, [ready, updateMarkerOverlay]);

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

  // Oscillator panes (RSI / MACD / ADX / ATR)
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

        // Reference lines (30/70 RSI, ADX 25…) — attach to first series of each pane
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
    <div className={cn("relative w-full", className)} data-slot="trading-chart">
      {show ? (
        <div className="glass-chip pointer-events-none absolute top-1 left-1 z-10 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-md px-2 py-1 font-mono text-[10px] sm:text-[11px]">
          <span className="text-muted-foreground">{show.time}</span>
          <span>
            <span className="text-muted-foreground">O</span>{" "}
            <span className={show.up ? "text-emerald-400" : "text-red-400"}>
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
            <span className={show.up ? "text-emerald-400" : "text-red-400"}>
              {show.c}
            </span>
          </span>
        </div>
      ) : null}

      <div
        ref={containerRef}
        style={{ height: totalHeight }}
        className="relative w-full overflow-hidden rounded-lg"
      >
        {/* Main chart overlays strictly clipped to the main candle pane to prevent bleeding into sub-panes */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden"
          style={{ height: mainPaneHeight }}
        >
          <svg className="pointer-events-none absolute inset-0 size-full overflow-hidden">
            <defs>
              <clipPath id="main-candle-pane-clip">
                <rect x="0" y="0" width="100%" height={mainPaneHeight} />
              </clipPath>
            </defs>
            <g clipPath="url(#main-candle-pane-clip)">
              {renderedBoxes.map((b) => (
                <g key={b.id}>
                  <rect
                    x={b.x}
                    y={b.y}
                    width={b.width}
                    height={b.height}
                    fill={b.color}
                    stroke={b.borderColor || "transparent"}
                    strokeWidth={1}
                    rx={2}
                  />
                  {b.label && b.width > 30 && b.y + 12 <= mainPaneHeight ? (
                    <text
                      x={Math.max(b.x + 6, 8)}
                      y={b.y + Math.min(13, Math.max(10, b.height / 2 + 3))}
                      fill={b.borderColor || "#f59e0b"}
                      fontSize={9}
                      fontWeight="bold"
                      fontFamily="monospace"
                      pointerEvents="none"
                      className="select-none opacity-95"
                    >
                      {b.label}
                    </text>
                  ) : null}
                </g>
              ))}
            </g>
          </svg>
          {renderedMarkers.map((m) => (
            <div
              key={m.id}
              style={{ left: `${m.x}px`, top: `${m.y}px` }}
              className={cn(
                "pointer-events-none absolute -translate-x-1/2 rounded-md px-1.5 py-0.5 text-[9px] font-bold tracking-tight shadow-md backdrop-blur-xs transition-transform duration-75 z-20",
                m.position === "belowBar"
                  ? "border border-emerald-500/40 bg-emerald-950/90 text-emerald-300 shadow-emerald-950/50"
                  : "border border-red-500/40 bg-red-950/90 text-red-300 shadow-red-950/50",
              )}
            >
              {m.position === "belowBar" ? "▲ " : "▼ "}
              {m.text}
            </div>
          ))}
        </div>
      </div>

      {(() => {
        const legendLines = lines.filter((l) => !l.key.startsWith("pp-") && !l.key.startsWith("bb-"));
        const pivotSegs = lines.filter((l) => l.key.startsWith("pp-")).length;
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
}
