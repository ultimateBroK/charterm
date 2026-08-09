import assert from "node:assert";
import { describe, it } from "node:test";
import {
  escapeMarkdownV2,
  formatTradeOpenedMessage,
  formatTradeClosedMessage,
  formatSlTpModifiedMessage,
  formatMarginCallWarningMessage,
  formatTradeDuration,
} from "./bot";
import { DEFAULT_TELEGRAM_CONFIG } from "@/lib/mt5/types";

describe("Telegram Bot Formatters", () => {
  it("escapes special MarkdownV2 characters correctly", () => {
    const raw = "XAUUSD (BUY) - Ticket #12345. Profit: +$15.0!";
    const escaped = escapeMarkdownV2(raw);
    assert.ok(escaped.includes("\\("));
    assert.ok(escaped.includes("\\)"));
    assert.ok(escaped.includes("\\+"));
    assert.ok(escaped.includes("\\!"));
  });

  it("formats trade opened notification correctly", () => {
    const pos = {
      ticket: 1001,
      symbol: "EURUSD",
      type: "BUY" as const,
      volume: 1.0,
      openPrice: 1.085,
      currentPrice: 1.085,
      sl: 1.08,
      tp: 1.09,
      profit: 0,
      swap: 0,
      commission: 0,
      openTime: "2026-08-09 14:00:00",
    };

    const msg = formatTradeOpenedMessage(DEFAULT_TELEGRAM_CONFIG, pos);
    assert.ok(msg.includes("EURUSD"));
    assert.ok(msg.includes("BUY"));
    assert.ok(msg.includes(escapeMarkdownV2("1.085")));
  });

  it("formats trade closed notification correctly", () => {
    const trade = {
      ticket: 228955816,
      symbol: "BTCUSD",
      type: "BUY" as const,
      volume: 0.1,
      openPrice: 64837,
      closePrice: 64801.2,
      profit: -3.58,
      swap: 0,
      commission: 0,
      closeTime: "2026.08.09 11:25:17",
    };

    const account = {
      login: 180939,
      broker: "TestBroker",
      server: "TestServer",
      currency: "USD",
      balance: 49991.4,
      equity: 49991.4,
      margin: 0,
      freeMargin: 49991.4,
      marginLevel: 0,
      floatingProfit: 0,
      leverage: 100,
      isLive: true,
      initialBalance: 50000.0,
      lastUpdated: new Date().toISOString(),
    };

    const msg = formatTradeClosedMessage(DEFAULT_TELEGRAM_CONFIG, trade, account);
    assert.ok(msg.includes("BTCUSD"));
    assert.ok(msg.includes("228955816"));
    assert.ok(msg.includes("49991\\.40"));
  });

  it("formats SL/TP modification message correctly", () => {
    const msg = formatSlTpModifiedMessage(
      DEFAULT_TELEGRAM_CONFIG,
      1001,
      "XAUUSD",
      2400.0,
      2410.0,
      2450.0,
      2450.0
    );

    assert.ok(msg.includes("XAUUSD"));
    assert.ok(msg.includes("2400"));
    assert.ok(msg.includes("2410"));
  });

  it("formats margin call warning message correctly", () => {
    const account = {
      login: 88888,
      broker: "TestBroker",
      server: "TestServer",
      currency: "USD",
      balance: 10000,
      equity: 9000,
      margin: 5000,
      freeMargin: 4000,
      marginLevel: 180.0,
      floatingProfit: -1000,
      leverage: 100,
      isLive: true,
      lastUpdated: new Date().toISOString(),
    };

    const msg = formatMarginCallWarningMessage(DEFAULT_TELEGRAM_CONFIG, account);
    assert.ok(msg.includes("MARGIN WARNING"));
    assert.ok(msg.includes("180"));
  });

  it("calculates trade holding duration correctly", () => {
    const openTime = "2026.08.09 11:59:06";
    const closeTime = "2026.08.09 12:13:26";
    const duration = formatTradeDuration(openTime, closeTime, true);
    assert.strictEqual(duration, "14 phút 20 giây");
  });
});
