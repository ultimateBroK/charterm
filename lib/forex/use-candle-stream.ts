"use client";

import { useEffect, useRef, useState } from "react";
import type { FeedFreshness } from "@/lib/desk/types";
import type { LiveCandle } from "./candle-aggregator";
import { subscribeCandleStream } from "./candle-stream-hub";

export type CandleStreamState = {
  liveCandle: LiveCandle | null;
  batch: LiveCandle[];
  isConnected: boolean;
  source: string | null;
  lastUpdated: number;
};

/**
 * React hook subscribing to real-time server-sent candle stream via the shared
 * ref-counted SSE hub. Employs micro-batching with requestAnimationFrame to cap
 * re-renders at ~60 FPS, avoiding React component thrashing on high-frequency updates.
 */
export function useCandleStream(
  symbol: string,
  timeframe: string,
  preferredSource?: string,
  onCandle?: (candle: LiveCandle) => void,
  onFreshness?: (freshness: FeedFreshness) => void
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
  const onFreshnessRef = useRef(onFreshness);
  onFreshnessRef.current = onFreshness;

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
    if (!symbol.trim() || !timeframe.trim()) {
      return;
    }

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

    const unsubscribe = subscribeCandleStream({
      symbol,
      timeframe,
      source: preferredSource,
      onCandle: scheduleBatchUpdate,
      onFreshness: (parsed) => {
        if (!isCancelled) {
          onFreshnessRef.current?.(parsed);
        }
      },
      onConnectionChange: (connected) => {
        if (!isCancelled) {
          setState((prev) => (prev.isConnected === connected ? prev : { ...prev, isConnected: connected }));
        }
      },
    });

    return () => {
      isCancelled = true;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      unsubscribe();
    };
  }, [symbol, timeframe, preferredSource]);

  return state;
}
