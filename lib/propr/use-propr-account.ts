"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { deriveProprLiveMetrics } from "./metrics";
import type {
  ProprConfigStatus,
  ProprEnvironment,
  ProprMarginMode,
  ProprOrderSide,
  ProprOrderType,
  ProprPortfolioSnapshot,
  ProprPositionSide,
  ProprTimeInForce,
  ProprWsEvent,
} from "./types";

export interface PlaceProprOrderPayload {
  accountId: string;
  asset: string;
  side: ProprOrderSide;
  positionSide: ProprPositionSide;
  type: ProprOrderType;
  quantity: string;
  price?: string;
  triggerPrice?: string;
  timeInForce?: ProprTimeInForce;
  reduceOnly?: boolean;
  closePosition?: boolean;
  stopLossPrice?: string;
  takeProfitPrice?: string;
}

const MUTATION_EVENTS = new Set([
  "account.updated",
  "order.created",
  "order.updated",
  "order.cancelled",
  "order.triggered",
  "order.filled",
  "order.partially_filled",
  "position.opened",
  "position.updated",
  "position.closed",
  "position.liquidated",
  "position.take_profit.hit",
  "position.stop_loss.hit",
  "trade.created",
]);

export function useProprAccount() {
  const [configStatus, setConfigStatus] = useState<ProprConfigStatus | null>(null);
  const [snapshot, setSnapshot] = useState<ProprPortfolioSnapshot | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [liveMarks, setLiveMarks] = useState<Record<string, number>>({});
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedAccountIdRef = useRef<string | null>(null);
  selectedAccountIdRef.current = selectedAccountId;

  const pendingMarksRef = useRef<Record<string, number>>({});
  const markFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/propr/config");
      const json = await res.json();
      if (json?.ok) {
        setConfigStatus(json as ProprConfigStatus);
        return json as ProprConfigStatus;
      }
    } catch {
      // non-fatal
    }
    return null;
  }, []);

  const refresh = useCallback(
    async (opts?: { accountId?: string | null; force?: boolean; silent?: boolean }) => {
      if (!opts?.silent) setRefreshing(true);
      try {
        const targetId =
          opts?.accountId !== undefined ? opts.accountId : selectedAccountIdRef.current;
        const params = new URLSearchParams();
        if (targetId) params.set("accountId", targetId);
        if (opts?.force) params.set("force", "1");
        const query = params.toString();

        const res = await fetch(`/api/propr/account${query ? `?${query}` : ""}`);
        const json = await res.json();
        if (!res.ok || !json?.ok) {
          throw new Error(json?.error || `HTTP ${res.status}`);
        }

        const data = json as ProprPortfolioSnapshot;
        setSnapshot(data);
        if (data.selectedAccountId && data.selectedAccountId !== selectedAccountIdRef.current) {
          setSelectedAccountId(data.selectedAccountId);
        }
        if (data.marks && Object.keys(data.marks).length > 0) {
          setLiveMarks((prev) => ({ ...data.marks, ...prev }));
        }
        setError(data.error ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load Propr live account");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  // Initial load
  useEffect(() => {
    void (async () => {
      await fetchConfig();
      await refresh({ force: false });
    })();
  }, [fetchConfig, refresh]);

  // Live SSE subscription (bridges server-side Propr WS without exposing API key)
  useEffect(() => {
    if (!snapshot?.configured) return;

    const es = new EventSource("/api/propr/stream");

    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as ProprWsEvent;
        if (!parsed?.type) return;

        if (parsed.type === "connected") {
          setWsConnected(true);
          return;
        }
        if (parsed.type === "disconnected") {
          setWsConnected(false);
          return;
        }
        if (parsed.type === "status") {
          setWsConnected(Boolean(parsed.data?.connected));
          return;
        }

        if (parsed.type === "mark.updated" && parsed.data) {
          const hl = (parsed.data as { marks?: { hyperliquid?: Record<string, string | number> } })
            .marks?.hyperliquid;
          if (hl && typeof hl === "object") {
            let changed = false;
            for (const [asset, raw] of Object.entries(hl)) {
              const n = Number(raw);
              if (Number.isFinite(n) && n > 0) {
                pendingMarksRef.current[asset] = n;
                changed = true;
              }
            }
            if (changed && !markFlushTimerRef.current) {
              markFlushTimerRef.current = setTimeout(() => {
                markFlushTimerRef.current = null;
                const batch = pendingMarksRef.current;
                pendingMarksRef.current = {};
                if (Object.keys(batch).length > 0) {
                  setLiveMarks((prev) => ({ ...prev, ...batch }));
                }
              }, 250);
            }
          }
          return;
        }

        if (MUTATION_EVENTS.has(parsed.type)) {
          if (refreshDebounceRef.current) clearTimeout(refreshDebounceRef.current);
          refreshDebounceRef.current = setTimeout(() => {
            refreshDebounceRef.current = null;
            void refresh({ force: true, silent: true });
          }, 400);
        }
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      setWsConnected(false);
    };

    return () => {
      es.close();
      if (markFlushTimerRef.current) {
        clearTimeout(markFlushTimerRef.current);
        markFlushTimerRef.current = null;
      }
      if (refreshDebounceRef.current) {
        clearTimeout(refreshDebounceRef.current);
        refreshDebounceRef.current = null;
      }
    };
  }, [snapshot?.configured, refresh]);

  // Safety REST refresh every 30s when tab is active
  useEffect(() => {
    if (!snapshot?.configured) return;
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void refresh({ silent: true });
    }, 30_000);
    return () => clearInterval(id);
  }, [snapshot?.configured, refresh]);

  // Live derived metrics recomputed on every throttled mark.updated batch
  const liveDerived = useMemo(() => {
    if (!snapshot?.selectedAccount) {
      return { positions: [], risk: null };
    }
    return deriveProprLiveMetrics({
      account: snapshot.selectedAccount,
      positions: snapshot.openPositions,
      dailyMetrics: snapshot.dailyMetrics,
      marks: liveMarks,
    });
  }, [snapshot, liveMarks]);

  const selectAccount = useCallback(
    async (accountId: string) => {
      setSelectedAccountId(accountId);
      await refresh({ accountId, force: true });
    },
    [refresh],
  );

  const saveConfig = useCallback(
    async (input: {
      apiKey: string;
      builderCode?: string;
      env?: ProprEnvironment;
      testConnection?: boolean;
    }) => {
      const res = await fetch("/api/propr/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Failed to save Propr config");
      }
      setConfigStatus(json as ProprConfigStatus);
      await refresh({ force: true });
      return json;
    },
    [refresh],
  );

  const placeOrder = useCallback(
    async (payload: PlaceProprOrderPayload) => {
      const res = await fetch("/api/propr/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `Order failed (HTTP ${res.status})`);
      }
      await refresh({ accountId: payload.accountId, force: true, silent: true });
      return json;
    },
    [refresh],
  );

  const cancelOrder = useCallback(
    async (accountId: string, orderId: string) => {
      const res = await fetch("/api/propr/orders/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", accountId, orderId }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `Cancel failed (HTTP ${res.status})`);
      }
      await refresh({ accountId, force: true, silent: true });
      return json;
    },
    [refresh],
  );

  const closePosition = useCallback(
    async (params: {
      accountId: string;
      asset: string;
      positionSide: ProprPositionSide;
      quantity: string;
    }) => {
      const res = await fetch("/api/propr/orders/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close_position", ...params }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `Close position failed (HTTP ${res.status})`);
      }
      await refresh({ accountId: params.accountId, force: true, silent: true });
      return json;
    },
    [refresh],
  );

  const updateMargin = useCallback(
    async (params: {
      accountId: string;
      asset: string;
      marginMode: ProprMarginMode;
      leverage: number;
    }) => {
      const res = await fetch("/api/propr/margin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `Margin update failed (HTTP ${res.status})`);
      }
      return json;
    },
    [],
  );

  return {
    configured: Boolean(snapshot?.configured ?? configStatus?.configured),
    configStatus,
    snapshot,
    selectedAccountId,
    selectAccount,
    liveMarks,
    wsConnected,
    derivedPositions: liveDerived.positions,
    derivedRisk: liveDerived.risk,
    loading,
    refreshing,
    error,
    refresh,
    saveConfig,
    placeOrder,
    cancelOrder,
    closePosition,
    updateMargin,
  };
}
