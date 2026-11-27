import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  clearLastGateSnapshot,
  fetchGateAccountSnapshot,
} from "./account-service";
import { clearGateFxCache, convertFromUsdt, getGateFxRates } from "./fx";
import type { GateCredentials } from "./types";

const TEST_CREDS: GateCredentials = {
  apiKey: "test-key-12345678",
  apiSecret: "test-secret-12345678",
};

function makeFixtureRoutes() {
  return {
    "/api/v4/wallet/total_balance?currency=USDT": {
      status: 200,
      body: {
        details: {
          tradfi_spot: { currency: "USDT", amount: "144.88", unrealised_pnl: "-7.83" },
          finance: { currency: "USDT", amount: "0.9326885" },
          spot: { currency: "USDT", amount: "0.30663681" },
          futures: { currency: "USDT", amount: "0", unrealised_pnl: "0" },
        },
        total: {
          amount: "146.11932531",
          borrowed: "0",
          currency: "USDT",
          unrealised_pnl: "-7.83",
        },
      },
    },
    "/api/v4/wallet/total_balance?currency=BTC": {
      status: 200,
      body: {
        details: {
          tradfi_spot: { currency: "BTC", amount: "0.00242055", unrealised_pnl: "-0.00013081" },
          finance: { currency: "BTC", amount: "0.00001558" },
          spot: { currency: "BTC", amount: "0.00000511" },
        },
        total: {
          amount: "0.00244124",
          borrowed: "0",
          currency: "BTC",
          unrealised_pnl: "-0.00013081",
        },
      },
    },
    "/api/v4/wallet/fee": {
      status: 200,
      body: {
        user_id: 17776706,
        taker_fee: "0.001",
        maker_fee: "0.001",
        futures_taker_fee: "0.0005",
        futures_maker_fee: "0.00020",
        delivery_taker_fee: "0.00016",
        delivery_maker_fee: "-0.00015",
        gt_discount: false,
        gt_taker_fee: "0",
        gt_maker_fee: "0",
        loan_fee: "0.18",
      },
    },
    "/api/v4/unified/unified_mode": {
      status: 200,
      body: { mode: "classic" },
    },
    "/api/v4/stock/users/assets": {
      status: 200,
      body: {
        label: "",
        data: {
          equity: "144.88",
          balance: "0.46",
          available: "0.46",
          outable: "0.46",
          loan_amount: "0",
          buy_power: "0",
          leverage: "0",
          position_market_value: "144.42",
          position_pnl: "-7.83",
          today_pnl: "2.5",
          user_exists: true,
          margin_enabled: false,
        },
      },
    },
    "/api/v4/stock/positions": {
      status: 200,
      body: {
        label: "",
        data: {
          list: [
            {
              symbol: "VOO",
              symbol_desc: "Vanguard S&P 500 ETF",
              icon_link: "https://example.com/voo.png",
              exchange: "us",
              quote_currency: "USD",
              trade_status: "post_market",
              volume: "0.2",
              available: "0.2",
              avg_cost_price: "704.40",
              last_price: "670.04",
              position_pnl: "-6.87",
              today_pnl: "2.28",
              pnl_rate: "-4.87",
              commission_rate: "0.0005",
            },
            {
              symbol: "JEPQ",
              symbol_desc: "J.P. Morgan Nasdaq Equity Premium Income ETF",
              icon_link: "https://example.com/jepq.png",
              exchange: "us",
              quote_currency: "USD",
              trade_status: "post_market",
              volume: "0.18",
              available: "0.18",
              avg_cost_price: "59.43",
              last_price: "53.95",
              position_pnl: "-0.98",
              today_pnl: "0.22",
              pnl_rate: "-9.22",
              commission_rate: "0.0005",
            },
            {
              symbol: "SCHD",
              symbol_desc: "Schwab US Dividend Equity ETF",
              icon_link: "https://example.com/schd.png",
              exchange: "us",
              quote_currency: "USD",
              trade_status: "post_market",
              volume: "0.02",
              available: "0.02",
              avg_cost_price: "34.43",
              last_price: "35.67",
              position_pnl: "0.02",
              today_pnl: "0",
              pnl_rate: "3.6",
              commission_rate: "0.0005",
            },
          ],
        },
      },
    },
    "/api/v4/stock/orders": { status: 200, body: { label: "", data: { list: [] } } },
    "/api/v4/stock/orders/history?page=1&limit=50": {
      status: 200,
      body: {
        label: "",
        data: {
          total: 1,
          total_page: 1,
          list: [
            {
              order_id: "72057594050316998",
              symbol: "SCHD",
              symbol_desc: "Schwab US Dividend Equity ETF",
              exchange: "us",
              side: 2,
              price_type: "market",
              status: 3,
              status_desc: "Filled",
              volume: "0.02",
              fill_volume: "0.02",
              price: "34.57",
              avg_fill_price: "34.43",
              commission: "0",
              time_setup: 1792491019,
              time_done: 1792491019,
            },
          ],
        },
      },
    },
    "/api/v4/stock/transactions?page=1&limit=50": {
      status: 200,
      body: {
        label: "",
        data: {
          total: 3,
          total_page: 1,
          list: [
            {
              asset: "USDT",
              symbol: "JEPQ",
              symbol_display: "JEPQ",
              type: "dividend",
              type_desc: "Dividend",
              change: "0.08735364",
              balance: "0.46798654",
              ref_id: "1323729821",
              time: 1794206707,
              detail: { tax_rate: "0.1" },
            },
            {
              asset: "USDT",
              symbol: "VOO",
              symbol_display: "VOO",
              type: "fee",
              type_desc: "Trading Fee",
              change: "-0.0915577",
              balance: "11.7780189",
              ref_id: "",
              time: 1792490925,
              detail: { fee: "0.0915577", price: "704.29", qty: "0.13" },
            },
            {
              asset: "USDT",
              symbol: "",
              symbol_display: "",
              type: "deposit",
              type_desc: "Deposit",
              change: "99.63",
              balance: "103.4272766",
              ref_id: "",
              time: 1792490906,
              detail: {},
            },
          ],
        },
      },
    },
    "/api/v4/earn/uni/lends": {
      status: 200,
      body: [
        {
          currency: "SOL",
          amount: "0.012975",
          lent_amount: "0.012975",
          frozen_amount: "0",
          min_rate: "0.00000011",
          interest_status: "interest_reinvest",
          reinvest_left_amount: "0.000000580373",
          create_time: 1759127013884,
          update_time: 1759127013877,
        },
      ],
    },
    "/api/v4/earn/uni/interest_records?limit=50": {
      status: 200,
      body: [
        {
          status: 1,
          currency: "SOL",
          actual_rate: "0.00000373",
          interest: "0.00000004",
          create_time: 1795802520428,
        },
      ],
    },
    "/api/v4/earn/uni/lend_records?limit=30": { status: 200, body: [] },
    "/api/v4/spot/accounts": {
      status: 200,
      body: [
        { currency: "SOL", available: "0.004", locked: "0" },
        { currency: "USDT", available: "0.02", locked: "0" },
      ],
    },
    "/api/v4/spot/open_orders": { status: 200, body: [] },
    "/api/v4/wallet/small_balance": {
      status: 200,
      body: [
        {
          currency: "NC",
          available_balance: "235.7",
          convertible_to_gt: "0.0097",
          estimated_as_usdt: "0.06809",
        },
      ],
    },
    "/api/v4/wallet/deposits?limit=30": { status: 200, body: [] },
    "/api/v4/wallet/withdrawals?limit=30": { status: 200, body: [] },
    "/api/v4/futures/usdt/accounts": {
      status: 400,
      body: { label: "USER_NOT_FOUND", message: "please transfer funds first to create futures account" },
    },
    "/api/v4/futures/usdt/positions": {
      status: 400,
      body: { label: "USER_NOT_FOUND", message: "please transfer funds first to create futures account" },
    },
    "/api/v4/tradfi/users/assets": {
      status: 400,
      body: { label: "USER_NOT_EXIST", message: "user does not exist" },
    },
    "/api/v4/spot/tickers?currency_pair=BTC_USDT": {
      status: 200,
      body: [{ currency_pair: "BTC_USDT", last: "60000" }],
    },
    "/api/v4/spot/tickers?currency_pair=SOL_USDT": {
      status: 200,
      body: [{ currency_pair: "SOL_USDT", last: "72" }],
    },
  } as Record<string, { status: number; body: unknown }>;
}

