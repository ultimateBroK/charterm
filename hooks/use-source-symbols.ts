"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ForexDataSource } from "@/lib/forex/data-source";
import {
  buildCountsByClass,
  getStaticFallbackSymbols,
  type SourceCatalogResponse,
  type SourceSymbolItem,
} from "@/lib/forex/source-catalog-types";
import type { AssetClass } from "@/lib/forex/instruments";

const CLIENT_CACHE_TTL_MS = 5 * 60_000;

interface CachedEntry {
  data: SourceCatalogResponse;
  fetchedAt: number;
}

const clientCatalogCache = new Map<ForexDataSource, CachedEntry>();
const clientInFlight = new Map<ForexDataSource, Promise<SourceCatalogResponse>>();

async function fetchCatalogFromApi(
  source: ForexDataSource,
  forceRefresh = false,
): Promise<SourceCatalogResponse> {
  if (!forceRefresh) {
    const cached = clientCatalogCache.get(source);
    if (cached && Date.now() - cached.fetchedAt < CLIENT_CACHE_TTL_MS) {
      return cached.data;
    }
    const existing = clientInFlight.get(source);
    if (existing) return existing;
  }

  const url = `/api/desk/symbols?source=${encodeURIComponent(source)}${forceRefresh ? "&refresh=true" : ""}`;
  const promise = (async () => {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: forceRefresh ? "no-store" : "default",
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as SourceCatalogResponse;
      if (data && Array.isArray(data.symbols)) {
        clientCatalogCache.set(source, { data, fetchedAt: Date.now() });
        return data;
      }
      throw new Error("Invalid catalog response");
    } finally {
      clientInFlight.delete(source);
    }
  })();

  clientInFlight.set(source, promise);
  return promise;
}

export interface UseSourceSymbolsResult {
  symbols: SourceSymbolItem[];
  total: number;
  countsByClass: Record<AssetClass, number>;
  isLoading: boolean;
  isLiveCatalog: boolean;
  scannedAt: string | null;
  refresh: () => void;
}

/**
 * Loads the live symbol catalog for the selected data source (`gate`, `propr`, `mt5`)
 * with instant static fallback (SSR-safe, zero flicker) and 5-minute client caching.
 */
export function useSourceSymbols(
  source: ForexDataSource,
  enabled = true,
): UseSourceSymbolsResult {
  const fallback = useMemo(() => getStaticFallbackSymbols(source), [source]);

  const [catalog, setCatalog] = useState<SourceCatalogResponse | null>(() => {
    const hit = clientCatalogCache.get(source);
    return hit ? hit.data : null;
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined") return;

    const hit = clientCatalogCache.get(source);
    if (hit && Date.now() - hit.fetchedAt < CLIENT_CACHE_TTL_MS) {
      setCatalog(hit.data);
      setIsLoading(false);
      return;
    }

    // Clear stale catalog from a different source while fetching the new source
    setCatalog((prev) => (prev?.source === source ? prev : null));
    let cancelled = false;
    setIsLoading(true);

    void fetchCatalogFromApi(source, false)
      .then((data) => {
        if (cancelled) return;
        setCatalog(data);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [source, enabled]);

  const refresh = useCallback(() => {
    if (typeof window === "undefined") return;
    setIsLoading(true);
    void fetchCatalogFromApi(source, true)
      .then((data) => {
        setCatalog(data);
        setIsLoading(false);
      })
      .catch(() => {
        setIsLoading(false);
      });
  }, [source]);

  const activeCatalog = catalog?.source === source ? catalog : null;
  const symbols = activeCatalog?.symbols ?? fallback;
  const countsByClass = useMemo(
    () => activeCatalog?.countsByClass ?? buildCountsByClass(symbols),
    [activeCatalog, symbols],
  );

  return {
    symbols,
    total: activeCatalog?.total ?? symbols.length,
    countsByClass,
    isLoading,
    isLiveCatalog: Boolean(activeCatalog && !activeCatalog.fallback),
    scannedAt: activeCatalog?.scannedAt ?? null,
    refresh,
  };
}
