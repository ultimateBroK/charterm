"use client";

import { useState, useEffect } from "react";
import type { Mt5AccountSummary } from "./types";
import { DEFAULT_AUTO_REFRESH_SEC, useMt5AutoRefresh } from "./use-mt5-auto-refresh";
import {
  DEFAULT_TRACKING_ACCOUNT,
  loadLabSettings,
  sanitizeTrackingAccountPreference,
} from "@/lib/lab-settings";
import { adaptProprSnapshotToMt5 } from "@/lib/propr/mt5-adapter";
import { getProprStreamHealth } from "@/lib/propr/stream-client";
import type { ProprPortfolioSnapshot } from "@/lib/propr/types";

export type Mt5ConnectionStatus = {
  isConnected: boolean;
  pingMs?: number;
  account: Mt5AccountSummary | null;
  provider?: "mt5" | "propr";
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
let activeFetchSeq = 0;
let visibilityBound = false;

const DEFAULT_POLL_INTERVAL_MS = DEFAULT_AUTO_REFRESH_SEC * 1000;
const MANUAL_HEARTBEAT_INTERVAL_MS = 15_000;
const PROPR_FAILURE_THRESHOLD = 3;
const PROPR_STREAM_FRESH_MS = 15_000;
const PROPR_MIN_POLL_MS = 5_000;
const PROPR_SSE_POLL_MS = 15_000;
let activePollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
let consecutiveProprFailures = 0;
let mt5Offline = false;
let lastProprFetchedAt = 0;

function isSameConnectionStatus(a: Mt5ConnectionStatus, b: Mt5ConnectionStatus): boolean {
  if (a.isConnected !== b.isConnected || a.pingMs !== b.pingMs || a.provider !== b.provider) {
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
  activeFetchSeq = 0;
  activePollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
  consecutiveProprFailures = 0;
  mt5Offline = false;
  lastProprFetchedAt = 0;
  globalStatus = {
    isConnected: false,
    pingMs: undefined,
    account: null,
  };
}

export function isMt5ConfirmedOffline(): boolean {
  return mt5Offline;
}

async function fetchAccountStatus(opts?: { force?: boolean; reprobeMt5?: boolean }) {
  if (typeof document !== "undefined" && document.hidden && !opts?.force) {
    return;
  }
  if (inFlightFetch && !opts?.force) {
    return inFlightFetch;
  }

  const seq = ++activeFetchSeq;
  const runPromise = (async () => {
    const tracking = sanitizeTrackingAccountPreference(
      loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
    );

    const publishIfCurrent = (snapshot: Mt5ConnectionStatus) => {
      if (seq !== activeFetchSeq) return;
      publishMt5ConnectionSnapshot(snapshot);
    };

    const fetchProprStatus = async (): Promise<"connected" | "unconfigured" | "failed"> => {
      const stream = getProprStreamHealth();
      const streamFresh =
        stream.connected &&
        stream.lastEventAt > 0 &&
        Date.now() - stream.lastEventAt < PROPR_STREAM_FRESH_MS;
      const minInterval = streamFresh ? PROPR_SSE_POLL_MS : PROPR_MIN_POLL_MS;
      if (
        !opts?.force &&
        lastProprFetchedAt > 0 &&
        Date.now() - lastProprFetchedAt < minInterval
      ) {
        return globalStatus.provider === "propr" && globalStatus.isConnected
          ? "connected"
          : "unconfigured";
      }
      lastProprFetchedAt = Date.now();
      try {
        const pStart = typeof performance !== "undefined" ? performance.now() : Date.now();
        const url = tracking.proprAccountId
          ? `/api/propr/account?accountId=${encodeURIComponent(tracking.proprAccountId)}`
          : "/api/propr/account";
        const proprRes = await fetch(url);
        const pElapsed = Math.max(
          0,
          Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - pStart),
        );
        if (proprRes.ok) {
          const proprJson = (await proprRes.json()) as { ok?: boolean } & ProprPortfolioSnapshot;
          if (proprJson?.ok && !proprJson.configured) {
            consecutiveProprFailures = 0;
            return "unconfigured";
          }
          if (proprJson?.ok && proprJson.configured && proprJson.selectedAccount) {
            const adapted = adaptProprSnapshotToMt5(proprJson);
            if (adapted) {
              consecutiveProprFailures = 0;
              publishIfCurrent({
                isConnected: true,
                pingMs: pElapsed,
                account: adapted.account,
                provider: "propr",
              });
              return "connected";
            }
          }
        }
      } catch {
        // ignore transient Propr errors and apply failure threshold below
      }
      consecutiveProprFailures++;
      return "failed";
    };

    const shouldKeepProprConnected = (): boolean => {
      if (!globalStatus.isConnected || globalStatus.provider !== "propr") return false;
      if (consecutiveProprFailures < PROPR_FAILURE_THRESHOLD) return true;
      const stream = getProprStreamHealth();
      return (
        stream.connected &&
        stream.lastEventAt > 0 &&
        Date.now() - stream.lastEventAt < PROPR_STREAM_FRESH_MS
      );
    };

    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      // If user explicitly pinned Propr in Settings, query Propr directly (never touch MT5)
      if (tracking.mode === "propr") {
        const result = await fetchProprStatus();
        if (result === "connected") return;
        if (result === "failed" && shouldKeepProprConnected()) return;
        publishIfCurrent({
          isConnected: false,
          pingMs: undefined,
          account: null,
          provider: "propr",
        });
        return;
      }

      // Skip background MT5 polling while MT5 is confirmed offline until an explicit
      // reprobe (tab focus / settings change / manual refresh).
      const shouldProbeMt5 = !mt5Offline || Boolean(opts?.force) || Boolean(opts?.reprobeMt5);
      if (shouldProbeMt5) {
        const res = await fetch("/api/mt5/account?includeHistory=0");
        const end = typeof performance !== "undefined" ? performance.now() : Date.now();
        const elapsed = Math.max(0, Math.round(end - start));

        if (res.ok) {
          const data = await res.json();
          if (data.connected !== false && data.account) {
            mt5Offline = false;
            consecutiveProprFailures = 0;
            publishIfCurrent({
              isConnected: true,
              pingMs: elapsed,
              account: data.account,
              provider: "mt5",
            });
            return;
          }
        }
        mt5Offline = true;
      }

      // Auto mode: MT5 not detected -> fallback to read-only Propr Live account if configured
      if (tracking.mode === "auto") {
        const result = await fetchProprStatus();
        if (result === "connected") return;
        if (result === "failed" && shouldKeepProprConnected()) return;
      }

      publishIfCurrent({
        isConnected: false,
        pingMs: undefined,
        account: null,
        provider: tracking.mode === "mt5" ? "mt5" : undefined,
      });
    } catch {
      mt5Offline = true;
      if (tracking.mode === "auto") {
        const result = await fetchProprStatus();
        if (result === "connected") return;
        if (result === "failed" && shouldKeepProprConnected()) return;
      }
      publishIfCurrent({
        isConnected: false,
        pingMs: undefined,
        account: null,
        provider: tracking.mode === "mt5" ? "mt5" : undefined,
      });
    } finally {
      if (seq === activeFetchSeq) {
        inFlightFetch = null;
      }
    }
  })();

  inFlightFetch = runPromise;
  return runPromise;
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
  // Returning to the tab re-probes MT5 once even if it was previously offline.
  if (mt5Offline || Date.now() - lastFetchedAt >= Math.min(activePollIntervalMs, 1_500)) {
    void fetchAccountStatus({ reprobeMt5: true });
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

    if (typeof window !== "undefined") {
      const onSettingsChanged = () => {
        void fetchAccountStatus({ force: true });
      };
      window.addEventListener("charterm:settings-changed", onSettingsChanged);
      return () => {
        window.removeEventListener("charterm:settings-changed", onSettingsChanged);
        listeners.delete(setStatus);
        subscriberCount = Math.max(0, subscriberCount - 1);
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
