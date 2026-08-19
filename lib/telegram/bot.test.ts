import assert from "node:assert";
import { describe, it } from "node:test";
import {
  escapeMarkdownV2,
  escapeHtml,
  tgEmoji,
  formatTradeOpenedMessage,
  formatTradeClosedMessage,
  formatSlTpModifiedMessage,
  formatMarginCallWarningMessage,
  formatTradeDuration,
  getTelegramChatIds,
} from "./bot";
import { DEFAULT_TELEGRAM_CONFIG } from "@/lib/mt5/types";

describe("Telegram Bot Formatters", () => {
  it("escapeHtml escapes HTML special characters correctly", () => {
    const raw = "XAUUSD <BUY> & \"Profit\" > $15 @ 100%";
    const escaped = escapeHtml(raw);
    assert.ok(escaped.includes("&lt;"));
    assert.ok(escaped.includes("&gt;"));
    assert.ok(escaped.includes("&amp;"));
    assert.ok(escaped.includes("&quot;"));
    // Regular chars must NOT be escaped
    assert.ok(escaped.includes("XAUUSD"));
    assert.ok(escaped.includes("$15"));
  });

  it("escapeMarkdownV2 (compat shim) works the same as escapeHtml", () => {
    const raw = "XAUUSD & <test>";
    assert.strictEqual(escapeMarkdownV2(raw), escapeHtml(raw));
  });

  it("tgEmoji returns fallback-only when no emojiId", () => {
    assert.strictEqual(tgEmoji("🚀"), "🚀");
  });

  it("tgEmoji returns <tg-emoji> tag when emojiId is provided", () => {
    const result = tgEmoji("🚀", "1234567890");
    assert.strictEqual(result, `<tg-emoji emoji-id="1234567890">🚀</tg-emoji>`);
  });

  it("formats trade opened notification correctly (HTML mode)", () => {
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
    assert.ok(msg.includes("1.085"));
    // Message should use HTML bold tags, not MarkdownV2
    assert.ok(msg.includes("<b>"));
    assert.ok(!msg.includes("\\.")); // No MarkdownV2 escaping
  });

  it("formats trade closed notification correctly (HTML mode)", () => {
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
    // In HTML mode, balance shows as plain "49991.40"
    assert.ok(msg.includes("49991.40"));
    assert.ok(!msg.includes("49991\\.40")); // No MarkdownV2 escaping
  });

  it("accurately detects SL hit with slippage (user screenshot scenario)", () => {
    const trade = {
      ticket: 29351487,
      symbol: "XAUUSD.x",
      type: "SELL" as const,
      volume: 0.06,
      openPrice: 4435.49,
      closePrice: 4446.46,
      sl: 4445.49,
      tp: 4415.49,
      profit: -66.12,
      swap: 0,
      commission: 0,
      closeTime: "2026.08.13 07:34:12",
    };

    const msgVi = formatTradeClosedMessage({ ...DEFAULT_TELEGRAM_CONFIG, language: "vi" }, trade);
    assert.ok(msgVi.includes("STOP LOSS"));
    assert.ok(msgVi.includes("🛑 CHẠM STOP LOSS (SL HIT)"));

    const msgEn = formatTradeClosedMessage({ ...DEFAULT_TELEGRAM_CONFIG, language: "en" }, trade);
    assert.ok(msgEn.includes("🛑 STOP LOSS (SL) HIT"));
  });

  it("accurately detects TP hit for BUY trade with overshoot", () => {
    const trade = {
      ticket: 1002,
      symbol: "EURUSD",
      type: "BUY" as const,
      volume: 0.1,
      openPrice: 1.0850,
      closePrice: 1.0905,
      sl: 1.0800,
      tp: 1.0900,
      profit: 55.00,
      swap: 0,
      commission: 0,
      closeTime: "2026.08.13 07:34:12",
    };

    const msg = formatTradeClosedMessage({ ...DEFAULT_TELEGRAM_CONFIG, language: "en" }, trade);
    assert.ok(msg.includes("🎯 TAKE PROFIT (TP) HIT"));
  });

  it("identifies manual close correctly when closed manually at loss before reaching SL", () => {
    // Exact scenario from user: SELL order Entry 4340.38, SL 4350.38, closed manually at 4348.33 (loss of $48)
    const trade = {
      ticket: 30993825,
      symbol: "XAUUSD.x",
      type: "SELL" as const,
      volume: 0.06,
      openPrice: 4340.38,
      closePrice: 4348.33,
      sl: 4350.38,
      tp: 4320.38,
      profit: -48.00,
      swap: 0,
      commission: 0,
      closeTime: "2026.08.19 08:33:51",
    };

    const msgVi = formatTradeClosedMessage({ ...DEFAULT_TELEGRAM_CONFIG, language: "vi" }, trade);
    assert.ok(msgVi.includes("ĐÓNG VỊ THẾ THỦ CÔNG (CẮT LỖ)"));
    assert.ok(!msgVi.includes("CHẠM STOP LOSS"));

    const msgEn = formatTradeClosedMessage({ ...DEFAULT_TELEGRAM_CONFIG, language: "en" }, trade);
    assert.ok(msgEn.includes("TRADE CLOSED MANUALLY (LOSS)"));
    assert.ok(!msgEn.includes("STOP LOSS (SL) HIT"));
  });

  it("identifies manual close correctly when price is far from SL and TP", () => {
    const trade = {
      ticket: 1003,
      symbol: "XAUUSD",
      type: "BUY" as const,
      volume: 0.1,
      openPrice: 4400.00,
      closePrice: 4420.00,
      sl: 4350.00,
      tp: 4500.00,
      profit: 200.00,
      swap: 0,
      commission: 0,
      closeTime: "2026.08.13 07:34:12",
    };

    const msg = formatTradeClosedMessage({ ...DEFAULT_TELEGRAM_CONFIG, language: "en" }, trade);
    assert.ok(msg.includes("TRADE CLOSED MANUALLY (PROFIT)"));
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
    assert.strictEqual(duration, "00:14:20");
  });

  it("getTelegramChatIds respects activeChatIds and excludes disabled channels", () => {
    const config = {
      ...DEFAULT_TELEGRAM_CONFIG,
      chatIds: ["-1002473335464", "-1003818162040"],
      activeChatIds: ["-1002473335464"],
    };
    const active = getTelegramChatIds(config);
    assert.deepStrictEqual(active, ["-1002473335464"]);
  });
});
