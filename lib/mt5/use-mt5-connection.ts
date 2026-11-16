"use client";

import { useState, useEffect } from "react";
import type { Mt5AccountSummary } from "./types";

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

const POLL_INTERVAL_MS = 15_000;

function notify() {
  for (const listener of listeners) {
    listener(globalStatus);
  }
}

async function fetchAccountStatus() {
  if (typeof document !== "undefined" && document.hidden) {
    return;
  }
  if (inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    const start = performance.now();
    try {
      const res = await fetch("/api/mt5/account?includeHistory=0");
      const elapsed = Math.round(performance.now() - start);

      if (res.ok) {
        const data = await res.json();
        globalStatus = {
          isConnected: data.connected !== false,
          pingMs: elapsed,
          account: data.account ?? null,
        };
      } else {
        globalStatus = {
          isConnected: false,
          pingMs: undefined,
          account: null,
        };
      }
    } catch {
      globalStatus = {
        isConnected: false,
        pingMs: undefined,
        account: null,
      };
    } finally {
      lastFetchedAt = Date.now();
      inFlightFetch = null;
      notify();
    }
  })();

  return inFlightFetch;
}

function handleVisibilityChange() {
  if (typeof document === "undefined" || document.hidden || subscriberCount === 0) {
    return;
  }
  if (Date.now() - lastFetchedAt >= POLL_INTERVAL_MS) {
    void fetchAccountStatus();
  }
}

/**
 * Unified MT5 connection status hook.
 * Shared across StatusBar, ContextRail, and Header without spawning duplicate setIntervals.
 * Pauses polling while the tab is hidden.
 */
export function useMt5Connection(): Mt5ConnectionStatus {
  const [status, setStatus] = useState<Mt5ConnectionStatus>(globalStatus);

  useEffect(() => {
    listeners.add(setStatus);
    subscriberCount++;

    if (subscriberCount === 1) {
      if (Date.now() - lastFetchedAt >= POLL_INTERVAL_MS) {
        void fetchAccountStatus();
      }
      pollTimer = setInterval(() => {
        void fetchAccountStatus();
      }, POLL_INTERVAL_MS);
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
