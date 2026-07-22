"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type State<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
  refetch: () => void;
};

type CacheRecord<T> = {
  data: T;
  timestamp: number;
};

// Client-side SWR cache store across component mounts
const clientCache = new Map<string, CacheRecord<unknown>>();

export type UseDeskFetchOptions = {
  /** Refresh interval in ms (default: 60,000ms = 1 minute) */
  refreshIntervalMs?: number;
  /** Enable background auto-refresh (default: true) */
  autoRefresh?: boolean;
};

export function useDeskFetch<T>(
  url: string | null,
  options?: UseDeskFetchOptions,
): State<T> {
  const refreshIntervalMs = options?.refreshIntervalMs ?? 60_000;
  const autoRefresh = options?.autoRefresh ?? true;

  const cached = url
    ? (clientCache.get(url) as CacheRecord<T> | undefined)
    : undefined;

  const [data, setData] = useState<T | null>(cached ? cached.data : null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(url ? !cached : false);

  const fetchIdRef = useRef(0);
  const isMountedRef = useRef(true);

  const executeFetch = useCallback(
    async (isManual = false) => {
      if (!url) {
        if (isMountedRef.current) setLoading(false);
        return;
      }

      fetchIdRef.current += 1;
      const currentFetchId = fetchIdRef.current;

      const existing = clientCache.get(url) as CacheRecord<T> | undefined;

      if (isManual) {
        if (isMountedRef.current) setLoading(true);
      } else if (!existing && isMountedRef.current) {
        setLoading(true);
      }

      if (isMountedRef.current) setError(null);

      // Add timestamp cache buster & bypassCache flag on fetch
      const finalUrl = `${url}${url.includes("?") ? "&" : "?"}_t=${Date.now()}&bypassCache=true`;

      try {
        const res = await fetch(finalUrl, {
          method: "GET",
          headers: { "Cache-Control": "no-cache, no-store" },
        });

        const json = (await res.json()) as T;

        if (!res.ok) {
          const errObj = json as unknown as { error?: string };
          throw new Error(errObj?.error || `HTTP ${res.status}`);
        }

        if (isMountedRef.current && currentFetchId === fetchIdRef.current) {
          clientCache.set(url, { data: json, timestamp: Date.now() });
          setData(json);
          setLoading(false);
        }
      } catch (err: unknown) {
        if (isMountedRef.current && currentFetchId === fetchIdRef.current) {
          if (!existing) {
            setError(err instanceof Error ? err.message : "Fetch failed");
          }
          setLoading(false);
        }
      }
    },
    [url],
  );

  const refetch = useCallback(() => {
    void executeFetch(true);
  }, [executeFetch]);

  // Initial fetch on url change
  useEffect(() => {
    isMountedRef.current = true;
    void executeFetch(false);

    return () => {
      isMountedRef.current = false;
    };
  }, [url, executeFetch]);

  // Auto refresh interval effect (default 1 min = 60,000ms)
  useEffect(() => {
    if (!url || !autoRefresh || refreshIntervalMs <= 0) return;

    const interval = setInterval(() => {
      void executeFetch(false);
    }, refreshIntervalMs);

    return () => {
      clearInterval(interval);
    };
  }, [url, autoRefresh, refreshIntervalMs, executeFetch]);

  return { data, error, loading, refetch };
}

