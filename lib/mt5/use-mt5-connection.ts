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

function notify() {
  for (const listener of listeners) {
    listener(globalStatus);
  }
}

async function fetchAccountStatus() {
  const start = performance.now();
  try {
    const res = await fetch("/api/mt5/account");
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
  }
  notify();
}

/**
 * Unified MT5 connection status hook.
 * Shared across StatusBar, ContextRail, and Header without spawning duplicate setIntervals.
 */
export function useMt5Connection(): Mt5ConnectionStatus {
  const [status, setStatus] = useState<Mt5ConnectionStatus>(globalStatus);

  useEffect(() => {
    listeners.add(setStatus);
    subscriberCount++;

    if (subscriberCount === 1) {
      fetchAccountStatus();
      pollTimer = setInterval(fetchAccountStatus, 10_000);
    }

    return () => {
      listeners.delete(setStatus);
      subscriberCount--;
      if (subscriberCount === 0 && pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };
  }, []);

  return status;
}
