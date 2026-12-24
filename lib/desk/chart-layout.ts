import { normalizeTimeframe } from "@/lib/forex/candle-aggregator";

export type ChartLayoutMode = "single" | "split-vertical" | "split-horizontal";
export type ChartPaneId = "pane-0" | "pane-1";

export type ChartLayoutSync = {
  symbol: boolean;
  interval: boolean;
  crosshair: boolean;
  time: boolean;
  dateRange: boolean;
  drawings: boolean;
};

export type ChartLayoutPrefs = {
  mode: ChartLayoutMode;
  sync: ChartLayoutSync;
  splitRatio: number;
};

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export const CHART_LAYOUT_STORAGE_KEY = "charterm:terminal-chart-layout:v2";

export const DEFAULT_CHART_LAYOUT_PREFS: ChartLayoutPrefs = {
  mode: "single",
  sync: {
    symbol: false,
    interval: false,
    crosshair: true,
    time: false,
    dateRange: false,
    drawings: true,
  },
  splitRatio: 50,
};

function isValidMode(value: unknown): value is ChartLayoutMode {
  return value === "single" || value === "split-vertical" || value === "split-horizontal";
}

export function clampSplitRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return 50;
  return Math.min(75, Math.max(25, Math.round(ratio * 10) / 10));
}

function getBrowserStorage(override?: StorageLike): StorageLike | null {
  if (override) return override;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadChartLayoutPrefs(storage?: StorageLike): ChartLayoutPrefs {
  const store = getBrowserStorage(storage);
  if (!store) return DEFAULT_CHART_LAYOUT_PREFS;
  try {
    const raw = store.getItem(CHART_LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_CHART_LAYOUT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ChartLayoutPrefs> & {
      sync?: Partial<ChartLayoutSync>;
    };
    const syncRaw = parsed?.sync;
    return {
      mode: isValidMode(parsed?.mode) ? parsed.mode : DEFAULT_CHART_LAYOUT_PREFS.mode,
      sync: {
        symbol: typeof syncRaw?.symbol === "boolean" ? syncRaw.symbol : DEFAULT_CHART_LAYOUT_PREFS.sync.symbol,
        interval: typeof syncRaw?.interval === "boolean" ? syncRaw.interval : DEFAULT_CHART_LAYOUT_PREFS.sync.interval,
        crosshair: typeof syncRaw?.crosshair === "boolean" ? syncRaw.crosshair : DEFAULT_CHART_LAYOUT_PREFS.sync.crosshair,
        time: typeof syncRaw?.time === "boolean" ? syncRaw.time : DEFAULT_CHART_LAYOUT_PREFS.sync.time,
        dateRange: typeof syncRaw?.dateRange === "boolean" ? syncRaw.dateRange : DEFAULT_CHART_LAYOUT_PREFS.sync.dateRange,
        drawings: typeof syncRaw?.drawings === "boolean" ? syncRaw.drawings : DEFAULT_CHART_LAYOUT_PREFS.sync.drawings,
      },
      splitRatio:
        typeof parsed?.splitRatio === "number"
          ? clampSplitRatio(parsed.splitRatio)
          : DEFAULT_CHART_LAYOUT_PREFS.splitRatio,
    };
  } catch {
    return DEFAULT_CHART_LAYOUT_PREFS;
  }
}

export function saveChartLayoutPrefs(prefs: ChartLayoutPrefs, storage?: StorageLike): void {
  const store = getBrowserStorage(storage);
  if (!store) return;
  try {
    const safe: ChartLayoutPrefs = {
      mode: isValidMode(prefs.mode) ? prefs.mode : "single",
      sync: {
        symbol: Boolean(prefs.sync.symbol),
        interval: Boolean(prefs.sync.interval),
        crosshair: Boolean(prefs.sync.crosshair),
        time: Boolean(prefs.sync.time),
        dateRange: Boolean(prefs.sync.dateRange),
        drawings: Boolean(prefs.sync.drawings),
      },
      splitRatio: clampSplitRatio(prefs.splitRatio),
    };
    store.setItem(CHART_LAYOUT_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    /* ignore storage quota/security errors */
  }
}

/**
 * On compact mobile viewports (< 640px), side-by-side panes crush chart width,
 * so `split-vertical` gracefully stacks as `split-horizontal`.
 */
export function resolveEffectiveLayoutMode(
  mode: ChartLayoutMode,
  isCompactMobile: boolean,
): ChartLayoutMode {
  if (isCompactMobile && mode === "split-vertical") {
    return "split-horizontal";
  }
  return mode;
}

/**
 * Picks a practical complementary timeframe for the second chart on first split
 * so traders get HTF + LTF context on the same symbol with 0 extra upstream workers.
 */
export function getDefaultSecondaryTimeframe(primaryTimeframe: string): string {
  const tf = normalizeTimeframe(primaryTimeframe);
  switch (tf) {
    case "m1":
    case "m5":
      return "h1";
    case "m15":
    case "m30":
      return "h1";
    case "h1":
      return "m15";
    case "h4":
      return "m15";
    case "d1":
      return "h4";
    case "w1":
      return "d1";
    default:
      return "m15";
  }
}
