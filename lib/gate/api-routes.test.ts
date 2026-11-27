import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { clearGateCredentialsCache, saveGateCredentials } from "./runtime-config";
import { formatGateAccountTelegramMessage } from "./telegram-formatter";
import type { GateAccountSnapshot, GateFxRates } from "./types";
import { GET as getConfigRoute, POST as postConfigRoute } from "@/app/api/gate/config/route";
import { GET as getAccountRoute } from "@/app/api/gate/account/route";
import { GET as getHistoryRoute } from "@/app/api/gate/history/route";
import { POST as postTelegramRoute } from "@/app/api/gate/telegram-report/route";

function makeSnapshot(): GateAccountSnapshot {
  return {
    accountUid: 17776706,
    fetchedAt: 1795804851394,
    stale: false,
    unifiedMode: "classic",
    totalBalanceUsdt: null,
    totalBalanceBtc: null,
    feeInfo: null,
    stockAssets: {
      equity: 144.88,
      balance: 0.46,
      available: 0.46,
      outable: 0.46,
      loanAmount: 0,
      buyPower: 0,
      leverage: 0,
      positionMarketValue: 144.42,
      positionPnl: -7.83,
      todayPnl: 2.5,
      userExists: true,
      marginEnabled: false,
    },
    stockPositions: [
      {
        symbol: "VOO",
        symbolDesc: "Vanguard S&P 500 <ETF>",
        iconLink: "",
        exchange: "us",
        quoteCurrency: "USD",
        tradeStatus: "post_market",
        volume: 0.2,
        available: 0.2,
        avgCostPrice: 704.4,
        lastPrice: 670.04,
        marketValue: 134.008,
        costBasis: 140.88,
        positionPnl: -6.87,
        todayPnl: 2.28,
        pnlRatePct: -4.87,
        commissionRate: 0.0005,
        weightPct: 92.8,
      },
    ],
    stockOpenOrders: [],
    stockOrderHistory: [],
    stockTransactions: [],
    earnLends: [
      {
        currency: "SOL",
        amount: 0.012975,
        lentAmount: 0.012975,
        frozenAmount: 0,
        minRate: 0.00000011,
        interestStatus: "interest_reinvest",
        reinvestLeftAmount: 0,
        valueUsdt: 0.9316,
        createTime: 1759127013884,
        updateTime: 1759127013877,
      },
    ],
    earnInterestRecords: [],
    earnLendRecords: [],
    spotBalances: [],
    spotOpenOrdersCount: 0,
    smallBalances: [],
    deposits: [],
    withdrawals: [],
    futures: null,
    unified: null,
    tradfiAssets: null,
    metrics: {
      totalNavUsdt: 146.12,
      totalNavBtc: 0.00244,
      unrealizedPnlUsdt: -7.83,
      todayPnlUsdt: 2.5,
      stocksEquityUsdt: 144.88,
      stocksCashUsdt: 0.46,
      stocksMarketValueUsdt: 144.42,
      stocksCostBasisUsdt: 152.27,
      stocksRoiPct: -5.15,
      totalDividendsUsdt: 0.087354,
      totalStockFeesUsdt: 0.15,
      totalStockDepositedUsdt: 150,
      earnTotalUsdt: 0.93,
      spotTotalUsdt: 0.31,
      futuresTotalUsdt: 0,
      walletAllocations: [],
      holdingAllocations: [],
      dividendCurve: [],
    },
    modules: {},
  };
}

const TEST_FX: GateFxRates = {
  btcUsdt: 60000,
  usdVnd: 25800,
  spotPricesUsdt: { BTC: 60000, SOL: 71.8, USDT: 1 },
  updatedAt: 1795804851394,
  fxFallback: false,
};

describe("Gate API routes & Telegram formatter", () => {
  let tempDir: string;
  const origConfigPath = process.env.GATE_CONFIG_PATH;
  const origKey = process.env.GATE_API_KEY;
  const origSecret = process.env.GATE_API_SECRET;
  const origLanPin = process.env.LAN_ACCESS_PIN;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "gate-route-test-"));
    process.env.GATE_CONFIG_PATH = path.join(tempDir, "gate-server-config.json");
    delete process.env.GATE_API_KEY;
    delete process.env.GATE_API_SECRET;
    process.env.LAN_ACCESS_PIN = "999888";
    clearGateCredentialsCache();
  });

  afterEach(() => {
    clearGateCredentialsCache();
    if (origConfigPath !== undefined) process.env.GATE_CONFIG_PATH = origConfigPath;
    else delete process.env.GATE_CONFIG_PATH;
    if (origKey !== undefined) process.env.GATE_API_KEY = origKey;
    else delete process.env.GATE_API_KEY;
    if (origSecret !== undefined) process.env.GATE_API_SECRET = origSecret;
    else delete process.env.GATE_API_SECRET;
    if (origLanPin !== undefined) process.env.LAN_ACCESS_PIN = origLanPin;
    else delete process.env.LAN_ACCESS_PIN;
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("blocks remote requests without valid LAN PIN with 403 across all Gate routes", async () => {
    const remoteReq = (url: string, method = "GET", body?: string) =>
      new Request(url, {
        method,
        headers: {
          host: "192.168.1.50:3000",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body,
      });

    expect((await getAccountRoute(remoteReq("http://192.168.1.50:3000/api/gate/account"))).status).toBe(403);
    expect((await getConfigRoute(remoteReq("http://192.168.1.50:3000/api/gate/config"))).status).toBe(403);
    expect(
      (
        await postConfigRoute(
          remoteReq(
            "http://192.168.1.50:3000/api/gate/config",
            "POST",
            JSON.stringify({ apiKey: "12345678", apiSecret: "12345678" }),
          ),
        )
      ).status,
    ).toBe(403);
    expect((await getHistoryRoute(remoteReq("http://192.168.1.50:3000/api/gate/history"))).status).toBe(403);
    expect(
      (
        await postTelegramRoute(
          remoteReq("http://192.168.1.50:3000/api/gate/telegram-report", "POST", "{}"),
        )
      ).status,
    ).toBe(403);
  });

  it("never leaks apiSecret in GET /api/gate/config and validates POST /api/gate/config", async () => {
    saveGateCredentials({
      apiKey: "bb603075b98a6957d69cd9ffbe154dc3",
      apiSecret: "super-secret-value-never-expose",
    });

    const res = await getConfigRoute(new Request("http://localhost:3000/api/gate/config"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.configured).toBe(true);
    expect(json.hasSecret).toBe(true);
    expect(json.apiKeyPreview).toBe("bb60••••4dc3");
    expect(JSON.stringify(json)).not.toContain("super-secret-value-never-expose");

    const badPost = await postConfigRoute(
      new Request("http://localhost:3000/api/gate/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: "abc", apiSecret: "" }),
      }),
    );
    expect(badPost.status).toBe(400);
  });

  it("formats Gate Telegram HTML digest with escaped entities and full metrics", () => {
    const html = formatGateAccountTelegramMessage(makeSnapshot(), TEST_FX, "vi");
    expect(html).toContain("Gate.io");
    expect(html).toContain("146.12");
    expect(html).toContain("VOO");
    expect(html).toContain("0.0874");
    expect(html).toContain("SOL");
    expect(html).not.toContain("<ETF>");
  });
});
