"use client";

import { memo, useMemo } from "react";
import dynamic from "next/dynamic";
import { LineStyle } from "lightweight-charts";

import type { DeskForecastResponse } from "@/lib/desk/forecast";
import type { CandleDatum } from "@/lib/forex/candle";
import type { AutoRegressionResult } from "@/lib/forex/indicators";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type {
  TradingCandle,
  TradingLine,
  TradingLevel,
  TradingBox,
} from "./trading-chart";

const TradingChart = dynamic(
  () => import("@/components/charts/trading-chart").then((m) => m.TradingChart),
  { ssr: false }
);

export type ForecastChartProps = {
  id: string;
  data: CandleDatum[];
  result: AutoRegressionResult;
  hybrid?: DeskForecastResponse["hybrid"];
  className?: string;
  height?: number;
  upColor?: string;
  downColor?: string;
  maxDisplayBars?: number;
};

const FIT_COLOR = "#60a5fa"; // blue-400
const FORECAST_COLOR = "#a855f7"; // purple-500 — matches PineScript forecast
const UCL_COLOR = "#a3e635"; // lime-400
const LCL_COLOR = "#f87171"; // red-400
const KALMAN_COLOR = "#2dd4bf"; // teal-400

function formatTick(v: number) {
  if (Math.abs(v) >= 1000) return v.toFixed(0);
  if (Math.abs(v) >= 100) return v.toFixed(2);
  return v.toFixed(4);
}

/**
 * Interactive TradingView forecast chart: nến thực tế + Kalman Filter + linear fit +
 * đường dự báo purple kéo dài tới tương lai + dải UCL/LCL + SMC target levels.
 */
