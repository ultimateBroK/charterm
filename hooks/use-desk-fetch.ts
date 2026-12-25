"use client";

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import type { DeskSessionResponse } from "@/lib/desk/types";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { isMt5Enabled, useMt5Enabled } from "@/lib/mt5/enabled";
import { publishMt5ConnectionSnapshot } from "@/lib/mt5/use-mt5-connection";
import {
  DEFAULT_TRACKING_ACCOUNT,
  loadLabSettings,
  sanitizeTrackingAccountPreference,
} from "@/lib/lab-settings";

function getTrackingAccountMode() {
  if (typeof window === "undefined") return DEFAULT_TRACKING_ACCOUNT.mode;
  return sanitizeTrackingAccountPreference(loadLabSettings().trackingAccount).mode;
}

export type State<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
  fetching?: boolean;
  refetch: () => void;
};

export type UseDeskFetchOptions = {
  refreshIntervalMs?: number;
  autoRefresh?: boolean;
  enabled?: boolean;
  staleTime?: number;
};

export function useDeskFetch<T>(
  url: string | null,
  options?: UseDeskFetchOptions,
): State<T> {
  const refreshIntervalMs = options?.refreshIntervalMs;
  const autoRefresh = options?.autoRefresh ?? true;
  const isEnabled = options?.enabled ?? true;
  const isMt5AccountUrl = Boolean(
    url && (url === "/api/mt5/account" || url.startsWith("/api/mt5/account?")),
  );

  const query = useQuery<T, Error>({
    queryKey: [url],
    queryFn: async ({ signal }) => {
      if (!url) throw new Error("No URL provided");
      const start = typeof performance !== "undefined" ? performance.now() : 0;
      try {
        const res = await fetch(url, { signal });
        if (!res.ok) {
          let msg = `HTTP ${res.status}`;
          try {
            const json = await res.json();
            if (json?.error) msg = json.error;
          } catch {}
          if (isMt5AccountUrl && getTrackingAccountMode() === "mt5") {
            publishMt5ConnectionSnapshot({
              isConnected: false,
              pingMs: undefined,
              account: null,
              provider: "mt5",
            });
          }
          throw new Error(msg);
        }
        const json = (await res.json()) as T & {
          connected?: boolean;
          source?: string;
          account?: Mt5AccountSummary | null;
        };
        if (isMt5AccountUrl && isMt5Enabled()) {
          const trackingMode = getTrackingAccountMode();
          const isMt5Live =
            json?.connected !== false &&
            Boolean(json?.account) &&
            (json?.source === "mt5-mcp" || json?.source === "live" || trackingMode === "mt5");
          if (trackingMode === "mt5" || (trackingMode === "auto" && isMt5Live)) {
            const elapsed =
              typeof performance !== "undefined"
                ? Math.max(0, Math.round(performance.now() - start))
                : undefined;
            publishMt5ConnectionSnapshot({
              isConnected: json?.connected !== false,
              pingMs: elapsed,
              account: json?.account ?? null,
              provider: "mt5",
            });
          }
        }
        return json as T;
      } catch (err) {
        if (
          isMt5AccountUrl &&
          getTrackingAccountMode() === "mt5" &&
          !(err instanceof Error && err.name === "AbortError")
        ) {
          publishMt5ConnectionSnapshot({
            isConnected: false,
            pingMs: undefined,
            account: null,
            provider: "mt5",
          });
        }
        throw err;
      }
    },
    enabled: Boolean(url) && isEnabled,
    ...(typeof options?.staleTime === "number" ? { staleTime: options.staleTime } : {}),
    refetchInterval:
      autoRefresh && isEnabled && typeof refreshIntervalMs === "number" && refreshIntervalMs > 0
        ? refreshIntervalMs
        : false,
    refetchIntervalInBackground: false,
  });

  // Stream subscriptions depend on this callback. Keep them alive across price ticks.
  const refetch = query.refetch;
  const refresh = useCallback(() => { void refetch(); }, [refetch]);
  return {
    data: query.data ?? null,
    error: query.error ? query.error.message : null,
    loading: query.isLoading,
    fetching: query.isFetching,
    refetch: refresh,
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

export type Mt5AccountResponse = {
  success: boolean;
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
  source?: string;
  error?: string;
};

export function useDeskSessionQuery(
  options?: UseDeskFetchOptions & { symbol?: string; source?: string },
) {
  const { symbol, source, ...fetchOptions } = options ?? {};
  const params = new URLSearchParams();
  if (symbol) params.set("symbol", symbol);
  if (source) params.set("source", source);
  const qs = params.toString();
  return useDeskFetch<DeskSessionResponse>(
    qs ? `/api/desk/session?${qs}` : "/api/desk/session",
    {
      refreshIntervalMs: 30_000,
      ...fetchOptions,
    },
  );
}

export function useMt5AccountQuery(options?: UseDeskFetchOptions) {
  const enabled = useMt5Enabled();
  return useDeskFetch<Mt5AccountResponse>(enabled ? "/api/mt5/account" : null, {
    refreshIntervalMs: 5_000,
    staleTime: 0,
    ...options,
  });
}
