"use client";

import { memo, useId, useMemo } from "react";

import type { CandleDatum } from "@/lib/forex/candle";
import type { AutoRegressionResult } from "@/lib/forex/indicators";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type ForecastChartProps = {
  id: string;
  data: CandleDatum[];
  result: AutoRegressionResult;
  className?: string;
  height?: number;
  upColor?: string;
  downColor?: string;
  /** Max candles plotted on screen (default 100) */
  maxDisplayBars?: number;
};

const FIT_COLOR = "#60a5fa"; // blue-400
const FORECAST_COLOR = "#a855f7"; // purple-500 — matches the PineScript indicator
const UCL_COLOR = "#a3e635"; // lime-400
const LCL_COLOR = "#f87171"; // red-400

function formatTick(v: number) {
  if (Math.abs(v) >= 1000) return v.toFixed(0);
  if (Math.abs(v) >= 100) return v.toFixed(2);
  return v.toFixed(4);
}

/**
 * SVG forecast chart: candles + regression fit + purple projection line
 * extending into the future + UCL/LCL confidence band.
 * X axis is bar-index based; the forecast region is appended after the last
 * real candle with a soft backdrop and a dashed boundary.
 */
export const ForecastChart = memo(function ForecastChart({
  id,
  data,
  result,
  className,
  height = 300,
  upColor = "#34d399",
  downColor = "#f87171",
  maxDisplayBars = 100,
}: ForecastChartProps) {
  const { t } = useI18n();
  const gid = useId();

  const displayData = useMemo(() => {
    if (data.length <= maxDisplayBars) return data;
    return data.slice(data.length - maxDisplayBars);
  }, [data, maxDisplayBars]);

  const displayStart = data.length - displayData.length;
  const forecast = result.forecast;
  const F = forecast.length;
  const N = Math.max(displayData.length, 1);

  const { yMin, yMax } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const d of displayData) {
      min = Math.min(min, d.low);
      max = Math.max(max, d.high);
    }
    for (const p of result.fit) {
      if (p.index < displayStart || p.index >= displayStart + N) continue;
      min = Math.min(min, p.value);
      max = Math.max(max, p.value);
    }
    for (const p of forecast) {
      min = Math.min(min, p.value, result.ucl[0]?.value ?? p.value, result.lcl[0]?.value ?? p.value);
      max = Math.max(max, p.value, result.ucl[0]?.value ?? p.value, result.lcl[0]?.value ?? p.value);
    }
    if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
      return { yMin: min - 1, yMax: max + 1 };
    }
    const pad = (max - min) * 0.06;
    return { yMin: min - pad, yMax: max + pad };
  }, [displayData, result, forecast, displayStart, N]);

  const pad = { top: 14, right: 14, bottom: 26, left: 52 };
  const width = 720;
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const yScale = (v: number) =>
    pad.top + ((yMax - v) / (yMax - yMin || 1)) * innerH;

  const total = N + F;
  const slot = innerW / total;
  const bodyW = Math.max(Math.min(slot * 0.68, 12), 2.5);
  const rx = bodyW > 4 ? 1 : 0;
  const wickWidth = bodyW <= 3.5 ? 1 : 1.25;

  const candleX = (i: number) => pad.left + slot * i + slot / 2;
  const forecastX = (j: number) => pad.left + slot * (N + j) + slot / 2;
  const boundaryX = pad.left + slot * N;

  const yTicks = 5;
  const ticks = Array.from({ length: yTicks }, (_, i) => {
    return yMin + ((yMax - yMin) * i) / (yTicks - 1);
  });
  const xLabelEvery = Math.max(1, Math.ceil(N / 7));

  const lastForecast = forecast.length ? forecast[forecast.length - 1] : null;
  const lastUcl = result.ucl.length ? result.ucl[result.ucl.length - 1] : null;
  const lastLcl = result.lcl.length ? result.lcl[result.lcl.length - 1] : null;

  // fit polyline within the displayed window
  const fitParts: string[] = [];
  for (const p of result.fit) {
    if (p.index < displayStart || p.index >= displayStart + N) continue;
    const x = candleX(p.index - displayStart);
    const y = yScale(p.value);
    fitParts.push(`${fitParts.length === 0 ? "M" : "L"} ${x} ${y}`);
  }

  const fcParts = forecast.map(
    (p, j) => `${j === 0 ? "M" : "L"} ${forecastX(j)} ${yScale(p.value)}`,
  );
  const uclParts = result.ucl.map(
    (p, j) => `${j === 0 ? "M" : "L"} ${forecastX(j)} ${yScale(p.value)}`,
  );
  const lclParts = result.lcl.map(
    (p, j) => `${j === 0 ? "M" : "L"} ${forecastX(j)} ${yScale(p.value)}`,
  );

  // filled band between lcl and ucl (lcl forward, ucl reversed, closed)
  const bandPath = (() => {
    if (result.lcl.length < 2 || result.ucl.length < 2) return null;
    const pts: string[] = [];
    result.lcl.forEach((p, j) => {
      pts.push(`${j === 0 ? "M" : "L"} ${forecastX(j)} ${yScale(p.value)}`);
    });
    for (let j = result.ucl.length - 1; j >= 0; j--) {
      pts.push(`L ${forecastX(j)} ${yScale(result.ucl[j]!.value)}`);
    }
    pts.push("Z");
    return pts.join(" ");
  })();

  const lastCandle = displayData.length
    ? displayData[displayData.length - 1]
    : null;

  return (
    <div className={cn("w-full", className)} data-tool-ui-id={id} data-slot="forecast-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full text-muted-foreground"
        role="img"
        aria-label={t.forecast.title}
      >
        <defs>
          <linearGradient id={`${gid}-grid`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.08" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
          </linearGradient>
          <clipPath id={`${gid}-clip`}>
            <rect x={pad.left} y={pad.top} width={innerW} height={innerH} />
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

        <g clipPath={`url(#${gid}-clip)`}>
          {/* Forecast zone backdrop + boundary */}
          <rect
            x={boundaryX}
            y={pad.top}
            width={Math.max(innerW - (boundaryX - pad.left), 1)}
            height={innerH}
            fill="#a855f7"
            opacity={0.05}
          />
          <line
            x1={boundaryX}
            x2={boundaryX}
            y1={pad.top}
            y2={pad.top + innerH}
            stroke="#a855f7"
            strokeWidth={1}
            strokeOpacity={0.35}
            strokeDasharray="3 3"
          />

          {/* Candles */}
          {displayData.map((d, i) => {
            if (!d || typeof d.open !== "number" || !Number.isFinite(d.open))
              return null;
            const cx = candleX(i);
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

          {/* Confidence band (forecast region) */}
          {bandPath ? (
            <path d={bandPath} fill="#a855f7" opacity={0.09} stroke="none" />
          ) : null}
          {uclParts.length > 1 ? (
            <path
              d={uclParts.join(" ")}
              fill="none"
              stroke={UCL_COLOR}
              strokeWidth={1.25}
              strokeOpacity={0.85}
              strokeDasharray="4 3"
            />
          ) : null}
          {lclParts.length > 1 ? (
            <path
              d={lclParts.join(" ")}
              fill="none"
              stroke={LCL_COLOR}
              strokeWidth={1.25}
              strokeOpacity={0.85}
              strokeDasharray="4 3"
            />
          ) : null}

          {/* Regression fit line over the candles */}
          {fitParts.length > 1 ? (
            <path
              d={fitParts.join(" ")}
              fill="none"
              stroke={FIT_COLOR}
              strokeWidth={1.5}
              strokeOpacity={0.9}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}

          {/* Purple projection line */}
          {fcParts.length > 1 ? (
            <path
              d={fcParts.join(" ")}
              fill="none"
              stroke={FORECAST_COLOR}
              strokeWidth={3}
              strokeOpacity={0.95}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}

          {/* Last forecast point + label */}
          {lastForecast ? (
            <g>
              <circle
                cx={forecastX(F - 1)}
                cy={yScale(lastForecast.value)}
                r={4}
                fill={FORECAST_COLOR}
                stroke="currentColor"
                strokeWidth={1.25}
                strokeOpacity={0.35}
              />
              <text
                x={forecastX(F - 1)}
                y={yScale(lastForecast.value) - 8}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill={FORECAST_COLOR}
                className="tabular-nums"
              >
                {formatTick(lastForecast.value)}
              </text>
            </g>
          ) : null}

          {/* Forecast zone label */}
          {F > 0 ? (
            <text
              x={boundaryX + 6}
              y={pad.top + 11}
              fontSize={9}
              fontWeight={600}
              fill={FORECAST_COLOR}
              opacity={0.8}
            >
              {t.forecast.forecastZone}
            </text>
          ) : null}
        </g>

        {/* X labels (candle timestamps) */}
        {displayData.map((d, i) => {
          if (i % xLabelEvery !== 0 && i !== N - 1) return null;
          return (
            <text
              key={`x-${i}`}
              x={candleX(i)}
              y={height - 6}
              textAnchor="middle"
              fontSize={9}
              fill="currentColor"
              opacity={0.5}
              className="tabular-nums"
            >
              {d.t}
            </text>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[10px] text-muted-foreground/80">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-3 rounded-full"
            style={{ background: FIT_COLOR }}
          />
          R² {formatTick(result.r2)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-3 rounded-full"
            style={{ background: FORECAST_COLOR }}
          />
          {t.forecast.forecastZone}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-3 rounded-full"
            style={{ background: UCL_COLOR }}
          />
          UCL
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-3 rounded-full"
            style={{ background: LCL_COLOR }}
          />
          LCL
        </span>
        {lastCandle ? (
          <span className="tabular-nums opacity-60">
            C {formatTick(lastCandle.close)}
          </span>
        ) : null}
        {lastForecast && lastUcl && lastLcl ? (
          <span className="tabular-nums opacity-60">
            → {formatTick(lastForecast.value)} ({formatTick(lastLcl.value)}–
            {formatTick(lastUcl.value)})
          </span>
        ) : null}
      </div>
    </div>
  );
});
