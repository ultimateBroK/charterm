"use client";

import { useState, useEffect } from "react";
import type { Mt5AccountSummary } from "./types";
import { DEFAULT_AUTO_REFRESH_SEC, useMt5AutoRefresh } from "./use-mt5-auto-refresh";

export type Mt5ConnectionStatus = {
  isConnected: boolean;
  pingMs?: number;
  account: Mt5AccountSummary | null;
};

// Unified module-level state & listener registry to deduplicate polling across components
let globalStatus: Mt5ConnectionStatus = {
  isConnected: false,
  pingMs: undefined,
  account: null,
};

const listeners = new Set<(s: Mt5ConnectionStatus) => void>();
let pollTimer: NodeJS.Timeout | null = null;
let subscriberCount = 0;
let lastFetchedAt = 0;
let inFlightFetch: Promise<void> | null = null;
let visibilityBound = false;

const DEFAULT_POLL_INTERVAL_MS = DEFAULT_AUTO_REFRESH_SEC * 1000;
const MANUAL_HEARTBEAT_INTERVAL_MS = 15_000;
let activePollIntervalMs = DEFAULT_POLL_INTERVAL_MS;

function isSameConnectionStatus(a: Mt5ConnectionStatus, b: Mt5ConnectionStatus): boolean {
  if (a.isConnected !== b.isConnected || a.pingMs !== b.pingMs) {
    return false;
  }
  if (a.account === b.account) {
    return true;
  }
  if (!a.account || !b.account) {
    return false;
  }
  return (
    a.account.balance === b.account.balance &&
    a.account.equity === b.account.equity &&
    a.account.floatingProfit === b.account.floatingProfit &&
    a.account.broker === b.account.broker &&
    a.account.lastUpdated === b.account.lastUpdated
  );
}

function notify() {
  for (const listener of listeners) {
    listener(globalStatus);
  }
}

export function publishMt5ConnectionSnapshot(snapshot: Mt5ConnectionStatus) {
  lastFetchedAt = Date.now();
  if (!isSameConnectionStatus(globalStatus, snapshot)) {
    globalStatus = snapshot;
    notify();
  }
}

export function subscribeMt5Connection(listener: (s: Mt5ConnectionStatus) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetMt5ConnectionStateForTest() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (typeof document !== "undefined" && visibilityBound) {
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    visibilityBound = false;
  }
  listeners.clear();
  subscriberCount = 0;
  lastFetchedAt = 0;
  inFlightFetch = null;
  activePollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
  globalStatus = {
    isConnected: false,
    pingMs: undefined,
    account: null,
  };
}

async function fetchAccountStatus() {
  if (typeof document !== "undefined" && document.hidden) {
    return;
  }
  if (inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const res = await fetch("/api/mt5/account?includeHistory=0");
      const end = typeof performance !== "undefined" ? performance.now() : Date.now();
      const elapsed = Math.max(0, Math.round(end - start));

      if (res.ok) {
        const data = await res.json();
        publishMt5ConnectionSnapshot({
          isConnected: data.connected !== false,
          pingMs: elapsed,
          account: data.account ?? null,
        });
      } else {
        publishMt5ConnectionSnapshot({
          isConnected: false,
          pingMs: undefined,
          account: null,
        });
      }
    } catch {
      publishMt5ConnectionSnapshot({
        isConnected: false,
        pingMs: undefined,
        account: null,
      });
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

function restartPollTimer() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (subscriberCount === 0) {
    return;
  }
  pollTimer = setInterval(() => {
    const freshnessFloor = Math.max(350, Math.floor(activePollIntervalMs * 0.75));
    if (Date.now() - lastFetchedAt < freshnessFloor) {
      return;
    }
    void fetchAccountStatus();
  }, activePollIntervalMs);
}

function handleVisibilityChange() {
  if (typeof document === "undefined" || document.hidden || subscriberCount === 0) {
    return;
  }
  if (Date.now() - lastFetchedAt >= Math.min(activePollIntervalMs, 1_500)) {
    void fetchAccountStatus();
  }
}

/**
 * Unified MT5 connection status hook.
 * Shared across StatusBar, ContextRail, and Header without spawning duplicate setIntervals.
 * Synchronizes cadence with useMt5AutoRefresh() and consumes shared /api/mt5/account snapshots.
 * Pauses polling while the tab is hidden.
 */
export function useMt5Connection(): Mt5ConnectionStatus {
  const [status, setStatus] = useState<Mt5ConnectionStatus>(globalStatus);
  const { refreshIntervalMs, isAutoRefreshEnabled } = useMt5AutoRefresh();
  const desiredIntervalMs = isAutoRefreshEnabled ? refreshIntervalMs : MANUAL_HEARTBEAT_INTERVAL_MS;

  useEffect(() => {
    activePollIntervalMs = desiredIntervalMs;
    if (subscriberCount > 0) {
      restartPollTimer();
    }
  }, [desiredIntervalMs]);

  useEffect(() => {
    setStatus((prev) => (isSameConnectionStatus(prev, globalStatus) ? prev : globalStatus));
    listeners.add(setStatus);
    subscriberCount++;

    if (subscriberCount === 1) {
      if (Date.now() - lastFetchedAt >= activePollIntervalMs) {
        void fetchAccountStatus();
      }
      restartPollTimer();
      if (typeof document !== "undefined" && !visibilityBound) {
        document.addEventListener("visibilitychange", handleVisibilityChange);
        visibilityBound = true;
      }
    }

    return () => {
      listeners.delete(setStatus);
      subscriberCount--;
      if (subscriberCount === 0) {
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        if (typeof document !== "undefined" && visibilityBound) {
          document.removeEventListener("visibilitychange", handleVisibilityChange);
          visibilityBound = false;
        }
      }
    };
  }, []);

  return status;
}
