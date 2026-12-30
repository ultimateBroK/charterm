import { useCallback, useEffect, useRef, useState } from "react";
import type { BottomDockTab } from "../terminal-bottom-dock";
import {
  EMPTY_EXECUTION_SPLIT,
  fetchDeskSignalDetail,
  fetchDeskSignals,
  type ExecutionSplitStats,
  type SignalStateEvent,
  type TrackedSignalView,
} from "@/lib/desk/signals-client";

export function useDockSignals(activeTab: BottomDockTab, isChartMaximized: boolean, isVi: boolean) {
  const [signals, setSignals] = useState<TrackedSignalView[]>([]);
  const [executionSplit, setExecutionSplit] = useState<ExecutionSplitStats>(EMPTY_EXECUTION_SPLIT);
  const [signalsLoading, setSignalsLoading] = useState(false);
  const [signalsError, setSignalsError] = useState<string | null>(null);
  const [signalsRefreshTick, setSignalsRefreshTick] = useState(0);
  const [selectedSignal, setSelectedSignal] = useState<TrackedSignalView | null>(null);
  const [signalDetailOpen, setSignalDetailOpen] = useState(false);
  const [signalEvents, setSignalEvents] = useState<SignalStateEvent[]>([]);
  const [signalDetailLoading, setSignalDetailLoading] = useState(false);
  const [signalDetailError, setSignalDetailError] = useState<string | null>(null);

  // Lazily fetch tracked signals only when the Signals tab is active and dock is open
  useEffect(() => {
    if (activeTab !== "signals" || isChartMaximized) return;
    const ac = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      ac.abort();
    }, 10_000);
    setSignalsLoading(true);
    setSignalsError(null);
    void fetchDeskSignals({ limit: 100 }, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        setSignals(res.signals);
        setExecutionSplit(res.executionSplit);
      })
      .catch((err: unknown) => {
        if (timedOut) {
          setSignalsError(
            isVi
              ? "Hết thời gian tải tín hiệu (10s). Bấm thử lại."
              : "Signal request timed out (10s). Click retry.",
          );
          return;
        }
        if (ac.signal.aborted) return;
        setSignalsError(err instanceof Error ? err.message : "Failed to load signals");
      })
      .finally(() => {
        clearTimeout(timeoutId);
        if (!ac.signal.aborted || timedOut) setSignalsLoading(false);
      });
    return () => {
      clearTimeout(timeoutId);
      ac.abort();
    };
  }, [activeTab, isChartMaximized, signalsRefreshTick, isVi]);

  // Fetch immutable signal detail + events when drawer opens for a row
  const selectedSignalId = selectedSignal?.id ?? null;
  const selectedSignalIdRef = useRef<string | null>(selectedSignalId);
  selectedSignalIdRef.current = selectedSignalId;
  useEffect(() => {
    if (!signalDetailOpen || !selectedSignalId) return;
    const ac = new AbortController();
    setSignalDetailLoading(true);
    setSignalDetailError(null);
    setSignalEvents([]);
    void fetchDeskSignalDetail(selectedSignalId, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        if (res.signal) {
          const detail = res.signal;
          setSelectedSignal((prev) =>
            prev && prev.id === detail.id
              ? {
                  ...detail,
                  comparableStats: detail.comparableStats ?? prev.comparableStats,
                  snapshotCandles: detail.snapshotCandles ?? prev.snapshotCandles,
                }
              : detail,
          );
        }
        setSignalEvents(res.events);
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        setSignalDetailError(err instanceof Error ? err.message : "Failed to load signal detail");
      })
      .finally(() => {
        if (!ac.signal.aborted) setSignalDetailLoading(false);
      });
    return () => ac.abort();
  }, [signalDetailOpen, selectedSignalId]);

  const handleOpenSignalDetail = useCallback((sig: TrackedSignalView) => {
    setSelectedSignal(sig);
    setSignalDetailOpen(true);
  }, []);

  const handleRefreshSignals = useCallback(() => {
    setSignalsRefreshTick((n) => n + 1);
  }, []);

  const handleSignalExecutionLinked = useCallback(
    (linked: TrackedSignalView, event: SignalStateEvent | null) => {
      setSelectedSignal((prev) =>
        prev && prev.id === linked.id
          ? {
              ...linked,
              comparableStats: linked.comparableStats ?? prev.comparableStats,
              snapshotCandles: linked.snapshotCandles ?? prev.snapshotCandles,
            }
          : prev,
      );
      if (event && selectedSignalIdRef.current === linked.id) {
        setSignalEvents((prev) => (prev.some((e) => e.id === event.id) ? prev : [...prev, event]));
      }
      setSignalsRefreshTick((n) => n + 1);
    },
    [],
  );

  return {
    signals, executionSplit, signalsLoading, signalsError,
    selectedSignal, signalDetailOpen, setSignalDetailOpen,
    signalEvents, signalDetailLoading, signalDetailError,
    handleRefreshSignals, handleOpenSignalDetail, handleSignalExecutionLinked,
  };
}
