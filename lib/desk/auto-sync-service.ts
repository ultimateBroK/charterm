"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getBacktestRecords, getActiveBacktestCount, syncBacktestRecordsFromStorage } from "./backtest";
import { autoTrackPendingSignals } from "./auto-tracker";

export const AUTO_SYNC_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes = 180,000 ms

export type AutoSyncState = {
  isSyncing: boolean;
  activeCount: number;
  lastSyncedAt: Date | null;
  lastSyncSummary: string | null;
};

// Singleton guard to prevent concurrent multi-instance sync requests
let globalSyncing = false;

/**
 * Execute single auto-sync run if there are active (pending or filled) trades.
 */
export async function checkAndRunAutoSync(): Promise<{
  synced: boolean;
  updatedCount: number;
  wins: number;
  losses: number;
  activeCount: number;
}> {
  if (globalSyncing) {
    return { synced: false, updatedCount: 0, wins: 0, losses: 0, activeCount: getActiveBacktestCount() };
  }

  const records = await syncBacktestRecordsFromStorage();
  const activeCount = getActiveBacktestCount(records);

  // Requirement: If no pending/filled trades (or already hit TP/SL), do NOT run sync
  if (activeCount === 0) {
    return { synced: false, updatedCount: 0, wins: 0, losses: 0, activeCount: 0 };
  }

  globalSyncing = true;
  try {
    const res = await autoTrackPendingSignals(records);
    const updatedRecords = getBacktestRecords();
    const newActiveCount = getActiveBacktestCount(updatedRecords);
    return {
      synced: true,
      updatedCount: res.updatedCount,
      wins: res.wins,
      losses: res.losses,
      activeCount: newActiveCount,
    };
  } catch (err) {
    console.error("Auto-sync error:", err);
    return { synced: false, updatedCount: 0, wins: 0, losses: 0, activeCount: getActiveBacktestCount() };
  } finally {
    globalSyncing = false;
  }
}

/**
 * React hook to automatically sync Trade Journal / Backtest records every 3 minutes.
 * - Active when activeCount > 0 (pending or filled trades).
 * - Pauses/stops when activeCount === 0 (all hit TP/SL or closed).
 */
export function useTradeJournalAutoSync(options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const [mounted, setMounted] = useState(false);
  const [state, setState] = useState<AutoSyncState>({
    isSyncing: false,
    activeCount: 0,
    lastSyncedAt: null,
    lastSyncSummary: null,
  });

  useEffect(() => {
    if (!enabled) return;
    setMounted(true);
    syncBacktestRecordsFromStorage().then((recs) => {
      const activeCount = getActiveBacktestCount(recs);
      setState((prev) => ({ ...prev, activeCount }));
    });
  }, [enabled]);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const runSync = useCallback(async () => {
    if (!enabled) return;
    const activeCount = getActiveBacktestCount();
    if (activeCount === 0) {
      setState((prev) => ({ ...prev, activeCount: 0, isSyncing: false }));
      return;
    }

    setState((prev) => ({ ...prev, isSyncing: true }));
    const now = new Date();

    const res = await checkAndRunAutoSync();
    const newSummary = res.synced
      ? `Updated ${res.updatedCount} orders (${res.wins}W / ${res.losses}L)`
      : "No state change";

    setState({
      isSyncing: false,
      activeCount: res.activeCount,
      lastSyncedAt: now,
      lastSyncSummary: newSummary,
    });
  }, [enabled]);

  // Sync state on records change event
  useEffect(() => {
    if (!enabled) return;
    function handleRecordsUpdated() {
      const currentActive = getActiveBacktestCount();
      setState((prev) => {
        if (prev.activeCount === currentActive) return prev;
        return { ...prev, activeCount: currentActive };
      });
    }

    globalThis.addEventListener("desk_backtest_updated", handleRecordsUpdated);
    return () => {
      globalThis.removeEventListener("desk_backtest_updated", handleRecordsUpdated);
    };
  }, [enabled]);

  // Interval timer effect: runs every 3 minutes IF activeCount > 0 and enabled, otherwise clears interval
  useEffect(() => {
    // Clear existing timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // Only start 3-minute timer if enabled and there are active trades (pending or filled)
    if (enabled && state.activeCount > 0) {
      // Trigger initial check if not recently synced
      void runSync();

      timerRef.current = setInterval(() => {
        void runSync();
      }, AUTO_SYNC_INTERVAL_MS);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [enabled, state.activeCount, runSync]);

  return {
    ...state,
    mounted,
    triggerManualSync: runSync,
  };
}
