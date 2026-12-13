import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { resolveForexSymbol } from "@/lib/forex/instruments";
import { isForexDataSource } from "@/lib/forex/data-source";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import { getDeskPrefs, setWatchlistPrefs } from "@/lib/desk/prefs";
import { parseTimeframe } from "@/lib/desk/watchlist";
import { convertToModelMessages } from "ai";
import { GET as getSessionRoute } from "@/app/api/desk/session/route";
import { GET as getMarketScheduleRoute } from "@/app/api/desk/market-schedule/route";

describe("API Integration & Desk Services", () => {
  test("resolveForexSymbol maps aliases correctly", () => {
    assert.equal(resolveForexSymbol("gold"), "XAUUSD");
    assert.equal(resolveForexSymbol("xauusd"), "XAUUSD");
    assert.equal(resolveForexSymbol("eurusd"), "EURUSD");
    assert.equal(resolveForexSymbol("invalid_pair"), null);
  });

  test("getDeskPrefs returns valid default structure", () => {
    const prefs = getDeskPrefs();
    assert.ok(Array.isArray(prefs.symbols));
    assert.ok(prefs.symbols.includes("XAUUSD"));
    assert.ok(
      isForexDataSource(prefs.dataSource),
      `Expected valid ForexDataSource (mt5|gate|propr), got ${String(prefs.dataSource)}`,
    );
  });

  test("setWatchlistPrefs updates SQLite store", () => {
    setWatchlistPrefs(["XAUUSD", "EURUSD", "GBPUSD"]);
    const updated = getDeskPrefs();
    assert.deepEqual(updated.symbols, ["XAUUSD", "EURUSD", "GBPUSD"]);
  });

  test("fetchForexSeries fetches valid Gate series or handles cached data", async () => {
    const series = await fetchForexSeries({
      symbol: "XAUUSD",
      timeframe: "h1",
      maxChartBars: 10,
    });
    if ("error" in series) {
      assert.fail(`Expected series data but got error: ${series.error}`);
    } else {
      assert.equal(series.symbol, "XAUUSD");
      assert.equal(series.timeframe, "h1");
      assert.ok(Array.isArray(series.bars));
      assert.ok(series.bars.length > 0);
    }
  });

  test("parseTimeframe correctly parses h2 timeframe", () => {
    assert.equal(parseTimeframe("h2"), "h2");
    assert.equal(parseTimeframe("2h"), "h2");
    assert.equal(parseTimeframe("2"), "h2");
  });

  test("convertToModelMessages handles normalized messages without throwing", async () => {
    const rawMessages = [
      { role: "user", content: "thời tiết Hà Nội hôm nay" },
      { role: "assistant", content: "Nhiệt độ 28°C" },
    ];
    const normalized = rawMessages.map((m, idx) => ({
      id: String(idx),
      role: m.role as "user" | "assistant",
      content: m.content,
      parts: [{ type: "text" as const, text: m.content }],
    }));
    const converted = await convertToModelMessages(
      normalized as unknown as Parameters<typeof convertToModelMessages>[0],
    );
    assert.equal(converted.length, 2);
  });

  test("app/api/desk/session returns session data with symbol parameter", async () => {
    const req = new Request("http://localhost:3000/api/desk/session?symbol=BTCUSD");
    const res = await getSessionRoute(req);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.symbol, "BTCUSD");
    assert.equal(data.isClosed, false);
  });

  test("app/api/desk/market-schedule returns schedule, status, and holidays", async () => {
    const reqXau = new Request("http://localhost:3000/api/desk/market-schedule?symbol=XAUUSD&tz=utc7&locale=vi");
    const resXau = await getMarketScheduleRoute(reqXau);
    assert.equal(resXau.status, 200);
    const dataXau = await resXau.json();
    assert.equal(dataXau.profile.symbol, "XAUUSD");
    assert.equal(dataXau.profile.assetClass, "metals");
    assert.equal(dataXau.weekly.length, 7);
    assert.ok(Array.isArray(dataXau.holidays));

    const reqBtc = new Request("http://localhost:3000/api/desk/market-schedule?symbol=BTCUSD&tz=utc");
    const resBtc = await getMarketScheduleRoute(reqBtc);
    assert.equal(resBtc.status, 200);
    const dataBtc = await resBtc.json();
    assert.equal(dataBtc.profile.assetClass, "crypto");
    assert.equal(dataBtc.status.isClosed, false);
    assert.deepEqual(dataBtc.holidays, []);
  });
});
