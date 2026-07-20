"use client";

import { useId, useMemo } from "react";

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
};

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
  variant = "card",
}: CandlestickChartProps) {
  const { t } = useI18n();
  const gid = useId();
  const [yMin, yMax] = useMemo(() => candleYDomain(data), [data]);

  const pad = { top: 10, right: 10, bottom: 26, left: 48 };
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

  const plot = (
    <>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full text-muted-foreground"
        role="img"
        aria-label={title ?? "Candlestick chart"}
      >
        <defs>
          <linearGradient id={`${gid}-grid`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.1" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.03" />
          </linearGradient>
        </defs>

        {/* subtle plot fill */}
        <rect
          x={pad.left}
          y={pad.top}
          width={innerW}
          height={innerH}
          fill={`url(#${gid}-grid)`}
          rx={4}
        />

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
                strokeOpacity={0.12}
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
                strokeOpacity={0.9}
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

      <div className="mt-1.5 flex items-center justify-center gap-4 text-[10px] text-muted-foreground/80">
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
        <span className="tabular-nums opacity-60">
          Y {formatTick(yMin)}–{formatTick(yMax)}
        </span>
      </div>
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
      <CardContent className="pt-0">{plot}</CardContent>
    </Card>
  );
}
