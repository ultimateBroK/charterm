import { describe, expect, it } from "bun:test";
import {
  CHART_LAYOUT_STORAGE_KEY,
  DEFAULT_CHART_LAYOUT_PREFS,
  DEFAULT_SPLIT_PRIMARY_TIMEFRAME,
  DEFAULT_SPLIT_SECONDARY_TIMEFRAME,
  clampSplitRatio,
  getDefaultSecondaryTimeframe,
  loadChartLayoutPrefs,
  resolveEffectiveLayoutMode,
  saveChartLayoutPrefs,
  type ChartLayoutPrefs,
} from "./chart-layout";

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

describe("chart-layout prefs", () => {
  it("returns defaults when storage is empty or malformed", () => {
    const empty = createMemoryStorage();
    expect(loadChartLayoutPrefs(empty)).toEqual(DEFAULT_CHART_LAYOUT_PREFS);

    const broken = createMemoryStorage();
    broken.setItem(CHART_LAYOUT_STORAGE_KEY, "{not-json");
    expect(loadChartLayoutPrefs(broken)).toEqual(DEFAULT_CHART_LAYOUT_PREFS);
  });

  it("persists valid prefs and clamps splitRatio within [25, 75]", () => {
    const store = createMemoryStorage();
    const custom: ChartLayoutPrefs = {
      mode: "split-vertical",
      sync: {
        symbol: true,
        interval: false,
        crosshair: true,
        time: true,
        dateRange: false,
        drawings: false,
      },
      splitRatio: 92,
    };
    saveChartLayoutPrefs(custom, store);
    const loaded = loadChartLayoutPrefs(store);
    expect(loaded.mode).toBe("split-vertical");
    expect(loaded.sync.symbol).toBe(true);
    expect(loaded.sync.time).toBe(true);
    expect(loaded.splitRatio).toBe(75);
    expect(clampSplitRatio(10)).toBe(25);
    expect(clampSplitRatio(Number.NaN)).toBe(50);
  });

  it("rejects unknown layout modes safely", () => {
    const store = createMemoryStorage();
    store.setItem(
      CHART_LAYOUT_STORAGE_KEY,
      JSON.stringify({ mode: "grid-4", splitRatio: 40 }),
    );
    expect(loadChartLayoutPrefs(store).mode).toBe("single");
    expect(loadChartLayoutPrefs(store).splitRatio).toBe(40);
  });

  it("auto-stacks split-vertical on compact mobile viewports", () => {
    expect(resolveEffectiveLayoutMode("single", true)).toBe("single");
    expect(resolveEffectiveLayoutMode("split-vertical", false)).toBe("split-vertical");
    expect(resolveEffectiveLayoutMode("split-vertical", true)).toBe("split-horizontal");
    expect(resolveEffectiveLayoutMode("split-horizontal", true)).toBe("split-horizontal");
  });

  it("defaults dual chart to M5 on chart 1 and H1 on chart 2", () => {
    expect(DEFAULT_SPLIT_PRIMARY_TIMEFRAME).toBe("m5");
    expect(DEFAULT_SPLIT_SECONDARY_TIMEFRAME).toBe("h1");
    expect(getDefaultSecondaryTimeframe("h1")).toBe("h1");
    expect(getDefaultSecondaryTimeframe("h4")).toBe("h1");
    expect(getDefaultSecondaryTimeframe("d1")).toBe("h1");
    expect(getDefaultSecondaryTimeframe("m15")).toBe("h1");
    expect(getDefaultSecondaryTimeframe("m5")).toBe("h1");
  });
});
