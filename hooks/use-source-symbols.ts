"use client";

import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import { baselineFuturesSymbols, baselineSymbols } from "@/lib/gate/demo";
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

export type CatalogKey = ForexDataSource | "gate-tradfi" | "gate-futures";
const clientCatalogCache = new Map<CatalogKey, CachedEntry>();
const clientInFlight = new Map<CatalogKey, Promise<SourceCatalogResponse>>();

function isCatalogCacheValid(
  entry: CachedEntry | undefined,
): entry is CachedEntry {
  return Boolean(entry && entry.expiresAt > Date.now());
}

export function normalizeGateDemoCatalogResponse(
  source: "gate-tradfi" | "gate-futures",
  raw: SourceCatalogResponse & { market?: string },
): SourceCatalogResponse {
  if (!raw || !Array.isArray(raw.symbols)) {
    throw new Error("Invalid catalog response");
  }
  const expectedMarket = source === "gate-futures" ? "futures" : "cfd";
  const expectedMarketType = source === "gate-futures" ? "perp" : "tradfi";

  if (raw.market && raw.market !== expectedMarket) {
    throw new Error(
      `Expected Gate ${expectedMarket} catalog, got ${raw.market}`,
    );
  }

  const filtered = raw.symbols.filter(
    (item) => item.marketType === expectedMarketType,
  );
  if (!filtered.length) {
    throw new Error(
      source === "gate-futures"
        ? "Gate Futures catalog unavailable (restart backend)"
        : "Empty CFD catalog",
    );
  }

  return {
    ...raw,
    source: "gate",
    symbols: filtered,
    total: filtered.length,
    countsByClass: buildCountsByClass(filtered),
    scannedAt: raw.scannedAt || new Date().toISOString(),
  };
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
      ? "/api/gate/market?catalog=true&market=cfd"
      : source === "gate-futures"
        ? "/api/gate/market?catalog=true&market=futures"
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
      const raw = (await res.json()) as SourceCatalogResponse & { market?: string };
      let data: SourceCatalogResponse;
      if (source === "gate-tradfi" || source === "gate-futures") {
        data = normalizeGateDemoCatalogResponse(source, raw);
      } else if (raw && Array.isArray(raw.symbols)) {
        data = raw;
      } else {
        throw new Error("Invalid catalog response");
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
  error: string | null;
  refresh: () => void;
}

/**
 * Loads the live symbol catalog for the selected data source (`gate`, `propr`, `mt5`)
 * or Demo market (`gate-tradfi`, `gate-futures`) with strict cache-key isolation.
 */
export function useSourceSymbols(
  requestedSource: ForexDataSource,
  enabled = true,
): UseSourceSymbolsResult {
  const demoSession = useDemo();
  const demo = Boolean(demoSession);
  const demoMarket = demoSession?.market ?? "cfd";
  const exness = Boolean(useExness());
  const source: ForexDataSource = exness ? "exness" : demo ? "gate" : requestedSource;
  const key: CatalogKey = exness
    ? "exness"
    : demo
      ? demoMarket === "futures"
        ? "gate-futures"
        : "gate-tradfi"
      : source;
  const fallback = useMemo(() => {
    if (demo && demoMarket === "futures") {
      return baselineFuturesSymbols.map((sym) => ({
        symbol: sym,
        providerSymbol: sym,
        label: `${sym.replace("_USDT", "")} Perp`,
        assetClass: sym.startsWith("XAU")
          ? "metal"
          : sym.startsWith("EUR")
            ? "forex"
            : sym.startsWith("NAS")
              ? "index"
              : "crypto",
        decimals: sym.startsWith("EUR") ? 4 : sym.startsWith("BTC") ? 1 : 2,
        source: "gate" as const,
        marketType: "perp" as const,
        hasLiveWs: true,
      })) satisfies SourceSymbolItem[];
    }
    const items = getStaticFallbackSymbols(source);
    return demo
      ? items.filter((row) => baselineSymbols.includes(row.symbol))
      : items;
  }, [demo, demoMarket, source]);

  const [catalogState, setCatalogState] = useState<{
    key: CatalogKey;
    data: SourceCatalogResponse;
  } | null>(() => {
    const hit = clientCatalogCache.get(key);
    return isCatalogCacheValid(hit) ? { key, data: hit.data } : null;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined") return;

    setError(null);
    const hit = clientCatalogCache.get(key);
    if (isCatalogCacheValid(hit)) {
      setCatalogState({ key, data: hit.data });
      setIsLoading(false);
      return;
    }

    setCatalogState((prev) => (prev?.key === key ? prev : null));
    let cancelled = false;
    setIsLoading(true);

    void fetchCatalogFromApi(key, false)
      .then((data) => {
        if (cancelled) return;
        setCatalogState({ key, data });
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setCatalogState((prev) => (prev?.key === key ? prev : null));
        setError(err instanceof Error ? err.message : "Catalog unavailable");
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [key, enabled]);

  const refresh = useCallback(() => {
    if (typeof window === "undefined") return;
    setIsLoading(true);
    setError(null);
    void fetchCatalogFromApi(key, true)
      .then((data) => {
        setCatalogState({ key, data });
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Catalog unavailable");
        setIsLoading(false);
      });
  }, [key]);

  const activeCatalog = catalogState?.key === key ? catalogState.data : null;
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
    error,
    refresh,
  };
}
