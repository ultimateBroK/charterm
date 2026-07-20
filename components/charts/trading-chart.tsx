"use client";

import { useEffect, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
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
};

export type TradingChartProps = {
  candles: TradingCandle[];
  lines?: TradingLine[];
  levels?: TradingLevel[];
  height?: number;
  decimals?: number;
  className?: string;
  /** Initial visible bars from the right (rest via scroll/zoom) */
  visibleBars?: number;
};

type HoverInfo = {
  time: string;
  o: string;
  h: string;
  l: string;
  c: string;
  up: boolean;
};

function fmtPrice(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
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
  const data = candles
    .filter((c) => Number.isFinite(c.time) && c.time > 0)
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
  const pts = data
    .filter((d) => Number.isFinite(d.value) && Number.isFinite(d.time) && d.time > 0)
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

/**
 * Interactive TradingView lightweight-charts candlestick:
 * scroll / pinch-zoom / crosshair — suitable for 1k+ bars.
 *
 * Overlay updates (EMA lines / price levels) must NOT remount the chart or
 * reset the visible range — that was blanking the view when switching
 * Clean / Trend / SMC presets.
 */
export function TradingChart({
  candles,
  lines = [],
  levels = [],
  height = 460,
  decimals = 2,
  className,
  visibleBars = 120,
}: TradingChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lineSeriesRef = useRef<Map<string, ISeriesApi<"Line">>>(new Map());
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const visibleRangeRef = useRef<LogicalRange | null>(null);
  const candlesFingerprintRef = useRef<string>("");
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [ready, setReady] = useState(false);

  // Create chart once (recreate only if height changes)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      height,
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "rgba(148, 163, 184, 0.85)",
        fontSize: 11,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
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
        // Keep candles readable when many price-lines (SMC) are toggled on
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
      // Autoscale from candle OHLC only — ignore overlay price lines / far levels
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
      priceLinesRef.current = [];
      setReady(false);
    };
    // height only — decimals captured at create for crosshair labels (recreate rare)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height]);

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

    // Only set initial / new-data window — preserve pan/zoom when overlays change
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
        to: n + 0.5,
      });
    }
  }, [candles, ready, visibleBars]);

  // EMA / overlay lines — add/remove without remounting chart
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
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
            // Don't let EMA force price scale away from candles
            autoscaleInfoProvider: () => null,
          });
          map.set(line.key, s);
        } else {
          s.applyOptions({
            color: line.color,
            lineWidth: (line.lineWidth ?? 1) as 1 | 2 | 3 | 4,
          });
        }
        const pts = normalizeLinePoints(line.data);
        s.setData(pts);
      } catch {
        // Drop broken series so next toggle can recreate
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
  }, [lines, ready]);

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
        className="glass-chip pointer-events-none absolute top-1 right-1 z-10 rounded-md px-1.5 py-0.5 text-[9px] tracking-wide text-muted-foreground/70 uppercase"
        title="Scroll to pan · wheel/pinch to zoom"
      >
        scroll · zoom
      </div>

      <div
        ref={containerRef}
        style={{ height }}
        className="w-full overflow-hidden rounded-lg"
      />

      {(() => {
        // Legend: EMA lines only — pivot history can be dozens of short segments
        const legendLines = lines.filter((l) => !l.key.startsWith("pp-"));
        const pivotSegs = lines.filter((l) => l.key.startsWith("pp-")).length;
        if (legendLines.length === 0 && pivotSegs === 0) {
          return (
            <div className="mt-1.5 text-center text-[10px] tabular-nums text-muted-foreground/60">
              {candles.length} bars · scroll to pan · wheel to zoom
            </div>
          );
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
            {pivotSegs > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ background: "rgba(251, 140, 0, 0.95)" }}
                />
                Fib pivots
              </span>
            ) : null}
            <span className="tabular-nums opacity-50">
              {candles.length} bars
            </span>
          </div>
        );
      })()}
    </div>
  );
}
