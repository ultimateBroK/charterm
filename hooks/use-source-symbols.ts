"use client";

import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import { baselineSymbols } from "@/lib/gate/demo";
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
const CLIENT_FALLBACK_TTL_MS = 30_000;

interface CachedEntry {
  data: SourceCatalogResponse;
  expiresAt: number;
}

type CatalogKey = ForexDataSource | "gate-tradfi";
const clientCatalogCache = new Map<CatalogKey, CachedEntry>();
const clientInFlight = new Map<CatalogKey, Promise<SourceCatalogResponse>>();

function isCatalogCacheValid(
  entry: CachedEntry | undefined,
): entry is CachedEntry {
  return Boolean(entry && entry.expiresAt > Date.now());
}

async function fetchCatalogFromApi(
  source: CatalogKey,
  forceRefresh = false,
): Promise<SourceCatalogResponse> {
  if (!forceRefresh) {
    const cached = clientCatalogCache.get(source);
    if (isCatalogCacheValid(cached)) {
      return cached.data;
    }
    const existing = clientInFlight.get(source);
    if (existing) return existing;
  }

  const url =
    source === "gate-tradfi"
      ? "/api/gate/market?catalog=true"
      : `/api/desk/symbols?source=${encodeURIComponent(source)}${forceRefresh ? "&refresh=true" : ""}`;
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
        if (source === "gate-tradfi") {
          if (!data.symbols.length) throw Error("Empty CFD catalog");
          data.source = "gate";
          data.total = data.symbols.length;
          data.countsByClass = buildCountsByClass(data.symbols);
          data.scannedAt = new Date().toISOString();
        }
        const gateMissingSpot =
          source === "gate" &&
          !data.symbols.some((s) => s.marketType === "spot");
        const ttl =
          data.fallback || gateMissingSpot
            ? CLIENT_FALLBACK_TTL_MS
            : CLIENT_CACHE_TTL_MS;
        clientCatalogCache.set(source, { data, expiresAt: Date.now() + ttl });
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
  requestedSource: ForexDataSource,
  enabled = true,
): UseSourceSymbolsResult {
  const demo = Boolean(useDemo());
  const exness = Boolean(useExness());
  const source: ForexDataSource = exness ? "exness" : demo ? "gate" : requestedSource;
  const key = exness ? "exness" : demo ? "gate-tradfi" : source;
  const fallback = useMemo(() => {
    const items = getStaticFallbackSymbols(source);
    return demo
      ? items.filter((row) => baselineSymbols.includes(row.symbol))
      : items;
  }, [demo, source]);

  const [catalog, setCatalog] = useState<SourceCatalogResponse | null>(() => {
    const hit = clientCatalogCache.get(key);
    return isCatalogCacheValid(hit) ? hit.data : null;
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined") return;

    const hit = clientCatalogCache.get(key);
    if (isCatalogCacheValid(hit)) {
      setCatalog(hit.data);
      setIsLoading(false);
      return;
    }

    // Clear stale catalog from a different source while fetching the new source
    setCatalog((prev) => (prev?.source === source ? prev : null));
    let cancelled = false;
    setIsLoading(true);

    void fetchCatalogFromApi(key, false)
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
  }, [source, enabled, key]);

  const refresh = useCallback(() => {
    if (typeof window === "undefined") return;
    setIsLoading(true);
    void fetchCatalogFromApi(key, true)
      .then((data) => {
        setCatalog(data);
        setIsLoading(false);
      })
      .catch(() => {
        setIsLoading(false);
      });
  }, [key]);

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
