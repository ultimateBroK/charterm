"use client";

import { useEffect, useRef, useState } from "react";
import type { FeedAgeBasis, FeedFreshness, FeedStatus } from "@/lib/desk/types";
import { TIMEFRAME_MS, normalizeTimeframe, type LiveCandle } from "./candle-aggregator";
import { isCandleIntervalHardClosed } from "./market-schedule";

const VALID_FEED_STATUSES: ReadonlySet<string> = new Set<FeedStatus>([
  "LIVE",
  "DELAYED",
  "STALE",
  "FALLBACK",
  "DISCONNECTED",
  "MARKET_CLOSED",
  "REPLAY",
]);

const VALID_AGE_BASES: ReadonlySet<string> = new Set<FeedAgeBasis>([
  "vendor_ts",
  "server_rx",
  "none",
]);

function parseFeedFreshness(raw: unknown): FeedFreshness | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.status !== "string" || !VALID_FEED_STATUSES.has(obj.status)) return null;
  if (typeof obj.ageBasis !== "string" || !VALID_AGE_BASES.has(obj.ageBasis)) return null;
  const toNullableNum = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  return {
    status: obj.status as FeedStatus,
    vendorTsMs: toNullableNum(obj.vendorTsMs),
    serverRxMs: toNullableNum(obj.serverRxMs),
    ageMs: toNullableNum(obj.ageMs),
    ageBasis: obj.ageBasis as FeedAgeBasis,
  };
}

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
    let es: EventSource | null = null;
    let reconnectTimer: NodeJS.Timeout | null = null;
    let hiddenDisconnectTimer: NodeJS.Timeout | null = null;
    let isCancelled = false;
    const HIDDEN_DISCONNECT_GRACE_MS = 10_000;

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

    const closeStream = () => {
      clearTimeout(reconnectTimer!);
      reconnectTimer = null;
      if (es) {
        es.close();
        es = null;
      }
    };

    const connect = () => {
      if (isCancelled || typeof window === "undefined") return;
      if (typeof document !== "undefined" && document.hidden) return;
      if (es) return;
      try {
        const sourceParam = preferredSource ? `&source=${encodeURIComponent(preferredSource)}` : "";
        const url = `/api/desk/candle-stream?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}${sourceParam}`;
        es = new EventSource(url);

        es.onopen = () => {
          if (!isCancelled) {
            setState((prev) => ({ ...prev, isConnected: true }));
          }
        };

        es.addEventListener("freshness", (event) => {
          if (isCancelled || !(event instanceof MessageEvent)) return;
          try {
            const parsed = parseFeedFreshness(JSON.parse(String(event.data)));
            if (parsed) {
              onFreshnessRef.current?.(parsed);
            }
          } catch {}
        });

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
              const stepMs = TIMEFRAME_MS[normalizeTimeframe(timeframe)] ?? 60_000;
              const effectiveSource =
                typeof data.source === "string" && data.source.trim()
                  ? data.source
                  : preferredSource;
              if (!isCandleIntervalHardClosed(symbol, candleTimeMs, stepMs, effectiveSource)) {
                scheduleBatchUpdate(data as LiveCandle);
              }
            }
          } catch {}
        };

        es.onerror = () => {
          closeStream();
          if (!isCancelled) {
            setState((prev) => ({ ...prev, isConnected: false }));
            if (typeof document !== "undefined" && document.hidden) {
              return;
            }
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

    const handleVisibilityChange = () => {
      if (isCancelled || typeof document === "undefined") return;
      if (document.hidden) {
        clearTimeout(hiddenDisconnectTimer!);
        hiddenDisconnectTimer = setTimeout(() => {
          hiddenDisconnectTimer = null;
          if (!isCancelled && document.hidden) {
            closeStream();
            setState((prev) => (prev.isConnected ? { ...prev, isConnected: false } : prev));
          }
        }, HIDDEN_DISCONNECT_GRACE_MS);
      } else {
        clearTimeout(hiddenDisconnectTimer!);
        hiddenDisconnectTimer = null;
        connect();
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    connect();

    return () => {
      isCancelled = true;
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      clearTimeout(hiddenDisconnectTimer!);
      hiddenDisconnectTimer = null;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      closeStream();
    };
  }, [symbol, timeframe, preferredSource]);

  return state;
}
