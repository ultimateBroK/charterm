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

/**
 * Calculates remaining seconds until the active candle bucket closes.
 */
export function getCandleRemainingSeconds(
  timeframe: string,
  symbol?: string,
  at?: Date | number,
): number {
  if (symbol && isSymbolMarketClosed(symbol, at).isClosed) {
    return 0;
  }
  const canonTf = normalizeTimeframe(timeframe);
  const tfMs = TIMEFRAME_MS[canonTf] ?? 60_000;
  const now = at !== undefined ? (typeof at === "number" ? at : at.getTime()) : Date.now();
  const bucketStartMs = getBucketTimes(now, canonTf, symbol).bucketMs;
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

export function computeCountdownState(timeframe: string, symbol?: string): UseCandleCountdownResult {
  const now = new Date();
  const market = symbol
    ? isSymbolMarketClosed(symbol, now)
    : { isClosed: false, status: "open" as const, reason: null };
  if (market.isClosed) {
    return {
      remainingSec: 0,
      countdownStr: "",
      isClosed: true,
      marketStatus: market.status,
      reason: market.reason ?? null,
    };
  }
  const remainingSec = getCandleRemainingSeconds(timeframe, symbol, now);
  return {
    remainingSec,
    countdownStr: formatCountdown(remainingSec),
    isClosed: false,
    marketStatus: "open",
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
): UseCandleCountdownResult {
  const [state, setState] = useState<UseCandleCountdownResult>(() =>
    computeCountdownState(timeframe, symbol)
  );

  useEffect(() => {
    const sync = () => {
      setState(computeCountdownState(timeframe, symbol));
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
  }, [timeframe, symbol]);

  return state;
}