describe("Gate account aggregator & FX service", () => {
  const origFetch = globalThis.fetch;

  beforeEach(() => {
    clearGateFxCache();
    clearLastGateSnapshot();
  });

  afterEach(() => {
    globalThis.fetch = origFetch;
    clearGateFxCache();
    clearLastGateSnapshot();
  });

  it("aggregates Stocks/ETF, Dividends, Earn, Spot, and handles 400/403 gracefully", async () => {
    const routes = makeFixtureRoutes();
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.hostname === "open.er-api.com") {
        return new Response(JSON.stringify({ rates: { VND: 25800 } }), { status: 200 });
      }
      const key = `${url.pathname}${url.search}`;
      const match = routes[key];
      if (!match) {
        return new Response(JSON.stringify({ label: "NOT_FOUND", message: key }), { status: 404 });
      }
      return new Response(JSON.stringify(match.body), {
        status: match.status,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const { snapshot, fx } = await fetchGateAccountSnapshot(TEST_CREDS, { forceRefresh: true });

    expect(snapshot.stale).toBe(false);
    expect(snapshot.accountUid).toBe(17776706);
    expect(snapshot.unifiedMode).toBe("classic");
    expect(snapshot.metrics.totalNavUsdt).toBeCloseTo(146.11932531, 5);
    expect(snapshot.metrics.totalDividendsUsdt).toBeCloseTo(0.08735364, 6);
    expect(snapshot.metrics.totalStockFeesUsdt).toBeCloseTo(0.0915577, 6);
    expect(snapshot.metrics.dividendCurve.length).toBe(1);
    expect(snapshot.stockPositions.map((p) => p.symbol)).toEqual(["VOO", "JEPQ", "SCHD"]);
    expect(snapshot.earnLends[0]?.valueUsdt).toBeCloseTo(0.012975 * 72, 4);

    // Unactivated futures & tradfi should degrade gracefully without crashing
    expect(snapshot.modules.futures?.state).toBe("not_activated");
    expect(snapshot.modules.tradfi?.state).toBe("not_activated");
    expect(snapshot.modules.unified?.state).toBe("not_activated");

    // FX conversion checks
    expect(fx.btcUsdt).toBe(60000);
    expect(fx.usdVnd).toBe(25800);
    expect(convertFromUsdt(120, "BTC", fx)).toBeCloseTo(0.002, 6);
    expect(convertFromUsdt(10, "VND", fx)).toBeCloseTo(258000, 2);
  });

  it("falls back to stale snapshot on 429 rate-limit and offline FX default", async () => {
    const routes = makeFixtureRoutes();
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.hostname === "open.er-api.com") {
        throw new Error("FX offline");
      }
      const key = `${url.pathname}${url.search}`;
      const match = routes[key];
      return new Response(JSON.stringify(match?.body ?? {}), {
        status: match?.status ?? 200,
      });
    }) as typeof fetch;

    const fx = await getGateFxRates(["SOL"]);
    expect(fx.fxFallback).toBe(true);
    expect(fx.usdVnd).toBe(25500);
    expect(Number.isFinite(convertFromUsdt(100, "BTC", fx))).toBe(true);

    // Seed last snapshot
    const first = await fetchGateAccountSnapshot(TEST_CREDS, { forceRefresh: true });
    expect(first.snapshot.stale).toBe(false);

    // Now simulate Gate API 429 across core endpoints
    globalThis.fetch = (async () => {
      return new Response(JSON.stringify({ label: "TOO_MANY_REQUESTS", message: "Rate limited" }), {
        status: 429,
      });
    }) as typeof fetch;

    const second = await fetchGateAccountSnapshot(TEST_CREDS, { forceRefresh: true });
    expect(second.snapshot.stale).toBe(true);
    expect(second.snapshot.metrics.totalNavUsdt).toBeCloseTo(146.11932531, 5);
  });
});
