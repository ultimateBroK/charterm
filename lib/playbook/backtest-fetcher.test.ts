import { describe, expect, it } from "bun:test";
import { DatabaseSync } from "node:sqlite";
import { runMigrations } from "@/lib/db/migrate";
import {
  createPlaybookBacktestFetcher,
  selectMatchingBacktestReport,
} from "./backtest-fetcher";

describe("createPlaybookBacktestFetcher", () => {
  it("aborts stale in-flight backtest requests on rapid symbol switch (Review Focus #1)", async () => {
    const signals: AbortSignal[] = [];
    const applied: string[] = [];

    const mockFetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.signal) signals.push(init.signal);
      return new Promise<Response>((resolve, reject) => {
        const parsed = new URL(url, "http://localhost");
        expect(parsed.searchParams.get("includeBacktest")).toBe("true");
        const sym = parsed.searchParams.get("symbol") ?? "XAUUSD";
        const delay = sym === "XAUUSD" ? 45 : 5;
        const timer = setTimeout(() => {
          resolve(
            new Response(
              JSON.stringify({ success: true, data: { symbol: sym, executionModel: "limit_ce" } }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }, delay);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    };

    const fetcher = createPlaybookBacktestFetcher(mockFetch as typeof fetch);
    const p1 = fetcher.load({ symbol: "XAUUSD", executionModel: "limit_ce" }).then((r) => {
      if (r) applied.push(r.symbol);
    });
    const p2 = fetcher.load({ symbol: "EURUSD", executionModel: "limit_ce" }).then((r) => {
      if (r) applied.push(r.symbol);
    });

    await Promise.all([p1, p2]);
    expect(signals[0]?.aborted).toBe(true);
    expect(applied).toEqual(["EURUSD"]);
    expect(fetcher.getCached("EURUSD", "limit_ce")?.symbol).toBe("EURUSD");
    expect(fetcher.getCached("XAUUSD", "limit_ce")).toBeUndefined();
  });

  it("caches per symbol:model and passes bypassCache=true when forced", async () => {
    let calls = 0;
    let sawBypass = false;
    const mockFetch = async (input: RequestInfo | URL) => {
      calls++;
      const parsed = new URL(String(input), "http://localhost");
      sawBypass = parsed.searchParams.get("bypassCache") === "true";
      return new Response(
        JSON.stringify({ success: true, data: { symbol: "XAUUSD", executionModel: "retest" } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const fetcher = createPlaybookBacktestFetcher(mockFetch as typeof fetch);
    await fetcher.load({ symbol: "xauusd", executionModel: "retest" });
    expect(calls).toBe(1);
    expect(sawBypass).toBe(false);
    expect(fetcher.getCached("XAUUSD", "retest")?.symbol).toBe("XAUUSD");

    await fetcher.load({ symbol: "XAUUSD", executionModel: "retest", bypassCache: true });
    expect(calls).toBe(2);
    expect(sawBypass).toBe(true);
  });

  it("throws descriptive error when API responds with failure status", async () => {
    const mockFetch = async () =>
      new Response(JSON.stringify({ success: false, error: "SQLite busy" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });

    const fetcher = createPlaybookBacktestFetcher(mockFetch as typeof fetch);
    await expect(
      fetcher.load({ symbol: "XAUUSD", executionModel: "limit_ce" }),
    ).rejects.toThrow("SQLite busy");
  });

  it("rejects stale backtestReport when symbol or executionModel no longer matches (Critical #1)", () => {
    const xauLimit = {
      symbol: "XAUUSD",
      executionModel: "limit_ce",
      stage8Audit: { totalTrades: 12 },
    } as any;
    const xauEmpty = {
      symbol: "XAUUSD",
      executionModel: "limit_ce",
      stage8Audit: { totalTrades: 0 },
    } as any;

    expect(selectMatchingBacktestReport(xauLimit, "XAUUSD", "limit_ce")).toBe(xauLimit);
    expect(selectMatchingBacktestReport(xauLimit, "EURUSD", "limit_ce")).toBeNull();
    expect(selectMatchingBacktestReport(xauLimit, "XAUUSD", "confirmation")).toBeNull();
    expect(selectMatchingBacktestReport(xauEmpty, "XAUUSD", "limit_ce")).toBeNull();
    expect(selectMatchingBacktestReport(null, "XAUUSD", "limit_ce")).toBeNull();
  });

  it("drops algo_strategies cleanly via drizzle/0008_drop_algo_strategies.sql on real SQLite", () => {
    const db = new DatabaseSync(":memory:");
    runMigrations(db);
    const algoTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'algo_strategies'")
      .get();
    const signalsTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'trading_signals'")
      .get();
    expect(algoTable).toBeUndefined();
    expect(signalsTable).toBeDefined();
  });
});
