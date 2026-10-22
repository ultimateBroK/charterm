"use client";

import { useEffect, useState } from "react";
import { normalizeTimeframe, TIMEFRAME_MS } from "./candle-aggregator";

/**
 * Calculates remaining seconds until the active candle bucket closes.
 */
export function getCandleRemainingSeconds(timeframe: string): number {
  const canonTf = normalizeTimeframe(timeframe);
  const tfMs = TIMEFRAME_MS[canonTf] ?? 60_000;
  const now = Date.now();
  const bucketEndMs = Math.floor(now / tfMs) * tfMs + tfMs;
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

/**
 * Hook providing a 1-second ticking countdown string until current candle closes.
 */
export function useCandleCountdown(timeframe: string): {
  remainingSec: number;
  countdownStr: string;
} {
  const [remainingSec, setRemainingSec] = useState(() => getCandleRemainingSeconds(timeframe));

  useEffect(() => {
    const sync = () => {
      setRemainingSec(getCandleRemainingSeconds(timeframe));
    };

    sync();

    const timer = setInterval(sync, 1000);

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
  }, [timeframe]);

  return {
    remainingSec,
    countdownStr: formatCountdown(remainingSec),
  };
}
