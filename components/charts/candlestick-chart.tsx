"use client";

import { memo, useId, useMemo } from "react";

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

export type ChartOverlaySeries = {
  key: string;
  label?: string;
  color: string;
  /** Parallel to candle data; null/undefined skips the point */
  values: Array<number | null | undefined>;
  strokeWidth?: number;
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
  /** Line overlays aligned to candle index (EMA…) */
  overlays?: ChartOverlaySeries[];
  /** Expand Y domain to include overlay/level extremes */
  fitOverlays?: boolean;
  /** Show last OHLC read-out under chart */
  showLegend?: boolean;
  /** Max bars to plot visually on screen for clear candle body width (default 90) */
  maxDisplayBars?: number;
};

function formatTick(v: number) {
  if (Math.abs(v) >= 1000) return v.toFixed(0);
  if (Math.abs(v) >= 100) return v.toFixed(2);
  return v.toFixed(4);
}

function domainWithExtras(
  data: CandleDatum[],
  levels: ChartLevel[] | undefined,
  bands: ChartBand[] | undefined,
  overlays: ChartOverlaySeries[] | undefined,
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
  for (const o of overlays ?? []) {
    for (const v of o.values) {
      if (typeof v === "number" && !Number.isNaN(v)) {
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
    }
  }
  
  if (min === max) return [min - 1, max + 1];
  const pad = (max - min) * 0.06;
  return [min - pad, max + pad];
}

/**
 * Pure SVG candlestick chart with auto Y-domain, optional EMA overlays,
 * horizontal levels, and zone bands.
 */
export const CandlestickChart = memo(function CandlestickChart({
  id,
  title,
  description,
  data,
  className,
  upColor = "#34d399",
  downColor = "#f87171",
  height = 280,
  variant = "card",
  levels,
  bands,
  overlays,
  fitOverlays = true,
  showLegend = true,
  maxDisplayBars = 90,
}: CandlestickChartProps) {
  const { t } = useI18n();
  const gid = useId();

  // Slice data visually to ensure clear, readable candle body widths
  const displayData = useMemo(() => {
    if (data.length <= maxDisplayBars) return data;
    return data.slice(data.length - maxDisplayBars);
  }, [data, maxDisplayBars]);

  const slicedOverlays = useMemo(() => {
    if (!overlays) return undefined;
    const offset = data.length - displayData.length;
    if (offset <= 0) return overlays;
    return overlays.map((o) => ({
      ...o,
      values: o.values.slice(offset),
    }));
  }, [overlays, data.length, displayData.length]);

  const [yMin, yMax] = useMemo(
    () => domainWithExtras(displayData, levels, bands, slicedOverlays, fitOverlays),
    [displayData, levels, bands, slicedOverlays, fitOverlays],
  );

  const pad = { top: 12, right: levels?.some((l) => l.showLabel !== false) ? 56 : 12, bottom: 28, left: 52 };
  const width = 720;
  const innerW = width - pad.left - pad.right;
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

  const xLabelEvery = Math.max(1, Math.ceil(n / 7));

  const last = displayData.length ? displayData[displayData.length - 1] : null;

  const plot = (
    <>
      <svg
        viewBox={`0 0 ${width} ${height}`}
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
            if (!d || typeof d.open !== "number" || !Number.isFinite(d.open)) return null;
            const cx = pad.left + slot * i + slot / 2;
            const yHigh = yScale(d.high);
            const yLow = yScale(d.low);
            const yOpen = yScale(d.open);
            const yClose = yScale(d.close);
            const top = Math.min(yOpen, yClose);
            const h = Math.max(Math.abs(yClose - yOpen), 1);
            const color = d.isUp ? upColor : downColor;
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

        {/* Overlay lines (EMA) */}
        <g clipPath={`url(#${gid}-clip)`} fill="none">
          {(slicedOverlays ?? []).map((series) => {
            const parts: string[] = [];
            let started = false;
            for (let i = 0; i < displayData.length; i++) {
              const v = series.values[i];
              if (typeof v !== "number" || !Number.isFinite(v)) {
                started = false;
                continue;
              }
              const x = pad.left + slot * i + slot / 2;
              const y = yScale(v);
              if (!started) {
                parts.push(`M ${x} ${y}`);
                started = true;
              } else {
                parts.push(`L ${x} ${y}`);
              }
            }
            if (parts.length === 0) return null;
            return (
              <path
                key={series.key}
                d={parts.join(" ")}
                stroke={series.color}
                strokeWidth={series.strokeWidth ?? 1.35}
                strokeOpacity={0.92}
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                <title>{series.label ?? series.key}</title>
              </path>
            );
          })}
        </g>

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
          {(overlays ?? []).map((o) => (
            <span key={o.key} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-3 rounded-full"
                style={{ background: o.color }}
              />
              {o.label ?? o.key}
            </span>
          ))}
          {last ? (
            <span className="tabular-nums opacity-60">
              O {formatTick(last.open)} · H {formatTick(last.high)} · L{" "}
              {formatTick(last.low)} · C {formatTick(last.close)}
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
        "glass-surface w-full min-w-80",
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
