"use client";

import { useEffect, useState } from "react";
import { getBucketTimes, normalizeTimeframe, TIMEFRAME_MS } from "./candle-aggregator";
import { isSymbolMarketClosed, type MarketStatusKind } from "./market-schedule";

export interface UseCandleCountdownResult {
  remainingSec: number;
  countdownStr: string;
  isClosed: boolean;
  marketStatus: MarketStatusKind;
  reason?: string | null;
}

export interface CandleCountdownOptions {
  ignoreHolidayClosed?: boolean;
  source?: string | null;
}

function evalCountdownMarket(
  symbol: string | undefined,
  at: Date | number | undefined,
  options?: CandleCountdownOptions,
): { isClosed: boolean; status: MarketStatusKind; reason: string | null } {
  if (!symbol) {
    return { isClosed: false, status: "open", reason: null };
  }
  const market = isSymbolMarketClosed(symbol, at, options?.source);
  if (market.isClosed && options?.ignoreHolidayClosed && market.status === "holiday_closed") {
    return {
      isClosed: false,
      status: "holiday_early_close",
      reason: market.reason ?? null,
    };
  }
  return {
    isClosed: market.isClosed,
    status: market.status,
    reason: market.reason ?? null,
  };
}

/**
 * Calculates remaining seconds until the active candle bucket closes.
 */
export function getCandleRemainingSeconds(
  timeframe: string,
  symbol?: string,
  at?: Date | number,
  options?: CandleCountdownOptions,
): number {
  if (evalCountdownMarket(symbol, at, options).isClosed) {
    return 0;
  }
  const canonTf = normalizeTimeframe(timeframe);
  const tfMs = TIMEFRAME_MS[canonTf] ?? 60_000;
  const now = at !== undefined ? (typeof at === "number" ? at : at.getTime()) : Date.now();
  const bucketStartMs = getBucketTimes(now, canonTf, symbol, options?.source).bucketMs;
  const bucketEndMs = bucketStartMs + tfMs;
  return Math.max(0, Math.floor((bucketEndMs - now) / 1000));
}

/**
 * Formats countdown seconds to MM:SS or HH:MM:SS.
 */
export function formatCountdown(remainingSec: number): string {
  if (remainingSec >= 3600) {
    const hours = Math.floor(remainingSec / 3600).toString().padStart(2, "0");
    const mins = Math.floor((remainingSec % 3600) / 60).toString().padStart(2, "0");
    const secs = (remainingSec % 60).toString().padStart(2, "0");
    return `${hours}:${mins}:${secs}`;
  }
  const mins = Math.floor(remainingSec / 60).toString().padStart(2, "0");
  const secs = (remainingSec % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

export function computeCountdownState(
  timeframe: string,
  symbol?: string,
  options?: CandleCountdownOptions,
  at?: Date | number,
): UseCandleCountdownResult {
  const now = at !== undefined ? (typeof at === "number" ? new Date(at) : at) : new Date();
  const market = evalCountdownMarket(symbol, now, options);
  if (market.isClosed) {
    return {
      remainingSec: 0,
      countdownStr: "",
      isClosed: true,
      marketStatus: market.status,
      reason: market.reason ?? null,
    };
  }
  const remainingSec = getCandleRemainingSeconds(timeframe, symbol, now, options);
  return {
    remainingSec,
    countdownStr: formatCountdown(remainingSec),
    isClosed: false,
    marketStatus: market.status,
    reason: null,
  };
}

/**
 * Hook providing a 1-second ticking countdown string until current candle closes.
 * Pauses and returns empty countdownStr when market is closed (weekend, holiday, maintenance).
 */
export function useCandleCountdown(
  timeframe: string,
  symbol?: string,
  options?: CandleCountdownOptions,
): UseCandleCountdownResult {
  const ignoreHolidayClosed = options?.ignoreHolidayClosed ?? false;
  const source = options?.source ?? null;
  const [state, setState] = useState<UseCandleCountdownResult>(() =>
    computeCountdownState(timeframe, symbol, { ignoreHolidayClosed, source })
  );

  useEffect(() => {
    const sync = () => {
      setState(computeCountdownState(timeframe, symbol, { ignoreHolidayClosed, source }));
    };

    sync();

    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      sync();
    }, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sync();
      }
    };
    const onFocus = () => {
      sync();
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }
    if (typeof window !== "undefined") {
      window.addEventListener("focus", onFocus);
    }

    return () => {
      clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", onFocus);
      }
    };
  }, [timeframe, symbol, ignoreHolidayClosed, source]);

  return state;
}
