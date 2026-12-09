import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { PlaybookTelemetryReport } from "./types";

export interface PlaybookBacktestFetchParams {
  symbol: string;
  executionModel: ExecutionModel;
  accountBalance?: number;
  riskPercent?: number;
  bypassCache?: boolean;
}

export interface PlaybookBacktestFetcher {
  load(params: PlaybookBacktestFetchParams): Promise<PlaybookTelemetryReport | null>;
  getCached(symbol: string, executionModel: ExecutionModel): PlaybookTelemetryReport | undefined;
  abort(): void;
  clearCache(): void;
}

function cacheKeyOf(symbol: string, executionModel: ExecutionModel): string {
  return `${symbol.trim().toUpperCase()}:${executionModel}`;
}

/**
 * Returns `report` only when it contains non-empty backtest results matching
 * the active `(symbol, executionModel)` pair; otherwise returns `null` so
 * stale pair data never masks loading/error states across switches.
 */
export function selectMatchingBacktestReport(
  report: PlaybookTelemetryReport | null | undefined,
  symbol: string,
  executionModel: ExecutionModel,
): PlaybookTelemetryReport | null {
  if (!report) return null;
  if (report.stage8Audit.totalTrades <= 0) return null;
  if (report.symbol.toUpperCase() !== symbol.trim().toUpperCase()) return null;
  if (report.executionModel !== executionModel) return null;
  return report;
}

export function createPlaybookBacktestFetcher(
  fetchImpl: typeof fetch = fetch,
  maxEntries = 12,
): PlaybookBacktestFetcher {
  const cache = new Map<string, PlaybookTelemetryReport>();
  let activeController: AbortController | null = null;
  let seq = 0;

  return {
    getCached(symbol, executionModel) {
      return cache.get(cacheKeyOf(symbol, executionModel));
    },
    abort() {
      activeController?.abort();
      activeController = null;
    },
    clearCache() {
      cache.clear();
    },
    async load(params) {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      const ticket = ++seq;

      const cleanSymbol = params.symbol.trim().toUpperCase() || "XAUUSD";
      const key = cacheKeyOf(cleanSymbol, params.executionModel);

      const query = new URLSearchParams({
        symbol: cleanSymbol,
        timeframe: "m5",
        htf: "h4",
        executionModel: params.executionModel,
        accountBalance: String(params.accountBalance ?? 10_000),
        riskPercent: String(params.riskPercent ?? 0.5),
        includeBacktest: "true",
      });
      if (params.bypassCache) {
        query.set("bypassCache", "true");
      }

      try {
        const res = await fetchImpl(`/api/desk/playbook?${query.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const json = await res.json();
        if (ticket !== seq || controller.signal.aborted) {
          return null;
        }
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || "Playbook backtest request failed");
        }
        const report = json.data as PlaybookTelemetryReport;
        cache.set(key, report);
        if (cache.size > maxEntries) {
          const oldest = cache.keys().next().value;
          if (oldest) cache.delete(oldest);
        }
        return report;
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return null;
        }
        throw err;
      }
    },
  };
}