export const ForecastChart = memo(function ForecastChart({
  id,
  data,
  result,
  hybrid,
  className,
  height = 540,
  maxDisplayBars = 120,
}: ForecastChartProps) {
  const { t } = useI18n();

  // Convert CandleDatum to TradingCandle
  const candles: TradingCandle[] = useMemo(() => {
    return data
      .filter((d) => d && typeof d.open === "number" && Number.isFinite(d.open))
      .map((d) => {
        const timeSec =
          d.time ??
          (d.timestamp
            ? d.timestamp > 1e12
              ? Math.floor(d.timestamp / 1000)
              : Math.floor(d.timestamp)
            : 0);
        return {
          time: timeSec,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        };
      })
      .filter((c) => c.time > 0);
  }, [data]);

  // Infer timeframe step in seconds
  const intervalSec = useMemo(() => {
    if (candles.length < 2) return 3600;
    const diff = candles[candles.length - 1]!.time - candles[candles.length - 2]!.time;
    return diff > 0 ? diff : 3600;
  }, [candles]);

  // Decimal precision based on price magnitude
  const decimals = useMemo(() => {
    const sample = candles[candles.length - 1]?.close ?? 0;
    const a = Math.abs(sample);
    if (a >= 1000) return 2;
    if (a >= 100) return 2;
    if (a >= 1) return 4;
    return 5;
  }, [candles]);

  // Construct lines and boxes for TradingView chart
  const { lines, levels, boxes } = useMemo(() => {
    if (!data.length || !candles.length) return { lines: [], levels: [], boxes: [] };

    const lastCandle = candles[candles.length - 1]!;
    const lastTime = lastCandle.time;

    // 1. Fit line (linear regression over fit window)
    const fitData: Array<{ time: number; value: number }> = [];
    for (const p of result.fit) {
      const bar = data[p.index];
      if (bar) {
        const timeSec =
          bar.time ??
          (bar.timestamp
            ? bar.timestamp > 1e12
              ? Math.floor(bar.timestamp / 1000)
              : Math.floor(bar.timestamp)
            : 0);
        if (timeSec > 0) {
          fitData.push({
            time: timeSec,
            value: p.value,
          });
        }
      }
    }

    const lastFitPt =
      fitData.length > 0
        ? fitData[fitData.length - 1]!
        : { time: lastTime, value: lastCandle.close };

    // 2. Forecast projection line (purple)
    const forecastData: Array<{ time: number; value: number }> = [];
    if (lastFitPt) forecastData.push(lastFitPt);
    result.forecast.forEach((p, j) => {
      forecastData.push({
        time: lastTime + (j + 1) * intervalSec,
        value: p.value,
      });
    });

    // 3. Upper Confidence Limit (lime, dashed)
    const uclData: Array<{ time: number; value: number }> = [];
    if (lastFitPt) uclData.push(lastFitPt);
    result.ucl.forEach((p, j) => {
      uclData.push({
        time: lastTime + (j + 1) * intervalSec,
        value: p.value,
      });
    });

    // 4. Lower Confidence Limit (red, dashed)
    const lclData: Array<{ time: number; value: number }> = [];
    if (lastFitPt) lclData.push(lastFitPt);
    result.lcl.forEach((p, j) => {
      lclData.push({
        time: lastTime + (j + 1) * intervalSec,
        value: p.value,
      });
    });

    const linesList: TradingLine[] = [
      {
        key: "fit",
        color: FIT_COLOR,
        data: fitData,
        lineWidth: 2,
        lineStyle: LineStyle.Solid,
      },
      {
        key: "forecast",
        color: FORECAST_COLOR,
        data: forecastData,
        lineWidth: 3,
        lineStyle: LineStyle.Solid,
        lastValueVisible: true,
      },
      {
        key: "ucl",
        color: UCL_COLOR,
        data: uclData,
        lineWidth: 1.5,
        lineStyle: LineStyle.Dashed,
      },
      {
        key: "lcl",
        color: LCL_COLOR,
        data: lclData,
        lineWidth: 1.5,
        lineStyle: LineStyle.Dashed,
      },
    ];

    // Optional Kalman Filter Trend Overlay
    if (hybrid?.kalmanPoints && hybrid.kalmanPoints.length) {
      const kalmanData: Array<{ time: number; value: number }> = [];
      for (const p of hybrid.kalmanPoints) {
        const bar = data[p.index];
        if (bar) {
          const timeSec =
            bar.time ??
            (bar.timestamp
              ? bar.timestamp > 1e12
                ? Math.floor(bar.timestamp / 1000)
                : Math.floor(bar.timestamp)
              : 0);
          if (timeSec > 0) {
            kalmanData.push({ time: timeSec, value: p.value });
          }
        }
      }
      if (kalmanData.length) {
        linesList.push({
          key: "kalman",
          color: KALMAN_COLOR,
          data: kalmanData,
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
        });
      }
    }

    const lastFc = result.forecast.length
      ? result.forecast[result.forecast.length - 1]
      : null;

    const levelList: TradingLevel[] = lastFc
      ? [
          {
            price: lastFc.value,
            title: `Target: ${formatTick(lastFc.value)}`,
            color: FORECAST_COLOR,
            dashed: true,
          },
        ]
      : [];

    const boxList: TradingBox[] = (hybrid?.smcBoxes || []).map((b) => ({
      id: b.id,
      top: b.top,
      bottom: b.bottom,
      startBarIndex: b.startBarIndex,
      endBarIndex: b.endBarIndex,
      color: b.color,
      borderColor: b.borderColor,
      label: b.label,
    }));

    return { lines: linesList, levels: levelList, boxes: boxList };
  }, [data, candles, result, hybrid, intervalSec]);

  const lastCandle = candles.length ? candles[candles.length - 1] : null;
  const lastForecast = result.forecast.length
    ? result.forecast[result.forecast.length - 1]
    : null;
  const lastUcl = result.ucl.length ? result.ucl[result.ucl.length - 1] : null;
  const lastLcl = result.lcl.length ? result.lcl[result.lcl.length - 1] : null;

  return (
    <div className={cn("w-full space-y-2", className)} data-tool-ui-id={id} data-slot="forecast-chart">
      {/* TradingView interactive canvas */}
      <div className="overflow-hidden rounded-xl border border-border/40 bg-background/60 shadow-inner">
        <TradingChart
          candles={candles}
          lines={lines}
          levels={levels}
          boxes={boxes}
          height={height}
          decimals={decimals}
          visibleBars={maxDisplayBars}
          extraRightBars={result.forecast.length + 5}
        />
      </div>

      {/* Legend & Summary Readout */}
      <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[11px] text-muted-foreground/80">
        {hybrid ? (
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-500 dark:text-emerald-400">
            Confluence {hybrid.confluenceScore}% ({hybrid.confluenceBias.toUpperCase()})
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span
            className="inline-block h-1 w-3 rounded-full"
            style={{ background: FIT_COLOR }}
          />
          R² {formatTick(result.r2)}
        </span>
        {hybrid?.kalmanPoints?.length ? (
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span
              className="inline-block h-1 w-3 rounded-full"
              style={{ background: KALMAN_COLOR }}
            />
            Kalman
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span
            className="inline-block h-1 w-3 rounded-full"
            style={{ background: FORECAST_COLOR }}
          />
          {t.forecast.forecastZone}
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span
            className="inline-block h-1 w-3 rounded-full"
            style={{ background: UCL_COLOR }}
          />
          UCL
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span
            className="inline-block h-1 w-3 rounded-full"
            style={{ background: LCL_COLOR }}
          />
          LCL
        </span>
        {hybrid?.dxyCorrelation !== null && hybrid?.dxyCorrelation !== undefined ? (
          <span className="font-mono tabular-nums opacity-80">
            DXY r: {hybrid.dxyCorrelation.toFixed(2)}
          </span>
        ) : null}
        {lastCandle ? (
          <span className="font-mono tabular-nums opacity-75">
            C {formatTick(lastCandle.close)}
          </span>
        ) : null}
        {lastForecast && lastUcl && lastLcl ? (
          <span className="font-mono tabular-nums opacity-75">
            → {formatTick(lastForecast.value)} ({formatTick(lastLcl.value)}–{formatTick(lastLcl.value)})
          </span>
        ) : null}
      </div>
    </div>
  );
});
