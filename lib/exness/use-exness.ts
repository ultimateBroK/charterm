import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import { openSharedSse } from "@/lib/common/shared-sse";
import { invalidateExnessDeals } from "@/lib/exness/history-query";
import type { Mt5TradeEventPayload } from "@/lib/mt5/trade-events";
import type {
  ExnessAccountState,
  ExnessConfigStatus,
  ExnessHmrPeriod,
  ExnessOperationStatus,
  ExnessOrder,
  ExnessOrderCommand,
  ExnessPosition,
  ExnessSnapshot,
  ExnessTick,
} from "./types";

export const EXNESS_TRADE_EVENT = "charterm:exness-trade-event";

export type ExnessTradeEventDetail = {
  event: Mt5TradeEventPayload;
  dedupeKey: string;
};

function emitExnessTradeSound(cmd: ExnessOrderCommand, operationId?: string) {
  if (typeof window === "undefined") return;
  const dedupeKey = operationId ? `exn:${operationId}` : `exn:${cmd.action}:${Date.now()}`;
  const isClose = cmd.action === "close_position" || cmd.action === "close_all";
  const isCancel = cmd.action === "cancel_order" || cmd.action === "cancel_all";
  const isPending = cmd.action === "place_order";
  const isModify = cmd.action === "modify_order";
  const sym = ("symbol" in cmd && cmd.symbol ? cmd.symbol : "EXNESS").toUpperCase();
  const vol = "volume" in cmd && typeof cmd.volume === "number" ? cmd.volume : 0;
  const side: "BUY" | "SELL" =
    "side" in cmd && cmd.side === "sell" ? "SELL" : "BUY";
  const ticket = Number.parseInt(operationId ?? "", 10) || 0;
  const now = Date.now();
  const event: Mt5TradeEventPayload = isClose
    ? {
        kind: "manual_close_be",
        ticket,
        symbol: sym,
        direction: side,
        volume: vol,
        price: 0,
        orderStatus: "filled",
        actionLabel:
          cmd.action === "close_all"
            ? { en: "Exness Close All", vi: "Đóng tất cả Exness" }
            : { en: "Exness Position Closed", vi: "Đóng vị thế Exness" },
        venue: "exness",
        volumeLabel: vol > 0 ? `${vol.toFixed(2)} lot` : undefined,
        timestamp: now,
      }
    : isCancel
      ? {
          kind: "order_open",
          ticket,
          symbol: sym,
          direction: side,
          volume: vol,
          price: 0,
          orderStatus: "cancelled",
          actionLabel:
            cmd.action === "cancel_all"
              ? { en: "Exness Cancel All", vi: "Huỷ tất cả lệnh chờ Exness" }
              : { en: "Pending Order Cancelled", vi: "Đã huỷ lệnh chờ Exness" },
          venue: "exness",
          timestamp: now,
        }
      : isModify
        ? {
            kind: "sl_tp_modify",
            ticket,
            symbol: sym,
            direction: side,
            volume: vol,
            price: cmd.price ?? 0,
            sl: cmd.stop_loss_price,
            tp: cmd.take_profit_price,
            slChanged: cmd.stop_loss_price !== undefined,
            tpChanged: cmd.take_profit_price !== undefined,
            orderStatus: "open",
            actionLabel: { en: "Order Modified", vi: "Đã sửa lệnh Exness" },
            venue: "exness",
            timestamp: now,
          }
        : isPending
          ? {
              kind: "order_open",
              ticket,
              symbol: sym,
              direction: side,
              volume: vol,
              price: cmd.price,
              sl: cmd.stop_loss_price,
              tp: cmd.take_profit_price,
              orderType: cmd.order_type === "stop" ? "stop_market" : "limit",
              orderStatus: "open",
              actionLabel:
                cmd.order_type === "stop"
                  ? { en: "Stop Order Placed", vi: "Đặt lệnh Stop Exness" }
                  : { en: "Limit Order Placed", vi: "Đặt lệnh Limit Exness" },
              venue: "exness",
              volumeLabel: vol > 0 ? `${vol.toFixed(2)} lot` : undefined,
              timestamp: now,
            }
          : {
              kind: "order_open",
              ticket,
              symbol: sym,
              direction: side,
              volume: vol,
              price: 0,
              sl: cmd.stop_loss_price,
              tp: cmd.take_profit_price,
              orderType: "market",
              orderStatus: "filled",
              actionLabel: { en: "Exness Order Sent", vi: "Đã gửi lệnh Exness" },
              venue: "exness",
              volumeLabel: vol > 0 ? `${vol.toFixed(2)} lot` : undefined,
              timestamp: now,
            };
  window.dispatchEvent(
    new CustomEvent<ExnessTradeEventDetail>(EXNESS_TRADE_EVENT, {
      detail: { event, dedupeKey },
    }),
  );
}

