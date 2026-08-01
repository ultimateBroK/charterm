/**
 * Import-all smoke test.
 *
 * Dynamically imports every non-test module under lib/ so they all count
 * toward the coverage report and so accidental import-time crashes are caught.
 *
 * Excluded (see report): lib/desk/auto-sync-service.ts — a React "use client"
 * hook module that belongs to the client bundle, not a Node import target.
 *
 * The specifier list is static (no fs globbing) so tsx can resolve each one.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

// Some modules may probe localStorage; provide a Map-backed stub up front.
(() => {
  const map = new Map<string, string>();
  const storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });
})();

// Every non-test .ts module under lib/, relative to this file.
const MODULES: string[] = [
  "./ai/model",
  "./ai/prompts/constants",
  "./ai/prompts/index",
  "./ai/prompts/system-core",
  "./ai/prompts/system-formatting",
  "./ai/prompts/system-structure",
  "./ai/prompts/system-trading",
  "./ai/prompts/system-philosophy",
  "./ai/providers",
  "./brand/index",
  "./brand/presets",
  "./chat/client-id",
  "./chat/sqlite-storage",
  "./db/migrate",
  "./db/schema",
  "./db/sqlite",
  "./db/suppress-sqlite-warning",
  "./desk/auto-tracker",
  "./desk/backtest",
  "./desk/calendar",
  "./desk/correlation",
  "./desk/defaults",
  "./desk/index",
  "./desk/indicator-profiles",
  "./desk/interpret",
  "./desk/prefs",
  "./desk/series",
  "./desk/session-now",
  "./desk/smc",
  "./desk/types",
  "./desk/watchlist",
  "./desk/weekly-recap",
  "./forex/analyze",
  "./forex/build-series-result",
  "./forex/cache",
  "./forex/calendar/ff-client",
  "./forex/calendar/ff-scrapling",
  "./forex/calendar/fxempire-client",
  "./forex/calendar/index",
  "./forex/calendar/map-currency",
  "./forex/calendar/schema",
  "./forex/candle",
  "./forex/correlation",
  "./forex/data-source",
  "./forex/gate",
  "./forex/holiday-utils",
  "./forex/indicators/classic",
  "./forex/indicators/ema",
  "./forex/indicators/index",
  "./forex/indicators/pivot-fib",
  "./forex/indicators/pivot-points",
  "./forex/indicators/support-resistance",
  "./forex/instruments",
  "./forex/news-analysis-fetcher",
  "./forex/position-evaluator",
  "./forex/price-action",
  "./forex/resolve-source",
  "./forex/series-bars",
  "./forex/series-fetcher",
  "./forex/series-types",
  "./forex/sessions/definitions",
  "./forex/sessions/index",
  "./forex/sessions/session-stats",
  "./forex/sessions/silver-bullet",
  "./forex/sessions/window-math",
  "./forex/smc/bos-choch",
  "./forex/smc/fvg",
  "./forex/smc/index",
  "./forex/smc/liquidity",
  "./forex/smc/mtf",
  "./forex/smc/order-block",
  "./forex/smc/premium-discount",
  "./forex/smc/run",
  "./forex/smc/swing",
  "./forex/smc/types",
  "./forex/to-chart",
  "./gym/store",
  "./gym/types",
  "./i18n/index",
  "./i18n/locale",
  "./i18n/messages",
  "./lab-settings",
  "./mermaid-to-flow",
  "./ocr/mineru",
  "./philosophy/index",
  "./time/display",
  "./tools/analyze-forex",
  "./tools/compare-forex",
  "./tools/economic-calendar",
  "./tools/forex-correlation",
  "./tools/forex-full",
  "./tools/forex-news-analysis",
  "./tools/forex-session",
  "./tools/forex-smc",
  "./tools/get-weather",
  "./tools/show-plan",
  "./tools/types",
  "./tools/weekly-recap",
  "./utils",
  "./weather/map-condition",
  "./weather/open-meteo",
  "./weather/schema",
  "./weather/to-widget-payload",
  "./wellness/store",
  "./wellness/types",
];

for (const specifier of MODULES) {
  test(`imports ${specifier}`, async () => {
    const mod = await import(specifier);
    assert.ok(mod, `module ${specifier} should export a namespace object`);
  });
}
