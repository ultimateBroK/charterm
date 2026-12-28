import { createContext, useContext, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adaptDemo, type Snapshot, type Command } from "./demo";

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
export function useDemoSession(chart: string, enabled = true) {
  const symbol = chart;
  const queryKey = ["gate-demo", symbol];
  const client = useQueryClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function request(
    signal: AbortSignal,
    body?: string,
  ): Promise<Snapshot> {
    const response = await fetch(
      "/api/gate/demo?symbol=" + encodeURIComponent(symbol),
      {
        method: body ? "POST" : "GET",
        headers: {
          "x-demo-id": clientId(),
          "Content-Type": "application/json",
        },
        body,
        cache: "no-store",
        signal,
      },
    );
    const value = await response.json();
    if (!response.ok || !value.account) throw Error(value.error ?? "offline");
    return value;
  }
  const query = useQuery({
    queryKey,
    enabled,
    queryFn: ({ signal }) =>
      request(AbortSignal.any([signal, AbortSignal.timeout(6000)])),
    refetchInterval: enabled ? 1000 : false,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const snapshot = query.data;
  const view = useMemo(() => adaptDemo(snapshot), [snapshot]);
  async function send(cmd: Command) {
    if (!snapshot || busy.current) return false;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const updated = await request(
        AbortSignal.timeout(8000),
        JSON.stringify({ ...cmd, revision: snapshot.account.revision }),
      );
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, updated);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "offline");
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
    error,
    reason: query.error?.message,
    offline: query.isError || query.isPaused,
    chart,
  };
}
export const DemoContext = createContext<ReturnType<
  typeof useDemoSession
> | null>(null);
export const useDemo = () => useContext(DemoContext);
