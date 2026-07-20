import { kvGet, kvRemove, kvSet } from "@/lib/db/sqlite";
import {
  DEFAULT_FOREX_DATA_SOURCE,
  isForexDataSource,
  type ForexDataSource,
} from "@/lib/forex/data-source";

import { DEFAULT_WATCHLIST, MAX_WATCHLIST } from "./defaults";
import { parseWatchlistSymbols } from "./watchlist";

export const WATCHLIST_PREF_KEY = "desk:watchlist:symbols";
export const DATA_SOURCE_PREF_KEY = "desk:dataSource";

export type DeskWatchlistPrefs = {
  symbols: string[];
  updatedAt: string;
};

export type DeskDataSourcePrefs = {
  dataSource: ForexDataSource;
  updatedAt: string;
};

export type DeskPrefs = DeskWatchlistPrefs & {
  dataSource: ForexDataSource;
};

function normalizeSymbols(input: string[]): string[] {
  // Preserve user order; resolve aliases; cap max
  return parseWatchlistSymbols(input.join(",")).slice(0, MAX_WATCHLIST);
}

export function getWatchlistPrefs(): DeskWatchlistPrefs {
  const raw = kvGet(WATCHLIST_PREF_KEY);
  if (!raw) {
    return {
      symbols: [...DEFAULT_WATCHLIST],
      updatedAt: new Date(0).toISOString(),
    };
  }
  try {
    const parsed = JSON.parse(raw) as {
      symbols?: string[];
      updatedAt?: string;
    };
    const symbols = Array.isArray(parsed.symbols)
      ? normalizeSymbols(parsed.symbols.map(String))
      : [];
    return {
      symbols: symbols.length ? symbols : [...DEFAULT_WATCHLIST],
      updatedAt: parsed.updatedAt ?? new Date(0).toISOString(),
    };
  } catch {
    return {
      symbols: [...DEFAULT_WATCHLIST],
      updatedAt: new Date(0).toISOString(),
    };
  }
}

export function setWatchlistPrefs(symbols: string[]): DeskWatchlistPrefs {
  if (!Array.isArray(symbols)) {
    throw new Error("symbols must be an array");
  }
  const normalized = normalizeSymbols(symbols.map(String));
  if (normalized.length < 1) {
    throw new Error("At least one valid symbol required");
  }
  const payload: DeskWatchlistPrefs = {
    symbols: normalized,
    updatedAt: new Date().toISOString(),
  };
  kvSet(WATCHLIST_PREF_KEY, JSON.stringify(payload));

  // Read-back verify (catches silent write failures)
  const verify = getWatchlistPrefs();
  if (
    verify.symbols.length !== payload.symbols.length ||
    verify.symbols.some((s, i) => s !== payload.symbols[i])
  ) {
    throw new Error("Watchlist write verification failed");
  }
  return verify;
}

export function clearWatchlistPrefs() {
  kvRemove(WATCHLIST_PREF_KEY);
}

export function getDataSourcePrefs(): DeskDataSourcePrefs {
  const raw = kvGet(DATA_SOURCE_PREF_KEY);
  if (!raw) {
    return {
      dataSource: DEFAULT_FOREX_DATA_SOURCE,
      updatedAt: new Date(0).toISOString(),
    };
  }
  try {
    const parsed = JSON.parse(raw) as {
      dataSource?: string;
      updatedAt?: string;
    };
    const dataSource = isForexDataSource(parsed.dataSource)
      ? parsed.dataSource
      : DEFAULT_FOREX_DATA_SOURCE;
    return {
      dataSource,
      updatedAt: parsed.updatedAt ?? new Date(0).toISOString(),
    };
  } catch {
    return {
      dataSource: DEFAULT_FOREX_DATA_SOURCE,
      updatedAt: new Date(0).toISOString(),
    };
  }
}

export function setDataSourcePrefs(
  dataSource: ForexDataSource,
): DeskDataSourcePrefs {
  if (!isForexDataSource(dataSource)) {
    throw new Error(`Invalid dataSource: ${String(dataSource)}`);
  }
  const payload: DeskDataSourcePrefs = {
    dataSource,
    updatedAt: new Date().toISOString(),
  };
  kvSet(DATA_SOURCE_PREF_KEY, JSON.stringify(payload));
  const verify = getDataSourcePrefs();
  if (verify.dataSource !== payload.dataSource) {
    throw new Error("Data source write verification failed");
  }
  return verify;
}

/** Combined desk prefs for GET /api/desk/prefs */
export function getDeskPrefs(): DeskPrefs {
  const watch = getWatchlistPrefs();
  const ds = getDataSourcePrefs();
  return {
    symbols: watch.symbols,
    updatedAt:
      watch.updatedAt > ds.updatedAt ? watch.updatedAt : ds.updatedAt,
    dataSource: ds.dataSource,
  };
}
