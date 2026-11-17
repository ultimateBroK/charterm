"use client";

import { memo, useEffect, useId, useMemo, useRef, useState } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  candleYDomain,
  type CandleDatum,
} from "@/lib/forex/candle";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { RollingNumber } from "@/components/panelui/rolling-number";

export type { CandleDatum };

export type ChartLevel = {
  price: number;
  label?: string;
  color?: string;
  /** dashed default for reference lines */
  dashed?: boolean;
  /** show label on right edge */
  showLabel?: boolean;
};

export type ChartBand = {
  top: number;
  bottom: number;
  color?: string;
  opacity?: number;
  label?: string;
};

export type CandlestickChartProps = {
  id: string;
  title?: string;
  description?: string;
  data: CandleDatum[];
  className?: string;
  upColor?: string;
  downColor?: string;
  height?: number;
  /**
   * `card` — standalone chrome (chat tools).
   * `bare` — plot only, for embedding inside DeskCard (no double borders).
   */
  variant?: "card" | "bare";
  /** Horizontal reference lines (pivot, S/R, liquidity…) */
  levels?: ChartLevel[];
  /** Filled price zones (FVG, order blocks, dealing range) */
  bands?: ChartBand[];
  /** Expand Y domain to include level/band extremes */
  fitOverlays?: boolean;
  /** Show last OHLC read-out under chart */
  showLegend?: boolean;
  /** Max bars to plot visually on screen for clear candle body width (default 90) */
  maxDisplayBars?: number;
};

function tickDecimals(v: number) {
  if (Math.abs(v) >= 1000) return 0;
  if (Math.abs(v) >= 100) return 2;
  return 4;
}

function formatTick(v: number) {
  return v.toFixed(tickDecimals(v));
}

function domainWithExtras(
  data: CandleDatum[],
  levels: ChartLevel[] | undefined,
  bands: ChartBand[] | undefined,
  fit = true,
): [number, number] {
  let [min, max] = candleYDomain(data);
  if (!fit) return [min, max];

  for (const l of levels ?? []) {
    if (!Number.isNaN(l.price)) {
      min = Math.min(min, l.price);
      max = Math.max(max, l.price);
    }
  }
  for (const b of bands ?? []) {
    if (!Number.isNaN(b.top) && !Number.isNaN(b.bottom)) {
      min = Math.min(min, b.top, b.bottom);
      max = Math.max(max, b.top, b.bottom);
    }
  }
  
  if (min === max) return [min - 1, max + 1];
  const pad = (max - min) * 0.06;
  return [min - pad, max + pad];
}

/**
 * Pure SVG candlestick chart with auto Y-domain, horizontal levels,
 * and zone bands.
 */
