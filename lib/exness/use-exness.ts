import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import type {
  ExnessAccountState,
  ExnessHmrPeriod,
  ExnessOperationStatus,
  ExnessOrderCommand,
  ExnessSnapshot,
  ExnessTick,
} from "./types";

export type ExnessSession = {
  snapshot: ExnessSnapshot | undefined;
  configured: boolean;
  offline: boolean;
  pending: boolean;
  error: string;
  latencyMs?: number;
  liveTick: ExnessTick | null;
  sendOrder: (cmd: ExnessOrderCommand) => Promise<{ ok: boolean; operationId?: string; error?: string }>;
  refresh: () => void;
  pollOperation: (operationId: string) => Promise<ExnessOperationStatus | null>;
};

export const ExnessContext = createContext<ExnessSession | null>(null);

export function useExness(): ExnessSession | null {
  return useContext(ExnessContext);
}

export function useExnessSession(symbol: string, enabled = true): ExnessSession {
  const queryKey = ["exness-snapshot", symbol];
  const client = useQueryClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [latencyMs, setLatencyMs] = useState<number | undefined>(undefined);
  const [liveTick, setLiveTick] = useState<ExnessTick | null>(null);

  const query = useQuery({
    queryKey,
    enabled,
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

  // Reset liveTick when symbol changes so stale quotes never leak across instruments.
  useEffect(() => {
    setLiveTick(snapshot?.tick ?? null);
  }, [symbol, snapshot?.tick?.timeMs]);

  // Subscribe to SSE /api/exness/stream for instant ticks, account state, tx results, and HMR.
  useEffect(() => {
    if (!enabled || !snapshot?.configured || typeof EventSource === "undefined") return;
    const es = new EventSource("/api/exness/stream");

    const onTick = (e: MessageEvent) => {
      try {
        const parsed = JSON.parse(e.data) as { tick?: ExnessTick };
        const tick = parsed.tick;
        if (!tick) return;
        const target = (snapshot.exnessSymbol || symbol).toUpperCase();
        if (tick.instrument.toUpperCase() === target) {
          setLiveTick(tick);
        }
      } catch {
        /* ignore malformed frame */
      }
    };

    const onAccountState = (e: MessageEvent) => {
      try {
        const parsed = JSON.parse(e.data) as { account_state?: ExnessAccountState };
        if (!parsed.account_state) return;
        client.setQueryData<ExnessSnapshot>(queryKey, (prev) =>
          prev ? { ...prev, accountState: parsed.account_state } : prev,
        );
      } catch {
        /* ignore */
      }
    };

    const onTransaction = () => {
      void client.invalidateQueries({ queryKey });
    };

    const onHmr = (e: MessageEvent) => {
      try {
        const parsed = JSON.parse(e.data) as { periods?: ExnessHmrPeriod[] };
        if (!parsed.periods) return;
        const target = (snapshot.exnessSymbol || symbol).toUpperCase();
        client.setQueryData<ExnessSnapshot>(queryKey, (prev) =>
          prev
            ? {
                ...prev,
                allHmrPeriods: parsed.periods,
                hmrPeriods: parsed.periods!.filter(
                  (p) => p.instrument.toUpperCase() === target,
                ),
              }
            : prev,
        );
      } catch {
        /* ignore */
      }
    };

    es.addEventListener("tick", onTick);
    es.addEventListener("account_state", onAccountState);
    es.addEventListener("transaction_event", onTransaction);
    es.addEventListener("snapshot", onTransaction);
    es.addEventListener("hmr_update", onHmr);

    return () => {
      es.close();
    };
  }, [enabled, snapshot?.configured, snapshot?.exnessSymbol, symbol, client]);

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
          const msg = data?.message || data?.error || `HTTP ${res.status}`;
          setError(msg);
          return { ok: false, error: msg };
        }
        void client.invalidateQueries({ queryKey });
        return { ok: true, operationId: data?.operationId as string | undefined };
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
    void client.invalidateQueries({ queryKey });
  }, [client, queryKey]);

  return useMemo<ExnessSession>(
    () => ({
      snapshot,
      configured: Boolean(snapshot?.configured),
      offline: Boolean(query.isError || snapshot?.offline),
      pending,
      error,
      latencyMs,
      liveTick: liveTick ?? snapshot?.tick ?? null,
      sendOrder,
      refresh,
      pollOperation,
    }),
    [snapshot, query.isError, pending, error, latencyMs, liveTick, sendOrder, refresh, pollOperation],
  );
}
