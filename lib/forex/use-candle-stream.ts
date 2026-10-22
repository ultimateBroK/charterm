"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveCandle } from "./candle-aggregator";

export type CandleStreamState = {
  liveCandle: LiveCandle | null;
  isConnected: boolean;
  source: string | null;
  lastUpdated: number;
};

/**
 * React hook subscribing to real-time server-sent candle stream.
 * Employs micro-batching with requestAnimationFrame to cap re-renders at ~60 FPS,
 * avoiding React component thrashing on high-frequency market updates.
 */
export function useCandleStream(
  symbol: string,
  timeframe: string,
  preferredSource?: string
): CandleStreamState {
  const [state, setState] = useState<CandleStreamState>({
    liveCandle: null,
    isConnected: false,
    source: null,
    lastUpdated: 0,
  });

  const pendingCandleRef = useRef<LiveCandle | null>(null);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    setState({
      liveCandle: null,
      isConnected: false,
      source: null,
      lastUpdated: 0,
    });
    pendingCandleRef.current = null;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    let es: EventSource | null = null;
    let reconnectTimer: NodeJS.Timeout | null = null;
    let isCancelled = false;

    const scheduleBatchUpdate = (candle: LiveCandle) => {
      pendingCandleRef.current = candle;
      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = null;
          const next = pendingCandleRef.current;
          if (next && !isCancelled) {
            setState({
              liveCandle: next,
              isConnected: true,
              source: next.source,
              lastUpdated: Date.now(),
            });
          }
        });
      }
    };

    const connect = () => {
      if (isCancelled || typeof window === "undefined") return;
      try {
        const sourceParam = preferredSource ? `&source=${encodeURIComponent(preferredSource)}` : "";
        const url = `/api/desk/candle-stream?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}${sourceParam}`;
        es = new EventSource(url);

        es.onopen = () => {
          if (!isCancelled) {
            setState((prev) => ({ ...prev, isConnected: true }));
          }
        };

        es.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (
              data &&
              typeof data.close === "number" &&
              Number.isFinite(data.close) &&
              typeof data.time === "number"
            ) {
              scheduleBatchUpdate(data as LiveCandle);
            }
          } catch {}
        };

        es.onerror = () => {
          if (es) {
            es.close();
            es = null;
          }
          if (!isCancelled) {
            setState((prev) => ({ ...prev, isConnected: false }));
            clearTimeout(reconnectTimer!);
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              connect();
            }, 3000);
          }
        };
      } catch {
        // ignore
      }
    };

    connect();

    return () => {
      isCancelled = true;
      clearTimeout(reconnectTimer!);
      reconnectTimer = null;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (es) {
        es.close();
        es = null;
      }
    };
  }, [symbol, timeframe, preferredSource]);

  return state;
}
