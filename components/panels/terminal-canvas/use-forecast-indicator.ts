"use client";

import { useEffect, useRef, useState } from "react";
import type { TradingCandle } from "@/lib/charts/types";
import type { IndicatorParams } from "@/lib/desk/indicator-params";
import type { ForecastResult } from "@/lib/desk/forecast-indicator";

export interface UseForecastIndicatorOptions {
  enabled: boolean;
  candles: TradingCandle[];
  symbol: string;
  timeframe: string;
  params: IndicatorParams["forecast"];
  isReplayActive: boolean;
}

export function useForecastIndicator({
  enabled,
  candles,
  symbol,
  timeframe,
  params,
  isReplayActive,
}: UseForecastIndicatorOptions): {
  forecastResult: ForecastResult | null;
  forecastLoading: boolean;
  forecastError: string | null;
} {
  const [forecastResult, setForecastResult] = useState<ForecastResult | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const lastDatasetRef = useRef<string>("");

  const lastCandle = candles[candles.length - 1];
  const datasetSignature = `${symbol}|${timeframe}|${params.horizon}|${params.lookback}|${params.confidenceThreshold}|${isReplayActive}`;
  const barSignature = lastCandle
    ? `${candles.length}|${lastCandle.time}|${lastCandle.close}`
    : "0";

  useEffect(() => {
    if (!enabled || candles.length < 40) {
      setForecastResult(null);
      setForecastError(null);
      setForecastLoading(false);
      return;
    }

    const datasetChanged = lastDatasetRef.current !== datasetSignature;
    lastDatasetRef.current = datasetSignature;
    const delayMs = datasetChanged || isReplayActive ? 40 : 800;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setForecastLoading(true);
        const maxBars = Math.min(candles.length, params.lookback + params.horizon + 400);
        const slice = candles.slice(-maxBars);
        const resp = await fetch("/api/desk/forecast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            symbol,
            timeframe,
            horizon: params.horizon,
            lookback: params.lookback,
            confidenceThreshold: params.confidenceThreshold,
            bars: slice,
          }),
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const json = (await resp.json()) as ForecastResult;
        if (!controller.signal.aborted && json && json.success) {
          setForecastResult(json);
          setForecastError(null);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setForecastError(err instanceof Error ? err.message : "Forecast failed");
      } finally {
        if (!controller.signal.aborted) {
          setForecastLoading(false);
        }
      }
    }, delayMs);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [
    enabled,
    datasetSignature,
    barSignature,
    symbol,
    timeframe,
    params.horizon,
    params.lookback,
    params.confidenceThreshold,
    isReplayActive,
    candles,
  ]);

  return { forecastResult, forecastLoading, forecastError };
}