export type ExnessSession = {
  config: ExnessConfigStatus | undefined;
  configLoading: boolean;
  snapshot: ExnessSnapshot | undefined;
  snapshotLoading: boolean;
  configured: boolean;
  offline: boolean;
  pending: boolean;
  error: string;
  latencyMs?: number;
  liveTick: ExnessTick | null;
  liveTicks: Record<string, ExnessTick>;
  sendOrder: (cmd: ExnessOrderCommand) => Promise<{ ok: boolean; operationId?: string; error?: string }>;
  refresh: () => void;
  pollOperation: (operationId: string) => Promise<ExnessOperationStatus | null>;
};

export const ExnessContext = createContext<ExnessSession | null>(null);

export function useExness(): ExnessSession | null {
  return useContext(ExnessContext);
}

export function useExnessSession(symbol: string, enabled = true): ExnessSession {
  const configQueryKey = useMemo(() => ["exness-config"] as const, []);
  const queryKey = useMemo(() => ["exness-snapshot", symbol] as const, [symbol]);
  const client = useQueryClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [latencyMs, setLatencyMs] = useState<number | undefined>(undefined);
  const [liveTicks, setLiveTicks] = useState<Record<string, ExnessTick>>({});

  // Local file read (<2ms) — stays accurate even when upstream /snapshot times out.
  const configQuery = useQuery({
    queryKey: configQueryKey,
    enabled,
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/exness/config", {
        cache: "no-store",
        signal: AbortSignal.any([signal, AbortSignal.timeout(4_000)]),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as ExnessConfigStatus;
    },
    staleTime: 30_000,
    retry: 1,
    retryDelay: 500,
  });

  const query = useQuery({
    queryKey,
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const started = performance.now();
      const res = await fetch(`/api/exness/snapshot?symbol=${encodeURIComponent(symbol)}`, {
        cache: "no-store",
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      });
      const json = (await res.json()) as ExnessSnapshot;
      setLatencyMs(Math.max(1, Math.round(performance.now() - started)));
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      return json;
    },
    refetchInterval: enabled ? 5000 : false,
    retry: false,
    staleTime: 0,
  });

  const snapshot = query.data;
  const effectiveConfig = configQuery.data ?? snapshot?.config;
  const configured = Boolean(effectiveConfig?.configured ?? snapshot?.configured);
  const targetSymbol = (snapshot?.exnessSymbol || symbol).toUpperCase();

  // Merge snapshot ticks into liveTicks map (keeping fresher SSE ticks intact).
  useEffect(() => {
    if (!snapshot) return;
    setLiveTicks((prev) => {
      let next = prev;
      const upsert = (t: ExnessTick | null | undefined) => {
        if (!t?.instrument) return;
        const key = t.instrument.toUpperCase();
        const cur = next[key];
        if (!cur || t.timeMs >= cur.timeMs) {
          if (next === prev) next = { ...prev };
          next[key] = t;
        }
      };
      upsert(snapshot.tick);
      if (snapshot.ticks) {
        for (const t of Object.values(snapshot.ticks)) upsert(t);
      }
      return next;
    });
  }, [snapshot]);

  // Subscribe to shared cross-tab SSE /api/exness/stream for instant ticks, account state, tx results, and HMR.
  useEffect(() => {
    if (!enabled || !configured || typeof EventSource === "undefined") return;
    let txRefetchTimer: number | null = null;
    const conn = openSharedSse("/api/exness/stream", {
      listenMessage: false,
      events: ["tick", "account_state", "transaction_event", "snapshot", "hmr_update", "status"],
      onEvent: (eventName, raw) => {
        try {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (eventName === "tick") {
            const tick = parsed.tick as ExnessTick | undefined;
            if (tick?.instrument) {
              const key = tick.instrument.toUpperCase();
              setLiveTicks((prev) => {
                const cur = prev[key];
                if (cur && tick.timeMs < cur.timeMs) return prev;
                return { ...prev, [key]: tick };
              });
            }
          } else if (eventName === "account_state") {
            const st = parsed.account_state as ExnessAccountState | undefined;
            if (!st) return;
            client.setQueryData<ExnessSnapshot>(queryKey, (prev) =>
              prev ? { ...prev, accountState: st } : prev,
            );
          } else if (eventName === "snapshot") {
            // Apply real Exness WS trading_state_snapshot directly (zero redundant HTTP refetch).
            const wsSnap = parsed.snapshot as
              | {
                  accountState?: ExnessAccountState;
                  positions?: ExnessPosition[];
                  orders?: ExnessOrder[];
                }
              | undefined;
            if (!wsSnap) return;
            client.setQueryData<ExnessSnapshot>(queryKey, (prev) =>
              prev
                ? {
                    ...prev,
                    accountState: wsSnap.accountState ?? prev.accountState,
                    positions: wsSnap.positions ?? prev.positions,
                    orders: wsSnap.orders ?? prev.orders,
                  }
                : prev,
            );
          } else if (eventName === "transaction_event") {
            const ev = parsed.event as Record<string, unknown> | undefined;
            const opId = typeof ev?.operation_id === "string" ? ev.operation_id : "";
            const status = typeof ev?.status === "string" ? ev.status : "";
            if (opId) {
              const opUpdate: ExnessOperationStatus = {
                operationId: opId,
                clientRequestId: typeof ev?.client_request_id === "string" ? ev.client_request_id : null,
                status: status || "updated",
                errorCode: typeof ev?.error_code === "number" ? ev.error_code : null,
                errorMessage: typeof ev?.error_message === "string" ? ev.error_message : null,
                updatedAtMs: Date.now(),
              };
              client.setQueryData<ExnessSnapshot>(queryKey, (prev) => {
                if (!prev) return prev;
                const list = prev.recentOperations ?? [];
                const nextOps = list.some((x) => x.operationId === opId)
                  ? list.map((x) => (x.operationId === opId ? opUpdate : x))
                  : [opUpdate, ...list].slice(0, 20);
                return { ...prev, recentOperations: nextOps };
              });
            }
            if (txRefetchTimer !== null) window.clearTimeout(txRefetchTimer);
            txRefetchTimer = window.setTimeout(() => {
              txRefetchTimer = null;
              void client.invalidateQueries({ queryKey });
            }, 150);
          } else if (eventName === "hmr_update") {
            const periods = parsed.periods as ExnessHmrPeriod[] | undefined;
            if (!periods) return;
            client.setQueryData<ExnessSnapshot>(queryKey, (prev) =>
              prev
                ? {
                    ...prev,
                    allHmrPeriods: periods,
                    hmrPeriods: periods.filter((p) => p.instrument.toUpperCase() === targetSymbol),
                  }
                : prev,
            );
          }
        } catch {
          /* ignore malformed frame */
        }
      },
    });

    return () => {
      if (txRefetchTimer !== null) window.clearTimeout(txRefetchTimer);
      conn.close();
    };
  }, [enabled, configured, targetSymbol, queryKey, client]);

  const sendOrder = useCallback(
    async (cmd: ExnessOrderCommand) => {
      if (busy.current) return { ok: false, error: "Request in progress" };
      unlockTradingAudio();
      busy.current = true;
      setPending(true);
      setError("");
      try {
        const res = await fetch("/api/exness/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cmd),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = data?.error || data?.message || `HTTP ${res.status}`;
          setError(msg);
          return { ok: false, error: msg };
        }
        const opId = data?.operationId as string | undefined;
        emitExnessTradeSound(cmd, opId);
        void client.invalidateQueries({ queryKey });
        void invalidateExnessDeals(client);
        return { ok: true, operationId: opId };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Network error";
        setError(msg);
        return { ok: false, error: msg };
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [client, queryKey],
  );

  const pollOperation = useCallback(async (operationId: string) => {
    try {
      const res = await fetch(`/api/exness/operations/${encodeURIComponent(operationId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return null;
      return (await res.json()) as ExnessOperationStatus;
    } catch {
      return null;
    }
  }, []);

  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: configQueryKey });
    void client.invalidateQueries({ queryKey });
  }, [client, configQueryKey, queryKey]);

  const snapshotError = query.error instanceof Error ? query.error.message : "";
  const activeLiveTick = liveTicks[targetSymbol] ?? snapshot?.tick ?? null;

  return useMemo<ExnessSession>(
    () => ({
      config: effectiveConfig,
      configLoading: configQuery.isLoading,
      snapshot,
      snapshotLoading: query.isLoading,
      configured,
      offline: Boolean(query.isError || snapshot?.offline),
      pending,
      error: error || snapshotError,
      latencyMs,
      liveTick: activeLiveTick,
      liveTicks,
      sendOrder,
      refresh,
      pollOperation,
    }),
    [
      effectiveConfig,
      configQuery.isLoading,
      snapshot,
      query.isLoading,
      configured,
      query.isError,
      pending,
      error,
      snapshotError,
      latencyMs,
      activeLiveTick,
      liveTicks,
      sendOrder,
      refresh,
      pollOperation,
    ],
  );
}
