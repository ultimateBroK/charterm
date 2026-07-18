"use client";

import { useId, useMemo } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type CandleDatum = {
  t: string;
  open: number;
  high: number;
  low: number;
  close: number;
  isUp: boolean;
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
};

function domainOf(data: CandleDatum[]): [number, number] {
  if (data.length === 0) return [0, 1];
  let min = Infinity;
  let max = -Infinity;
  for (const d of data) {
    min = Math.min(min, d.low);
    max = Math.max(max, d.high);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    const pad = Math.abs(min) * 0.01 || 1;
    return [min - pad, max + pad];
  }
  const pad = (max - min) * 0.1;
  return [min - pad, max + pad];
}

function formatTick(v: number) {
  if (Math.abs(v) >= 1000) return v.toFixed(0);
  if (Math.abs(v) >= 10) return v.toFixed(2);
  return v.toPrecision(4);
}

/**
 * Pure SVG candlestick chart with auto Y-domain (fixes flat charts when price >> 0).
 */
export function CandlestickChart({
  id,
  title,
  description,
  data,
  className,
  upColor = "#34d399",
  downColor = "#f87171",
  height = 280,
}: CandlestickChartProps) {
  const gid = useId();
  const [yMin, yMax] = useMemo(() => domainOf(data), [data]);

  const pad = { top: 12, right: 12, bottom: 28, left: 52 };
  const width = 640;
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const yScale = (v: number) =>
    pad.top + ((yMax - v) / (yMax - yMin || 1)) * innerH;

  const n = Math.max(data.length, 1);
  const slot = innerW / n;
  const bodyW = Math.max(Math.min(slot * 0.62, 10), 2);

  const yTicks = 5;
  const ticks = Array.from({ length: yTicks }, (_, i) => {
    const t = yMin + ((yMax - yMin) * i) / (yTicks - 1);
    return t;
  });

  // sparse x labels
  const xLabelEvery = Math.max(1, Math.ceil(n / 6));

  return (
    <Card
      className={cn(
        "w-full min-w-80 border-emerald-500/20 bg-card/80 backdrop-blur",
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
      <CardContent className="pt-0">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full text-muted-foreground"
          role="img"
          aria-label={title ?? "Candlestick chart"}
        >
          <defs>
            <linearGradient id={`${gid}-grid`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.12" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.04" />
            </linearGradient>
          </defs>

          {/* grid + y ticks */}
          {ticks.map((t, i) => {
            const y = yScale(t);
            return (
              <g key={i}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.15}
                  strokeDasharray="3 3"
                />
                <text
                  x={pad.left - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize={10}
                  fill="currentColor"
                  opacity={0.7}
                >
                  {formatTick(t)}
                </text>
              </g>
            );
          })}

          {/* candles */}
          {data.map((d, i) => {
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
                  strokeWidth={1.25}
                />
                <rect
                  x={cx - bodyW / 2}
                  y={top}
                  width={bodyW}
                  height={h}
                  fill={color}
                  rx={1}
                >
                  <title>{`${d.t} O:${d.open} H:${d.high} L:${d.low} C:${d.close}`}</title>
                </rect>
              </g>
            );
          })}

          {/* x labels */}
          {data.map((d, i) => {
            if (i % xLabelEvery !== 0 && i !== data.length - 1) return null;
            const cx = pad.left + slot * i + slot / 2;
            return (
              <text
                key={`x-${i}`}
                x={cx}
                y={height - 8}
                textAnchor="middle"
                fontSize={9}
                fill="currentColor"
                opacity={0.65}
              >
                {d.t}
              </text>
            );
          })}
        </svg>

        <div className="mt-1 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block size-2.5 rounded-sm"
              style={{ background: upColor }}
            />
            Up
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block size-2.5 rounded-sm"
              style={{ background: downColor }}
            />
            Down
          </span>
          <span className="opacity-60">
            Y: {formatTick(yMin)} – {formatTick(yMax)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function barsToCandleData(
  bars: Array<{
    timestamp: number;
    open: number;
    high: number;
    low: number;
    close: number;
  }>,
  labelFn: (ts: number) => string,
): CandleDatum[] {
  return bars.map((b) => ({
    t: labelFn(b.timestamp),
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    isUp: b.close >= b.open,
  }));
}
