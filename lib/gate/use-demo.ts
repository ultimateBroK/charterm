import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import {
  adaptDemo,
  GATE_DEMO_MARKET_STORAGE_KEY,
  gateDemoFeedSource,
  parseGateDemoMarket,
  type Command,
  type GateDemoMarket,
  type Snapshot,
} from "./demo";
import { detectDemoSnapshotTradeEvents, emitDemoTradeEvents } from "./trade-sound-events";

const idKey = "charterm:gate-demo:id:v2";
function clientId() {
  let id = localStorage.getItem(idKey);
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem(idKey, id);
  }
  return id;
}

export function readStoredGateDemoMarket(): GateDemoMarket {
  if (typeof window === "undefined") return "cfd";
  try {
    return parseGateDemoMarket(window.localStorage.getItem(GATE_DEMO_MARKET_STORAGE_KEY));
  } catch {
    return "cfd";
  }
}

export function saveStoredGateDemoMarket(market: GateDemoMarket) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GATE_DEMO_MARKET_STORAGE_KEY, market);
  } catch {}
}

export function useDemoSession(
  chart: string,
  enabled = true,
  market: GateDemoMarket = "cfd",
  onMarketChange?: (next: GateDemoMarket) => void,
) {
  const symbol = chart;
  const feed = gateDemoFeedSource(market);
  const queryKey = ["gate-demo", market, symbol];
  const client = useQueryClient();
  const busy = useRef(false);
  const pollEpoch = useRef(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [adminError, setAdminError] = useState("");
  const setMarket = useCallback(
    (next: GateDemoMarket) => {
      if (next === market) return;
      saveStoredGateDemoMarket(next);
      onMarketChange?.(next);
    },
    [market, onMarketChange],
  );
  async function request(
    signal: AbortSignal,
    body?: string,
  ): Promise<{ value: Snapshot; rttMs: number }> {
    const started = performance.now();
    const qs =
      "symbol=" +
      encodeURIComponent(symbol) +
      (market === "futures" ? "&market=futures" : "");
    const response = await fetch("/api/gate/demo?" + qs, {
      method: body ? "POST" : "GET",
      headers: {
        "x-demo-id": clientId(),
        "Content-Type": "application/json",
      },
      body,
      cache: "no-store",
      signal,
    });
    const value = await response.json();
    if (!response.ok || !value.account) throw Error(value.error ?? "offline");
    return { value, rttMs: Math.max(1, Math.round(performance.now() - started)) };
  }
  const [latencyMs, setLatencyMs] = useState<number | undefined>(undefined);
  const query = useQuery({
    queryKey,
    enabled,
    queryFn: async ({ signal }) => {
      const startEpoch = pollEpoch.current;
      const { value, rttMs } = await request(
        AbortSignal.any([signal, AbortSignal.timeout(6000)]),
      );
      setLatencyMs(rttMs);
      // Discard stale poll responses that raced with an in-flight POST mutation.
      if (startEpoch !== pollEpoch.current) {
        return client.getQueryData<Snapshot>(queryKey) ?? value;
      }
      return value;
    },
    refetchInterval: (q) => {
      if (!enabled) return false;
      return q.state.error?.message === "loading" ? 350 : 1000;
    },
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const snapshot = query.data;
  const prevSnapshotRef = useRef<Snapshot | null>(null);
  const view = useMemo(() => adaptDemo(snapshot), [snapshot]);

  useEffect(() => {
    prevSnapshotRef.current = null;
    setError("");
  }, [market, symbol]);

  useEffect(() => {
    if (!enabled) {
      prevSnapshotRef.current = null;
      return;
    }
    if (!snapshot) return;
    const prev = prevSnapshotRef.current;
    if (!prev) {
      prevSnapshotRef.current = snapshot;
      return;
    }
    if (prev.account.revision !== snapshot.account.revision) {
      const events = detectDemoSnapshotTradeEvents(prev, snapshot);
      prevSnapshotRef.current = snapshot;
      emitDemoTradeEvents(events, snapshot.account.revision, false);
    }
  }, [enabled, snapshot]);

  async function send(cmd: Command) {
    if (!snapshot || busy.current) return false;
    const isAdminAction =
      cmd.action === "reset" ||
      cmd.action === "balance" ||
      cmd.action === "clear_history";
    const isTradeAction =
      cmd.action === "place" ||
      cmd.action === "close" ||
      cmd.action === "partial_close" ||
      cmd.action === "close_all" ||
      cmd.action === "cancel" ||
      cmd.action === "cancel_all" ||
      cmd.action === "modify";
    if (isTradeAction) {
      unlockTradingAudio();
    }
    busy.current = true;
    pollEpoch.current += 1;
    setPending(true);
    if (isAdminAction) setAdminError("");
    else setError("");
    try {
      await client.cancelQueries({ queryKey });
      const { value: updated, rttMs } = await request(
        AbortSignal.timeout(8000),
        JSON.stringify({ ...cmd, revision: snapshot.account.revision }),
      );
      setLatencyMs(rttMs);
      pollEpoch.current += 1;
      const prev = prevSnapshotRef.current ?? snapshot;
      prevSnapshotRef.current = updated;
      if (isTradeAction) {
        const events = detectDemoSnapshotTradeEvents(prev, updated);
        emitDemoTradeEvents(events, updated.account.revision, true);
      }
      client.setQueryData(queryKey, updated);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "offline";
      if (isAdminAction) setAdminError(message);
      else setError(message);
      void query.refetch();
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return {
    snapshot,
    view,
    pending,
    send,
    refresh: () => query.refetch(),
    error,
    adminError,
    clearAdminError: () => setAdminError(""),
    reason: query.error?.message,
    offline: query.isError || query.isPaused,
    latencyMs,
    chart,
    market,
    feed,
    setMarket,
  };
}
export const DemoContext = createContext<ReturnType<
  typeof useDemoSession
> | null>(null);
export const useDemo = () => useContext(DemoContext);
