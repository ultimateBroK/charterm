import { kvGet } from "@/lib/db/sqlite";

import {
  DEFAULT_FOREX_DATA_SOURCE,
  isForexDataSource,
  type ForexDataSource,
} from "./data-source";

/** Same key as desk prefs — read-only resolve for series fetch. */
const DATA_SOURCE_PREF_KEY = "desk:dataSource";

/**
 * Resolve active market-data provider from server prefs (SQLite).
 * Falls back to Dukascopy when unset or unreadable.
 */
export function resolveServerDataSource(): ForexDataSource {
  try {
    const raw = kvGet(DATA_SOURCE_PREF_KEY);
    if (!raw) return DEFAULT_FOREX_DATA_SOURCE;
    const parsed = JSON.parse(raw) as { dataSource?: string };
    if (isForexDataSource(parsed.dataSource)) return parsed.dataSource;
  } catch {
    /* ignore */
  }
  return DEFAULT_FOREX_DATA_SOURCE;
}
