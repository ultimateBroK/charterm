"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveCandle } from "./candle-aggregator";
import { isSymbolMarketClosed } from "./market-schedule";

export type CandleStreamState = {
  liveCandle: LiveCandle | null;
  batch: LiveCandle[];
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
  preferredSource?: string,
  onCandle?: (candle: LiveCandle) => void
): CandleStreamState {
  const [state, setState] = useState<CandleStreamState>({
    liveCandle: null,
    batch: [],
    isConnected: false,
    source: null,
    lastUpdated: 0,
  });

  const pendingQueueRef = useRef<LiveCandle[]>([]);
  const rafIdRef = useRef<number | null>(null);
  const onCandleRef = useRef(onCandle);
  onCandleRef.current = onCandle;

  useEffect(() => {
    setState({
      liveCandle: null,
      batch: [],
      isConnected: false,
      source: null,
      lastUpdated: 0,
    });
    pendingQueueRef.current = [];
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    let es: EventSource | null = null;
    let reconnectTimer: NodeJS.Timeout | null = null;
    let isCancelled = false;

    const scheduleBatchUpdate = (candle: LiveCandle) => {
      pendingQueueRef.current.push(candle);
      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = null;
          const queue = pendingQueueRef.current;
          pendingQueueRef.current = [];
          if (queue.length > 0 && !isCancelled) {
            for (const item of queue) {
              try {
                onCandleRef.current?.(item);
              } catch {}
            }
            const next = queue[queue.length - 1]!;
            setState({
              liveCandle: next,
              batch: queue,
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
              const candleTimeMs = data.time > 1e11 ? data.time : data.time * 1000;
              if (!isSymbolMarketClosed(symbol, candleTimeMs).isClosed) {
                scheduleBatchUpdate(data as LiveCandle);
              }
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
