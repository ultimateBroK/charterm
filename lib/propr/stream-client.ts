"use client";

import { openSharedSse, type SharedSseConnection } from "@/lib/common/shared-sse";
import type { ProprWsEvent } from "./types";

export interface ProprStreamSubscriberOptions {
  onError?: () => void;
}

export interface ProprStreamHealth {
  connected: boolean;
  lastEventAt: number;
  lastMarkAt: number;
  subscriberCount: number;
}

type SubscriberEntry = {
  onEvent: (event: ProprWsEvent) => void;
  onError?: () => void;
};

const CLOSE_GRACE_MS = 1_500;
const BASE_RECONNECT_MS = 2_000;
const MAX_RECONNECT_MS = 30_000;

const subscribers = new Set<SubscriberEntry>();
let activeSource: SharedSseConnection | null = null;
let closeGraceTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempt = 0;

let streamConnected = false;
let lastEventAt = 0;
let lastMarkAt = 0;
let cachedMarks: Record<string, number> = {};

function clearTimers(): void {
  if (closeGraceTimer) {
    clearTimeout(closeGraceTimer);
    closeGraceTimer = null;
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function closeActiveSource(): void {
  if (activeSource) {
    try {
      activeSource.close();
    } catch {
      // ignore EventSource close errors
    }
    activeSource = null;
  }
  streamConnected = false;
}

function scheduleReconnect(): void {
  if (reconnectTimer || subscribers.size === 0) return;
  const base = Math.min(MAX_RECONNECT_MS, BASE_RECONNECT_MS * Math.pow(1.5, Math.min(reconnectAttempt, 6)));
  const delay = Math.round(base * (0.8 + Math.random() * 0.4));
  reconnectAttempt++;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    ensureSourceConnected();
  }, delay);
}

function ensureSourceConnected(): void {
  if (typeof window === "undefined" || typeof EventSource === "undefined") return;
  if (activeSource || subscribers.size === 0) return;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const conn = openSharedSse("/api/propr/stream", {
    onEvent: (_eventName, raw) => {
      if (activeSource !== conn) return;
      reconnectAttempt = 0;
      const now = Date.now();
      lastEventAt = now;

      try {
        const parsed = JSON.parse(raw) as ProprWsEvent;
        if (!parsed?.type) return;

        if (parsed.type === "connected") {
          streamConnected = true;
        } else if (parsed.type === "disconnected") {
          streamConnected = false;
        } else if (parsed.type === "status") {
          streamConnected = Boolean((parsed.data as { connected?: boolean } | undefined)?.connected);
        } else if (parsed.type === "mark.updated" && parsed.data) {
          streamConnected = true;
          lastMarkAt = now;
          const hl = (parsed.data as { marks?: { hyperliquid?: Record<string, string | number> } })
            .marks?.hyperliquid;
          if (hl && typeof hl === "object") {
            for (const [asset, rawVal] of Object.entries(hl)) {
              const n = Number(rawVal);
              if (Number.isFinite(n) && n > 0) {
                cachedMarks[asset] = n;
              }
            }
          }
        }

        for (const sub of subscribers) {
          try {
            sub.onEvent(parsed);
          } catch {
            // isolate subscriber failures
          }
        }
      } catch {
        // ignore malformed SSE payloads
      }
    },
    onError: (closed) => {
      if (activeSource !== conn) return;
      streamConnected = false;
      for (const sub of subscribers) {
        try {
          sub.onError?.();
        } catch {
          // ignore callback errors
        }
      }
      if (closed) {
        closeActiveSource();
        scheduleReconnect();
      }
    },
  });
  activeSource = conn;
}

/**
 * Subscribes to a single shared tab-wide `EventSource("/api/propr/stream")`.
 * Prevents opening multiple parallel SSE sockets against browser HTTP/1.1 connection limits.
 */
export function subscribeProprStream(
  onEvent: (event: ProprWsEvent) => void,
  options?: ProprStreamSubscriberOptions,
): () => void {
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    return () => {};
  }

  if (closeGraceTimer) {
    clearTimeout(closeGraceTimer);
    closeGraceTimer = null;
  }

  const entry: SubscriberEntry = {
    onEvent,
    onError: options?.onError,
  };
  subscribers.add(entry);

  // Immediately deliver cached stream status + marks to newly mounted consumers
  if (lastEventAt > 0) {
    try {
      onEvent({
        type: "status",
        data: {
          connected: streamConnected,
          marksCount: Object.keys(cachedMarks).length,
        },
        timestamp: Date.now(),
      });
      if (Object.keys(cachedMarks).length > 0) {
        onEvent({
          type: "mark.updated",
          data: {
            marks: { hyperliquid: cachedMarks },
            timestamp: lastMarkAt || Date.now(),
          },
          timestamp: Date.now(),
        });
      }
    } catch {
      // ignore immediate callback error
    }
  }

  ensureSourceConnected();

  return () => {
    subscribers.delete(entry);
    if (subscribers.size === 0 && !closeGraceTimer) {
      closeGraceTimer = setTimeout(() => {
        closeGraceTimer = null;
        if (subscribers.size === 0) {
          clearTimers();
          closeActiveSource();
          reconnectAttempt = 0;
        }
      }, CLOSE_GRACE_MS);
    }
  };
}

export function getProprStreamHealth(): ProprStreamHealth {
  return {
    connected: streamConnected,
    lastEventAt,
    lastMarkAt,
    subscriberCount: subscribers.size,
  };
}

export function resetProprStreamClientForTest(): void {
  clearTimers();
  closeActiveSource();
  subscribers.clear();
  reconnectAttempt = 0;
  streamConnected = false;
  lastEventAt = 0;
  lastMarkAt = 0;
  cachedMarks = {};
}