export const CandlestickChart = memo(function CandlestickChart({
  id,
  title,
  description,
  data,
  className,
  upColor = "#00d67d",
  downColor = "#ff4660",
  height = 280,
  variant = "card",
  levels,
  bands,
  fitOverlays = true,
  showLegend = true,
  maxDisplayBars = 90,
}: CandlestickChartProps) {
  const { t } = useI18n();
  const gid = useId();


  const containerRef = useRef<SVGSVGElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(720);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) setMeasuredWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const effectiveMaxBars = useMemo(() => {
    if (measuredWidth < 480) return Math.min(maxDisplayBars, 40);
    if (measuredWidth < 768) return Math.min(maxDisplayBars, 65);
    return maxDisplayBars;
  }, [maxDisplayBars, measuredWidth]);

  // Slice data visually to ensure clear, readable candle body widths
  const displayData = useMemo(() => {
    if (data.length <= effectiveMaxBars) return data;
    return data.slice(data.length - effectiveMaxBars);
  }, [data, effectiveMaxBars]);

  const [yMin, yMax] = useMemo(
    () => domainWithExtras(displayData, levels, bands, fitOverlays),
    [displayData, levels, bands, fitOverlays],
  );

  const isCompactWidth = measuredWidth < 480;
  const pad = {
    top: 12,
    right: levels?.some((l) => l.showLabel !== false) ? (isCompactWidth ? 46 : 56) : 12,
    bottom: 28,
    left: isCompactWidth ? 42 : 52,
  };
  const width = measuredWidth;
  const innerW = Math.max(120, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;

  const yScale = (v: number) =>
    pad.top + ((yMax - v) / (yMax - yMin || 1)) * innerH;

  const n = Math.max(displayData.length, 1);
  const slot = innerW / n;
  const bodyW = Math.max(Math.min(slot * 0.68, 12), 2.5);
  const rx = bodyW > 4 ? 1 : 0; // Crisp rectangle bodies when narrow
  const wickWidth = bodyW <= 3.5 ? 1 : 1.25;

  const yTicks = 5;
  const ticks = Array.from({ length: yTicks }, (_, i) => {
    return yMin + ((yMax - yMin) * i) / (yTicks - 1);
  });

  const xLabelEvery = Math.max(1, Math.ceil(n / (isCompactWidth ? 4 : 7)));

  const last = displayData.length ? displayData[displayData.length - 1] : null;
  const activeBar =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < displayData.length
      ? displayData[hoveredIdx]!
      : last;

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = containerRef.current;
    if (!svg || displayData.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    if (svgX < pad.left || svgX > width - pad.right) {
      setHoveredIdx(null);
      return;
    }
    const idx = Math.max(0, Math.min(displayData.length - 1, Math.floor((svgX - pad.left) / slot)));
    setHoveredIdx((prev) => (prev === idx ? prev : idx));
  };

  const plot = (
    <>
      <svg
        ref={containerRef}
        viewBox={`0 0 ${width} ${height}`}
        onMouseMove={handleSvgMouseMove}
        onMouseLeave={() => setHoveredIdx(null)}
        className="h-auto w-full text-muted-foreground transition-all duration-300 animate-in fade-in-50 duration-500"
        role="img"
        aria-label={title ?? "Candlestick chart"}
      >
        <defs>
          <linearGradient id={`${gid}-grid`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.08" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
          </linearGradient>
          <clipPath id={`${gid}-clip`}>
            <rect
              x={pad.left}
              y={pad.top}
              width={innerW}
              height={innerH}
            />
          </clipPath>
        </defs>

        <rect
          x={pad.left}
          y={pad.top}
          width={innerW}
          height={innerH}
          fill={`url(#${gid}-grid)`}
          rx={4}
        />

        {/* Zone bands (behind candles) */}
        <g clipPath={`url(#${gid}-clip)`}>
          {(bands ?? []).map((b, i) => {
            const top = Math.min(b.top, b.bottom);
            const bot = Math.max(b.top, b.bottom);
            const y1 = yScale(bot);
            const y2 = yScale(top);
            const h = Math.max(y2 - y1, 1);
            return (
              <rect
                key={`band-${i}`}
                x={pad.left}
                y={y1}
                width={innerW}
                height={h}
                fill={b.color ?? "#a78bfa"}
                opacity={b.opacity ?? 0.12}
              >
                {b.label ? <title>{b.label}</title> : null}
              </rect>
            );
          })}
        </g>

        {/* Grid + y ticks */}
        {ticks.map((tick, i) => {
          const y = yScale(tick);
          return (
            <g key={i}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.1}
                strokeDasharray="3 4"
              />
              <text
                x={pad.left - 6}
                y={y + 3}
                textAnchor="end"
                fontSize={10}
                fill="currentColor"
                opacity={0.55}
                className="tabular-nums"
              >
                {formatTick(tick)}
              </text>
            </g>
          );
        })}

        {/* Horizontal levels */}
        <g clipPath={`url(#${gid}-clip)`}>
          {(levels ?? []).map((lvl, i) => {
            if (!Number.isFinite(lvl.price)) return null;
            if (lvl.price < yMin || lvl.price > yMax) return null;
            const y = yScale(lvl.price);
            const color = lvl.color ?? "#94a3b8";
            return (
              <g key={`lvl-${i}`}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke={color}
                  strokeWidth={1}
                  strokeOpacity={0.85}
                  strokeDasharray={lvl.dashed === false ? undefined : "4 3"}
                />
              </g>
            );
          })}
        </g>

        {/* Level labels (outside clip, right rail) */}
        {(levels ?? []).map((lvl, i) => {
          if (lvl.showLabel === false) return null;
          if (!Number.isFinite(lvl.price)) return null;
          if (lvl.price < yMin || lvl.price > yMax) return null;
          const y = yScale(lvl.price);
          const color = lvl.color ?? "#94a3b8";
          return (
            <text
              key={`llab-${i}`}
              x={width - pad.right + 4}
              y={y + 3}
              fontSize={8}
              fill={color}
              opacity={0.9}
              className="tabular-nums"
            >
              {lvl.label ?? formatTick(lvl.price)}
            </text>
          );
        })}

        {/* Candles */}
        <g clipPath={`url(#${gid}-clip)`}>
          {displayData.map((d, i) => {
            if (
              !d ||
              typeof d.open !== "number" ||
              !Number.isFinite(d.open) ||
              !Number.isFinite(d.high) ||
              !Number.isFinite(d.low) ||
              !Number.isFinite(d.close) ||
              d.open <= 0 ||
              d.high <= 0 ||
              d.low <= 0 ||
              d.close <= 0
            ) {
              return null;
            }
            const cx = pad.left + slot * i + slot / 2;
            const cleanHigh = Math.max(d.high, d.open, d.close);
            const cleanLow = Math.min(d.low, d.open, d.close);
            const yHigh = yScale(cleanHigh);
            const yLow = yScale(cleanLow);
            const yOpen = yScale(d.open);
            const yClose = yScale(d.close);
            const top = Math.min(yOpen, yClose);
            const h = Math.max(Math.abs(yClose - yOpen), 1);
            const color = (d.isUp ?? d.close >= d.open) ? upColor : downColor;
            return (
              <g key={i}>
                <line
                  x1={cx}
                  x2={cx}
                  y1={yHigh}
                  y2={yLow}
                  stroke={color}
                  strokeWidth={wickWidth}
                  strokeOpacity={0.9}
                />
                <rect
                  x={cx - bodyW / 2}
                  y={top}
                  width={bodyW}
                  height={h}
                  fill={color}
                  rx={rx}
                >
                  <title>{`${d.t} O:${d.open} H:${d.high} L:${d.low} C:${d.close}`}</title>
                </rect>
              </g>
            );
          })}
        </g>

        {/* Hover crosshair */}
        {hoveredIdx !== null && activeBar ? (
          <g className="pointer-events-none">
            <line
              x1={pad.left + slot * hoveredIdx + slot / 2}
              x2={pad.left + slot * hoveredIdx + slot / 2}
              y1={pad.top}
              y2={pad.top + innerH}
              stroke="currentColor"
              strokeOpacity={0.35}
              strokeDasharray="3 3"
            />
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yScale(activeBar.close)}
              y2={yScale(activeBar.close)}
              stroke="currentColor"
              strokeOpacity={0.25}
              strokeDasharray="3 3"
            />
          </g>
        ) : null}

        {/* X labels */}
        {displayData.map((d, i) => {
          if (i % xLabelEvery !== 0 && i !== displayData.length - 1) return null;
          const cx = pad.left + slot * i + slot / 2;
          return (
            <text
              key={`x-${i}`}
              x={cx}
              y={height - 6}
              textAnchor="middle"
              fontSize={9}
              fill="currentColor"
              opacity={0.5}
            >
              {d.t}
            </text>
          );
        })}
      </svg>

      {showLegend ? (
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[10px] text-muted-foreground/80">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block size-2 rounded-[2px]"
              style={{ background: upColor }}
            />
            {t.chart.up}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block size-2 rounded-[2px]"
              style={{ background: downColor }}
            />
            {t.chart.down}
          </span>
          {activeBar ? (
            <span className="tabular-nums opacity-75 inline-flex flex-wrap items-baseline gap-x-1">
              {hoveredIdx !== null ? <span>{activeBar.t} ·</span> : null}
              <span>O</span>
              <RollingNumber
                value={activeBar.open}
                format={{
                  minimumFractionDigits: tickDecimals(activeBar.open),
                  maximumFractionDigits: tickDecimals(activeBar.open),
                  useGrouping: false,
                }}
                duration={200}
              />
              <span>· H</span>
              <RollingNumber
                value={activeBar.high}
                format={{
                  minimumFractionDigits: tickDecimals(activeBar.high),
                  maximumFractionDigits: tickDecimals(activeBar.high),
                  useGrouping: false,
                }}
                duration={200}
              />
              <span>· L</span>
              <RollingNumber
                value={activeBar.low}
                format={{
                  minimumFractionDigits: tickDecimals(activeBar.low),
                  maximumFractionDigits: tickDecimals(activeBar.low),
                  useGrouping: false,
                }}
                duration={200}
              />
              <span>· C</span>
              <RollingNumber
                value={activeBar.close}
                format={{
                  minimumFractionDigits: tickDecimals(activeBar.close),
                  maximumFractionDigits: tickDecimals(activeBar.close),
                  useGrouping: false,
                }}
                duration={200}
              />
            </span>
          ) : (
            <span className="tabular-nums opacity-60">
              Y {formatTick(yMin)}–{formatTick(yMax)}
            </span>
          )}
        </div>
      ) : null}
    </>
  );

  if (variant === "bare") {
    return (
      <div
        className={cn("w-full", className)}
        data-tool-ui-id={id}
        data-slot="candlestick-chart"
      >
        {plot}
      </div>
    );
  }

  return (
    <Card
      className={cn(
        "glass-surface w-full min-w-0",
        className,
      )}
      data-tool-ui-id={id}
      data-slot="candlestick-chart"
    >
      {(title || description) && (
        <CardHeader className="pb-2">
          {title ? (
            <CardTitle className="text-pretty text-base">{title}</CardTitle>
          ) : null}
          {description ? (
            <CardDescription className="text-pretty">
              {description}
            </CardDescription>
          ) : null}
        </CardHeader>
      )}
      <CardContent className="pt-0">{plot}</CardContent>
    </Card>
  );
});
