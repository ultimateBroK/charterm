"use client";

import { useEffect, useRef, useState } from "react";
import type { TradingCandle } from "@/lib/charts/types";
import type { IndicatorParams } from "@/lib/desk/indicator-params";
import type { ForecastResult } from "@/lib/desk/forecast-indicator";
import { toUnixSeconds } from "@/lib/forex/candle";

export function computeThrottleFetchDelay(params: {
  datasetChanged: boolean;
  lastFetchAtMs: number;
  nowMs: number;
  throttleMs: number;
}): number {
  if (params.datasetChanged) return 40;
  const elapsed = params.nowMs - params.lastFetchAtMs;
  if (params.lastFetchAtMs <= 0 || elapsed >= params.throttleMs) return 0;
  return Math.max(0, params.throttleMs - elapsed);
}

export function isForecastResultAligned(
  result: ForecastResult | null | undefined,
  candles: TradingCandle[],
): boolean {
  if (!result || !result.success || candles.length === 0) return false;
  const lastCandle = candles[candles.length - 1];
  if (!lastCandle) return false;
  const lastSec = toUnixSeconds(lastCandle.time);
  if (result.trajectory && toUnixSeconds(result.trajectory.anchorTime) > lastSec) {
    return false;
  }
  const lastSeries = result.series[result.series.length - 1];
  if (lastSeries && toUnixSeconds(lastSeries.time) > lastSec) {
    return false;
  }
  return true;
}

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

  const candlesRef = useRef(candles);
  candlesRef.current = candles;
  const lastDatasetRef = useRef<string>("");
  const lastFetchAtRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const inFlightControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef<number>(0);

  const lastCandle = candles[candles.length - 1];
  const datasetSignature = `${symbol}|${timeframe}|${params.horizon}|${params.lookback}|${params.confidenceThreshold}|${isReplayActive}`;
  const barSignature = lastCandle
    ? `${candles.length}|${lastCandle.time}|${lastCandle.close}`
    : "0";

  useEffect(() => {
    if (!enabled || candlesRef.current.length < 40) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (inFlightControllerRef.current) {
        inFlightControllerRef.current.abort();
        inFlightControllerRef.current = null;
      }
      lastDatasetRef.current = "";
      lastFetchAtRef.current = 0;
      setForecastResult(null);
      setForecastError(null);
      setForecastLoading(false);
      return;
    }

    const datasetChanged = lastDatasetRef.current !== datasetSignature;
    if (datasetChanged) {
      lastDatasetRef.current = datasetSignature;
      lastFetchAtRef.current = 0;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (inFlightControllerRef.current) {
        inFlightControllerRef.current.abort();
        inFlightControllerRef.current = null;
      }
      setForecastResult(null);
      setForecastError(null);
      setForecastLoading(true);
    } else if (timerRef.current !== null) {
      // A trailing fetch is already scheduled for this dataset — do not starve it on rapid ticks.
      return;
    }

    const delayMs = computeThrottleFetchDelay({
      datasetChanged,
      lastFetchAtMs: lastFetchAtRef.current,
      nowMs: Date.now(),
      throttleMs: isReplayActive ? 120 : 1000,
    });

    timerRef.current = window.setTimeout(async () => {
      timerRef.current = null;
      const latestCandles = candlesRef.current;
      if (latestCandles.length < 40) return;

      const seq = ++requestSeqRef.current;
      const controller = new AbortController();
      inFlightControllerRef.current = controller;
      lastFetchAtRef.current = Date.now();

      try {
        setForecastLoading(true);
        const maxBars = Math.min(latestCandles.length, params.lookback + params.horizon + 400);
        const slice = latestCandles.slice(-maxBars);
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
        if (
          !controller.signal.aborted &&
          seq === requestSeqRef.current &&
          json &&
          json.success
        ) {
          setForecastResult(json);
          setForecastError(null);
        }
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setForecastResult(null);
        setForecastError(err instanceof Error ? err.message : "Forecast failed");
      } finally {
        if (inFlightControllerRef.current === controller) {
          inFlightControllerRef.current = null;
        }
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setForecastLoading(false);
        }
      }
    }, delayMs);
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
  ]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (inFlightControllerRef.current) {
        inFlightControllerRef.current.abort();
        inFlightControllerRef.current = null;
      }
    };
  }, []);

  return { forecastResult, forecastLoading, forecastError };
}
