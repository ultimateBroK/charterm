import { kvGet, kvRemove, kvSet } from "@/lib/db/sqlite";

import { DEFAULT_WATCHLIST, MAX_WATCHLIST } from "./defaults";
import { parseWatchlistSymbols } from "./watchlist";

export const WATCHLIST_PREF_KEY = "desk:watchlist:symbols";

export type DeskWatchlistPrefs = {
  symbols: string[];
  updatedAt: string;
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
