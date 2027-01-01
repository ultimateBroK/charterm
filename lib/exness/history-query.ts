import { useContext, useEffect, useRef, useState } from "react";
import { QueryClientContext, type QueryClient } from "@tanstack/react-query";
import type { ExnessDeal } from "./types";

export const EXNESS_DEALS_QUERY_PREFIX = ["exness-history", "deals"] as const;

export function exnessDealsQueryKey(limit: number) {
  return [...EXNESS_DEALS_QUERY_PREFIX, limit] as const;
}

export function invalidateExnessDeals(client: QueryClient) {
  return client.invalidateQueries({ queryKey: EXNESS_DEALS_QUERY_PREFIX });
}

export async function fetchExnessDeals(
  limit: number,
  signal?: AbortSignal,
): Promise<ExnessDeal[]> {
  const res = await fetch(`/api/exness/history?kind=deals&limit=${limit}`, {
    cache: "no-store",
    signal,
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as { items?: ExnessDeal[] } | null;
  return Array.isArray(data?.items) ? data.items : [];
}

/**
 * Shared Exness deals loader backed by React Query cache when a QueryClient is present,
 * while staying safe in isolated SSR/unit tests without QueryClientProvider.
 */
export function useExnessDeals({
  enabled,
  limit = 50,
  positionsCount,
  refreshKey,
}: {
  enabled: boolean;
  limit?: number;
  positionsCount?: number;
  refreshKey?: string | number;
}): ExnessDeal[] {
  const client = useContext(QueryClientContext);
  const [deals, setDeals] = useState<ExnessDeal[]>([]);
  const prevPositionsRef = useRef<number | undefined>(positionsCount);

  useEffect(() => {
    if (!enabled) {
      setDeals([]);
      prevPositionsRef.current = positionsCount;
      return;
    }
    const positionsChanged =
      prevPositionsRef.current !== undefined && prevPositionsRef.current !== positionsCount;
    prevPositionsRef.current = positionsCount;

    let cancelled = false;
    const controller = new AbortController();
    const load = client
      ? client.fetchQuery({
          queryKey: exnessDealsQueryKey(limit),
          staleTime: positionsChanged ? 0 : 10_000,
          queryFn: ({ signal }) => fetchExnessDeals(limit, signal),
        })
      : fetchExnessDeals(limit, controller.signal);

    void load
      .then((items) => {
        if (!cancelled) setDeals(items);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [client, enabled, limit, positionsCount, refreshKey]);

  return deals;
}
