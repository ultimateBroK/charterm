"use client";

import { toUnixMillis } from "@charterm/market-data/candle";
import { openSharedSse } from "@/lib/common/shared-sse";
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

export function parseFeedFreshness(raw: unknown): FeedFreshness | null {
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

export interface EventSourceLike {
  onopen: ((ev: Event) => unknown) | null;
  onmessage: ((ev: MessageEvent) => unknown) | null;
  onerror: ((ev: Event) => unknown) | null;
  addEventListener(type: string, listener: (ev: Event) => unknown): void;
  removeEventListener(type: string, listener: (ev: Event) => unknown): void;
  close(): void;
}

export type CandleStreamSubscriber = {
  onCandle: (candle: LiveCandle) => void;
  onFreshness?: (freshness: FeedFreshness) => void;
  onConnectionChange?: (connected: boolean) => void;
};

export type SubscribeCandleStreamParams = CandleStreamSubscriber & {
  symbol: string;
  timeframe: string;
  source?: string;
};

type StreamEntry = {
  key: string;
  url: string;
  symbol: string;
  timeframe: string;
  source?: string;
  es: EventSourceLike | null;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  hiddenDisconnectTimer: ReturnType<typeof setTimeout> | null;
  isConnected: boolean;
  lastFreshness: FeedFreshness | null;
  subscribers: Set<CandleStreamSubscriber>;
  removeVisibilityListener: (() => void) | null;
};

export function normalizeStreamKey(symbol: string, timeframe: string, source?: string): string {
  const sym = symbol.trim().toUpperCase();
  const tf = normalizeTimeframe(timeframe);
  const src = (source ?? "").trim().toLowerCase();
  return `${sym}:${tf}:${src}`;
}

function createSharedCandleEventSource(url: string): EventSourceLike {
  const listeners = new Map<string, Set<(ev: Event) => unknown>>();
  const adapter: EventSourceLike = {
    onopen: null,
    onmessage: null,
    onerror: null,
    addEventListener(type, listener) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    close() {
      conn.close();
    },
  };
  const conn = openSharedSse(url, {
    events: ["freshness"],
    onOpen: () => adapter.onopen?.(new Event("open")),
    onError: () => adapter.onerror?.(new Event("error")),
    onEvent: (eventName, data) => {
      const msg = new MessageEvent(eventName, { data });
      if (eventName === "message") {
        adapter.onmessage?.(msg);
      } else {
        listeners.get(eventName)?.forEach((fn) => fn(msg));
      }
    },
  });
  return adapter;
}

export function createCandleStreamHub(options?: {
  createEventSource?: (url: string) => EventSourceLike;
  isHidden?: () => boolean;
  reconnectDelayMs?: number;
  hiddenDisconnectGraceMs?: number;
}) {
  const createEventSource =
    options?.createEventSource ?? createSharedCandleEventSource;
  const isHidden =
    options?.isHidden ??
    (() => (typeof document !== "undefined" ? document.hidden : false));
  const reconnectDelayMs = options?.reconnectDelayMs ?? 3_000;
  const hiddenDisconnectGraceMs = options?.hiddenDisconnectGraceMs ?? 10_000;

  const entries = new Map<string, StreamEntry>();

  const closeEntrySource = (entry: StreamEntry) => {
    if (entry.reconnectTimer !== null) {
      clearTimeout(entry.reconnectTimer);
      entry.reconnectTimer = null;
    }
    if (entry.es) {
      entry.es.close();
      entry.es = null;
    }
  };

  const notifyConnection = (entry: StreamEntry, connected: boolean) => {
    entry.isConnected = connected;
    entry.subscribers.forEach((sub) => {
      try {
        sub.onConnectionChange?.(connected);
      } catch {}
    });
  };

  const connectEntry = (entry: StreamEntry) => {
    if (entry.subscribers.size === 0 || isHidden() || entry.es) return;
    if (typeof EventSource === "undefined" && !options?.createEventSource) return;
    try {
      const es = createEventSource(entry.url);
      entry.es = es;

      es.onopen = () => {
        if (entry.es !== es || entry.subscribers.size === 0) return;
        notifyConnection(entry, true);
      };

      es.addEventListener("freshness", (event) => {
        if (entry.es !== es || !(event instanceof MessageEvent)) return;
        try {
          const parsed = parseFeedFreshness(JSON.parse(String(event.data)));
          if (parsed) {
            entry.lastFreshness = parsed;
            entry.subscribers.forEach((sub) => {
              try {
                sub.onFreshness?.(parsed);
              } catch {}
            });
          }
        } catch {}
      });

      es.onmessage = (event) => {
        if (entry.es !== es) return;
        try {
          const data = JSON.parse(String(event.data));
          if (
            data &&
            typeof data.close === "number" &&
            Number.isFinite(data.close) &&
            typeof data.time === "number"
          ) {
            const candleTimeMs = toUnixMillis(data.time);
            const stepMs = TIMEFRAME_MS[entry.timeframe] ?? 60_000;
            const effectiveSource =
              typeof data.source === "string" && data.source.trim()
                ? data.source
                : entry.source;
            if (
              !isCandleIntervalHardClosed(
                entry.symbol,
                candleTimeMs,
                stepMs,
                effectiveSource,
              )
            ) {
              const candle = data as LiveCandle;
              entry.subscribers.forEach((sub) => {
                try {
                  sub.onCandle(candle);
                } catch {}
              });
            }
          }
        } catch {}
      };

      es.onerror = () => {
        if (entry.es !== es) return;
        closeEntrySource(entry);
        if (entry.subscribers.size === 0) return;
        notifyConnection(entry, false);
        if (isHidden()) return;
        entry.reconnectTimer = setTimeout(() => {
          entry.reconnectTimer = null;
          connectEntry(entry);
        }, reconnectDelayMs);
      };
    } catch {
      /* ignore */
    }
  };

  const subscribe = (params: SubscribeCandleStreamParams): (() => void) => {
    const sym = params.symbol.trim().toUpperCase();
    const rawTf = params.timeframe.trim();
    if (!sym || !rawTf) return () => {};
    const tf = normalizeTimeframe(rawTf);
    const src = params.source?.trim() ? params.source.trim().toLowerCase() : undefined;
    const key = normalizeStreamKey(sym, tf, src);

    const subscriber: CandleStreamSubscriber = {
      onCandle: params.onCandle,
      onFreshness: params.onFreshness,
      onConnectionChange: params.onConnectionChange,
    };

    let entry = entries.get(key);
    if (!entry) {
      const sourceParam = src ? `&source=${encodeURIComponent(src)}` : "";
      const url = `/api/desk/candle-stream?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}${sourceParam}`;
      entry = {
        key,
        url,
        symbol: sym,
        timeframe: tf,
        source: src,
        es: null,
        reconnectTimer: null,
        hiddenDisconnectTimer: null,
        isConnected: false,
        lastFreshness: null,
        subscribers: new Set(),
        removeVisibilityListener: null,
      };
      entries.set(key, entry);

      if (typeof document !== "undefined" && !options?.isHidden) {
        const currentEntry = entry;
        const handleVisibilityChange = () => {
          if (currentEntry.subscribers.size === 0) return;
          if (document.hidden) {
            if (currentEntry.hiddenDisconnectTimer !== null) {
              clearTimeout(currentEntry.hiddenDisconnectTimer);
            }
            currentEntry.hiddenDisconnectTimer = setTimeout(() => {
              currentEntry.hiddenDisconnectTimer = null;
              if (currentEntry.subscribers.size > 0 && document.hidden) {
                closeEntrySource(currentEntry);
                if (currentEntry.isConnected) {
                  notifyConnection(currentEntry, false);
                }
              }
            }, hiddenDisconnectGraceMs);
          } else {
            if (currentEntry.hiddenDisconnectTimer !== null) {
              clearTimeout(currentEntry.hiddenDisconnectTimer);
              currentEntry.hiddenDisconnectTimer = null;
            }
            connectEntry(currentEntry);
          }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);
        entry.removeVisibilityListener = () => {
          document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
      }
    }

    entry.subscribers.add(subscriber);

    // Late joiners immediately inherit live connection/freshness state with 0 extra requests.
    if (entry.isConnected) {
      try {
        subscriber.onConnectionChange?.(true);
      } catch {}
    }
    if (entry.lastFreshness) {
      try {
        subscriber.onFreshness?.(entry.lastFreshness);
      } catch {}
    }

    if (!entry.es) {
      connectEntry(entry);
    }

    let unsubscribed = false;
    return () => {
      if (unsubscribed) return;
      unsubscribed = true;
      const active = entries.get(key);
      if (!active) return;
      active.subscribers.delete(subscriber);
      if (active.subscribers.size === 0) {
        if (active.hiddenDisconnectTimer !== null) {
          clearTimeout(active.hiddenDisconnectTimer);
          active.hiddenDisconnectTimer = null;
        }
        active.removeVisibilityListener?.();
        active.removeVisibilityListener = null;
        closeEntrySource(active);
        entries.delete(key);
      }
    };
  };

  return {
    subscribe,
    getActiveStreamCount: () => entries.size,
  };
}

const sharedCandleStreamHub = createCandleStreamHub();

export function subscribeCandleStream(params: SubscribeCandleStreamParams): () => void {
  return sharedCandleStreamHub.subscribe(params);
}

export function getActiveCandleStreamCount(): number {
  return sharedCandleStreamHub.getActiveStreamCount();
}
