"use client";

import { useQuery } from "@tanstack/react-query";

export type State<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
  refetch: () => void;
};

export type UseDeskFetchOptions = {
  refreshIntervalMs?: number;
  autoRefresh?: boolean;
};

export function useDeskFetch<T>(
  url: string | null,
  options?: UseDeskFetchOptions,
): State<T> {
  const refreshIntervalMs = options?.refreshIntervalMs;
  const autoRefresh = options?.autoRefresh ?? true;

  const query = useQuery<T, Error>({
    queryKey: [url],
    queryFn: async ({ signal }) => {
      if (!url) throw new Error("No URL provided");
      const res = await fetch(url, { signal });
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const json = await res.json();
          if (json?.error) msg = json.error;
        } catch {}
        throw new Error(msg);
      }
      return (await res.json()) as T;
    },
    enabled: Boolean(url),
    refetchInterval:
      autoRefresh && typeof refreshIntervalMs === "number" && refreshIntervalMs > 0
        ? refreshIntervalMs
        : false,
  });

  return {
    data: query.data ?? null,
    error: query.error ? query.error.message : null,
    loading: query.isLoading,
    refetch: () => {
      void query.refetch();
    },
  };
}

export function useDeskSeriesQuery<T = unknown>(
  symbol: string,
  timeframe: string,
  options?: UseDeskFetchOptions,
) {
  return useDeskFetch<T>(
    `/api/desk/series?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`,
    options,
  );
}

export function useDeskSmcQuery<T = unknown>(
  symbol: string,
  timeframe: string,
  options?: UseDeskFetchOptions,
) {
  return useDeskFetch<T>(
    `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`,
    options,
  );
}

export function useMt5AccountQuery<T = unknown>(options?: UseDeskFetchOptions) {
  return useDeskFetch<T>("/api/mt5/account", options);
}
