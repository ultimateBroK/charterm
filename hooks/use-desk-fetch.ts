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

const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_SIZE = 50;
const clientCache = new Map<string, CacheRecord<unknown>>();

function cacheSet<T>(url: string, data: T) {
  if (clientCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = clientCache.keys().next().value;
    if (oldestKey !== undefined) clientCache.delete(oldestKey);
  }
  clientCache.set(url, { data, timestamp: Date.now() });
}

function cacheGet<T>(url: string): { data: T; timestamp: number } | null {
  const entry = clientCache.get(url) as CacheRecord<T> | undefined;
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    clientCache.delete(url);
    return null;
  }
  clientCache.delete(url);
  clientCache.set(url, entry);
  return entry;
}

export type UseDeskFetchOptions = {
  refreshIntervalMs?: number;
  autoRefresh?: boolean;
};

export function useDeskFetch<T>(
  url: string | null,
  options?: UseDeskFetchOptions,
): State<T> {
  const refreshIntervalMs = options?.refreshIntervalMs ?? 60_000;
  const autoRefresh = options?.autoRefresh ?? true;

  const [data, setData] = useState<T | null>(() =>
    url ? cacheGet<T>(url)?.data ?? null : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(() =>
    url ? !cacheGet<T>(url) : false,
  );

  const fetchIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const executeFetch = useCallback(
    async (isManual = false) => {
      if (!url) {
        setLoading(false);
        return;
      }

      abortRef.current?.abort();
      const abort = new AbortController();
      abortRef.current = abort;
      fetchIdRef.current += 1;
      const currentFetchId = fetchIdRef.current;

      const existing = cacheGet<T>(url);

      if (isManual) {
        setLoading(true);
      } else if (!existing) {
        setLoading(true);
      }

      setError(null);

      const sep = url.includes("?") ? "&" : "?";
      const finalUrl = isManual
        ? `${url}${sep}_t=${Date.now()}&bypassCache=true`
        : `${url}${sep}_t=${Date.now()}`;

      try {
        const res = await fetch(finalUrl, {
          method: "GET",
          signal: abort.signal,
          headers: isManual
            ? { "Cache-Control": "no-cache, no-store" }
            : undefined,
        });

        const json = (await res.json()) as T;

        if (!res.ok) {
          const errObj = json as unknown as { error?: string };
          throw new Error(errObj?.error || `HTTP ${res.status}`);
        }

        if (currentFetchId === fetchIdRef.current && !abort.signal.aborted) {
          cacheSet(url, json);
          setData(json);
          setLoading(false);
        }
      } catch (err: unknown) {
        if (
          err instanceof DOMException &&
          err.name === "AbortError"
        ) {
          return;
        }
        if (currentFetchId === fetchIdRef.current && !abort.signal.aborted) {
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

  useEffect(() => {
    const cached = url ? cacheGet<T>(url)?.data ?? null : null;
    setData(cached);
    setError(null);
    setLoading(!cached);

    void executeFetch(false);
    const currentAbort = abortRef.current;

    return () => {
      currentAbort?.abort();
    };
  }, [url, executeFetch]);

  useEffect(() => {
    if (!url || !autoRefresh || refreshIntervalMs <= 0) return;

    // Pause polling while the tab is hidden to avoid wasted network/CPU;
    // resume with an immediate refresh when the tab becomes visible again.
    const isHidden = () =>
      typeof document !== "undefined" && document.visibilityState === "hidden";

    const interval = setInterval(() => {
      if (isHidden()) return;
      void executeFetch(false);
    }, refreshIntervalMs);

    const onVisibility = () => {
      if (isHidden()) return;
      // Only refresh on resume if the cached entry is older than one interval,
      // so quickly toggling tabs doesn't trigger a fetch storm.
      const cached = cacheGet<T>(url);
      if (!cached || Date.now() - cached.timestamp >= refreshIntervalMs) {
        void executeFetch(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [url, autoRefresh, refreshIntervalMs, executeFetch]);

  return { data, error, loading, refetch };
}
