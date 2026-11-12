import assert from "node:assert";
import { describe, it } from "node:test";
import {
  escapeHtml,
  tgEmoji,
  formatTradeOpenedMessage,
  formatTradeClosedMessage,
  formatSlTpModifiedMessage,
  formatMarginCallWarningMessage,
  formatTradeDuration,
  getTelegramChatIds,
  formatAccountSnapshotGrowthMessage,
  formatPositionStatusChartMessage,
  formatGroupedPositionStatusChartMessage,
  sendTelegramMessage,
  sendTelegramPhoto,
  sendTelegramMessageToAll,
  sendTelegramPhotoToAll,
} from "./bot";
import { buildPositionChartSvg } from "./chart-image";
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

  it("calculates open position holding duration correctly by aligning broker time to UTC", () => {
    // Open time from MT5: 14:57:35 broker time (UTC+3) -> 11:57:35 UTC (which is 18:57:35 Vietnam time UTC+7)
    const openTimeBroker = "2026-10-30T14:57:35";
    // Current time at 20:17:58 Vietnam time -> 13:17:58 UTC
    const currentUtcTime = "2026-10-30T13:17:58.000Z";

    const duration = formatTradeDuration(openTimeBroker, currentUtcTime, true);
    // Exactly 1 hour, 20 minutes, 23 seconds (20:17:58 - 18:57:35)
    assert.strictEqual(duration, "01:20:23");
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

  it("formats combined account snapshot & growth message with all details", () => {
    const account = {
      login: 414233820,
      name: "Hieu_Nguyen-Phase_1",
      broker: "Goat Funded Ltd.",
      server: "GoatFunded-Server2",
      currency: "USD",
      balance: 7480.04,
      equity: 7480.04,
      margin: 0,
      freeMargin: 7480.04,
      marginLevel: 9999.0,
      floatingProfit: 0.0,
      leverage: 100,
      isLive: true,
      lastUpdated: new Date().toISOString(),
    };

    const overview = {
      netPnL: -523.76,
      netPnLChangePercent: -6.54,
      winRatePercent: 23.5,
      winsCount: 4,
      lossesCount: 13,
      beCount: 0,
      profitFactor: 0.35,
      tradingActivity: { totalTrades: 17 },
      cumulativePnl: { peak: 21.6, trough: -583.36, current: -523.76, points: [] },
    } as any;

    const positions = [
      {
        ticket: 101,
        symbol: "XAUUSD.x",
        type: "BUY" as const,
        volume: 0.05,
        openPrice: 2450.5,
        currentPrice: 2455.0,
        sl: 2440.0,
        tp: 2470.0,
        profit: 22.5,
        swap: 0,
        commission: 0,
        openTime: "2026-08-25 01:00:00",
      },
    ];

    const history = [
      {
        ticket: 32244440,
        symbol: "EURUSD.x",
        type: "SELL" as const,
        volume: 0.4,
        openPrice: 1.085,
        closePrice: 1.08,
        sl: 1.09,
        tp: 1.075,
        profit: 59.6,
        swap: 0,
        commission: 0,
        openTime: "2026-08-24 10:00:00",
        closeTime: "2026-08-24 12:00:00",
      },
    ];

    const msgVi = formatAccountSnapshotGrowthMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "vi" },
      account,
      overview,
      positions,
      history
    );

    // Verify all key sections exist in the merged message
    assert.ok(msgVi.includes("BÁO CÁO TOÀN DIỆN &amp; TĂNG TRƯỞNG"));
    assert.ok(msgVi.includes("414233820"));
    assert.ok(msgVi.includes("Hieu_Nguyen-Phase_1"));
    assert.ok(msgVi.includes("Goat Funded Ltd."));
    assert.ok(msgVi.includes("7480.04"));
    assert.ok(msgVi.includes("523.76"));
    assert.ok(msgVi.includes("-6.54%"));
    assert.ok(msgVi.includes("23.5%"));
    assert.ok(msgVi.includes("4W/13L/0BE"));
    assert.ok(msgVi.includes("0.35"));
    assert.ok(msgVi.includes("21.60"));
    assert.ok(msgVi.includes("583.36"));
    assert.ok(msgVi.includes("XAUUSD.x"));
    assert.ok(msgVi.includes("EURUSD.x"));
    assert.ok(msgVi.includes("59.60"));

    // Ensure it strictly obeys Telegram photo caption 1024 char limit
    assert.ok(msgVi.length <= 1024, `Caption length ${msgVi.length} exceeds 1024 characters!`);
  });

  it("formats combined report with 5 positions and 5 history within 1024 char limit", () => {
    const account = {
      login: 414233820,
      name: "Hieu_Nguyen-Phase_1",
      broker: "Goat Funded Ltd.",
      server: "GoatFunded-Server2",
      currency: "USD",
      balance: 7480.04,
      equity: 7480.04,
      margin: 0,
      freeMargin: 7480.04,
      marginLevel: 9999.0,
      floatingProfit: 0.0,
      leverage: 100,
      isLive: true,
      lastUpdated: new Date().toISOString(),
    };

    const overview = {
      netPnL: -523.76,
      netPnLChangePercent: -6.54,
      winRatePercent: 23.5,
      winsCount: 4,
      lossesCount: 13,
      beCount: 0,
      profitFactor: 0.35,
      tradingActivity: { totalTrades: 17 },
      cumulativePnl: { peak: 21.6, trough: -583.36, current: -523.76, points: [] },
    } as any;

    const positions = Array.from({ length: 5 }, (_, i) => ({
      ticket: 100 + i,
      symbol: "XAUUSD.x",
      type: "BUY" as const,
      volume: 0.05,
      openPrice: 2450.5 + i,
      currentPrice: 2455.0,
      sl: 2440.0,
      tp: 2470.0,
      profit: 20 + i,
      swap: 0,
      commission: 0,
      openTime: "2026-08-25 01:00:00",
    }));

    const history = Array.from({ length: 5 }, (_, i) => ({
      ticket: 32000000 + i,
      symbol: "EURUSD.x",
      type: "SELL" as const,
      volume: 0.4,
      openPrice: 1.085,
      closePrice: 1.08,
      sl: 1.09,
      tp: 1.075,
      profit: 50 + i,
      swap: 0,
      commission: 0,
      openTime: "2026-08-24 10:00:00",
      closeTime: "2026-08-24 12:00:00",
    }));

    const msgVi = formatAccountSnapshotGrowthMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "vi" },
      account,
      overview,
      positions,
      history
    );
    assert.ok(msgVi.includes("BÁO CÁO TOÀN DIỆN &amp; TĂNG TRƯỞNG"));
    assert.ok(msgVi.includes("SỐ DƯ &amp; QUYỀN SỞ HỮU"));
    assert.ok(msgVi.includes("HIỆU SUẤT GIAO DỊCH"));
    assert.ok(msgVi.includes("VỊ THẾ ĐANG MỞ (5)"));
    assert.ok(msgVi.includes("LỊCH SỬ GẦN ĐÂY (5 lệnh)"));
    assert.ok(!msgVi.includes("Real-time MT5"));
    assert.ok(!msgVi.includes("Phân tích MT5"));

    const msgEn = formatAccountSnapshotGrowthMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "en" },
      account,
      overview,
      positions,
      history
    );
    assert.ok(msgEn.includes("ACCOUNT SNAPSHOT &amp; GROWTH REPORT"));
    assert.ok(msgEn.includes("BALANCE &amp; EQUITY"));
    assert.ok(msgEn.includes("PERFORMANCE METRICS"));
    assert.ok(msgEn.includes("OPEN POSITIONS (5)"));
    assert.ok(msgEn.includes("RECENT HISTORY (5)"));
    assert.ok(!msgEn.includes("Real-time MT5"));
  });

  it("formats combined report with 5 recent history trades correctly", () => {
    const account = {
      login: 414233820,
      name: "Hieu_Nguyen-Phase_1",
      broker: "Goat Funded Ltd.",
      server: "GoatFunded-Server2",
      currency: "USD",
      balance: 7480.04,
      equity: 7480.04,
      margin: 0,
      freeMargin: 7480.04,
      marginLevel: 9999.0,
      floatingProfit: 0.0,
      leverage: 100,
      isLive: true,
      lastUpdated: new Date().toISOString(),
    };

    const overview = {
      netPnL: -523.76,
      netPnLChangePercent: -6.54,
      winRatePercent: 23.5,
      winsCount: 4,
      lossesCount: 13,
      beCount: 0,
      profitFactor: 0.35,
      tradingActivity: { totalTrades: 17 },
      cumulativePnl: { peak: 21.6, trough: -583.36, current: -523.76, points: [] },
    } as any;

    const history = Array.from({ length: 8 }, (_, i) => ({
      ticket: 32000000 + i,
      symbol: i % 2 === 0 ? "EURUSD.x" : "XAUUSD.x",
      type: (i % 2 === 0 ? "SELL" : "BUY") as "BUY" | "SELL",
      volume: Number((0.1 * (i + 1)).toFixed(2)),
      openPrice: 1.085,
      closePrice: 1.08,
      sl: 1.09,
      tp: 1.075,
      profit: (i % 2 === 0 ? 1 : -1) * (20 + i * 5),
      swap: 0,
      commission: 0,
      openTime: "2026-08-24 10:00:00",
      closeTime: "2026-08-24 12:00:00",
    }));

    const msgSnapshot = formatAccountSnapshotGrowthMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "vi" },
      account,
      overview,
      [],
      history
    );
    assert.ok(msgSnapshot.includes("LỊCH SỬ GẦN ĐÂY (5 lệnh)"));

    const msgVi = formatAccountSnapshotGrowthMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "vi" },
      account,
      overview,
      [],
      history
    );
    assert.ok(msgVi.includes("LỊCH SỬ GẦN ĐÂY (5 lệnh)"));
    assert.ok(!msgVi.includes("Real-time MT5"));

    const msgEn = formatAccountSnapshotGrowthMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "en" },
      account,
      overview,
      [],
      history
    );
    assert.ok(msgEn.includes("RECENT HISTORY (5)"));
    assert.ok(!msgEn.includes("Real-time MT5"));
  });

  it("formatPositionStatusChartMessage supports multi-position context [1/N], same-symbol summary, and account summary", () => {
    const pos1 = {
      ticket: 33111063,
      symbol: "USDCAD.x",
      type: "BUY" as const,
      volume: 0.4,
      openPrice: 1.38716,
      currentPrice: 1.38772,
      sl: 1.38616,
      tp: 1.39116,
      profit: 16.14,
      swap: 0,
      commission: 0,
      openTime: "2026-08-26 23:24:34",
    };

    const pos2 = {
      ticket: 33111500,
      symbol: "USDCAD.x",
      type: "BUY" as const,
      volume: 0.1,
      openPrice: 1.38717,
      currentPrice: 1.38772,
      sl: 1.38617,
      tp: 1.39117,
      profit: 3.96,
      swap: 0,
      commission: 0,
      openTime: "2026-08-26 23:28:03",
    };

    const account = {
      login: 180939,
      broker: "TestBroker",
      server: "TestServer",
      currency: "USD",
      balance: 50000.0,
      equity: 50020.1,
      margin: 150,
      freeMargin: 49870.1,
      marginLevel: 33346.7,
      floatingProfit: 20.1,
      leverage: 100,
      isLive: true,
      lastUpdated: new Date().toISOString(),
    };

    const msgVi = formatPositionStatusChartMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "vi" },
      pos1,
      {
        index: 1,
        total: 2,
        account,
        symbolPositions: [pos1, pos2],
        allPositions: [pos1, pos2],
      }
    );

    assert.ok(msgVi.includes("BÁO CÁO TRẠNG THÁI VỊ THẾ [1/2]"));
    assert.ok(msgVi.includes("USDCAD.x"));
    assert.ok(msgVi.includes("BUY (LONG)"));
    assert.ok(msgVi.includes("0.4 Lot"));
    assert.ok(msgVi.includes("1.38716"));
    assert.ok(msgVi.includes("16.14 USD"));
    assert.ok(msgVi.includes("Tổng vị thế cặp này"));
    assert.ok(msgVi.includes("0.50 Lot"));
    assert.ok(msgVi.includes("+$20.10 USD"));
    assert.ok(msgVi.includes("TỔNG QUAN TÀI KHOẢN"));
    assert.ok(msgVi.includes("50000.00 USD"));
    assert.ok(msgVi.includes("50020.10 USD"));

    const msgEn = formatPositionStatusChartMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "en" },
      pos1,
      {
        index: 1,
        total: 2,
        account,
        symbolPositions: [pos1, pos2],
        allPositions: [pos1, pos2],
      }
    );

    assert.ok(msgEn.includes("POSITION STATUS REPORT [1/2]"));
    assert.ok(msgEn.includes("Same-Symbol Total"));
    assert.ok(msgEn.includes("ACCOUNT OVERVIEW"));
  });

  it("formatGroupedPositionStatusChartMessage consolidates multiple orders on same symbol with clean breakdown", () => {
    const pos1 = {
      ticket: 33111063,
      symbol: "USDCAD.x",
      type: "BUY" as const,
      volume: 0.4,
      openPrice: 1.38716,
      currentPrice: 1.38772,
      sl: 1.38616,
      tp: 1.39116,
      profit: 16.14,
      swap: 0,
      commission: 0,
      openTime: "2026-08-26 23:24:34",
    };

    const pos2 = {
      ticket: 33111500,
      symbol: "USDCAD.x",
      type: "BUY" as const,
      volume: 0.1,
      openPrice: 1.38717,
      currentPrice: 1.38772,
      sl: 1.38617,
      tp: 1.39117,
      profit: 3.96,
      swap: 0,
      commission: 0,
      openTime: "2026-08-26 23:28:03",
    };

    const account = {
      login: 180939,
      broker: "TestBroker",
      server: "TestServer",
      currency: "USD",
      balance: 50000.0,
      equity: 50020.1,
      margin: 150,
      freeMargin: 49870.1,
      marginLevel: 33346.7,
      floatingProfit: 20.1,
      leverage: 100,
      isLive: true,
      lastUpdated: new Date().toISOString(),
    };

    const msg = formatGroupedPositionStatusChartMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "vi" },
      "USDCAD.x",
      [pos1, pos2],
      {
        groupIndex: 1,
        groupTotal: 1,
        account,
        allPositions: [pos1, pos2],
      }
    );

    assert.ok(msg.includes("BÁO CÁO VỊ THẾ: USDCAD.x (2 LỆNH)"));
    assert.ok(msg.includes("0.50 Lot"));
    assert.ok(msg.includes("20.10 USD"));
    assert.ok(msg.includes("33111063"));
    assert.ok(msg.includes("33111500"));
    assert.ok(msg.includes("1.38616"));
    assert.ok(msg.includes("1.38617"));
    assert.ok(msg.includes("TỔNG QUAN TÀI KHOẢN"));
    assert.ok(msg.length <= 1024, `Caption length ${msg.length} exceeds 1024 characters!`);
  });

  it("formatGroupedPositionStatusChartMessage fits 7+ positions cleanly within 1024 chars without truncation", () => {
    const sevenPositions: Mt5Position[] = Array.from({ length: 7 }, (_, i) => ({
      ticket: 282115330 + i,
      symbol: "USDCAD",
      type: "BUY",
      volume: 0.11,
      openPrice: 1.38845 - i * 0.00005,
      currentPrice: 1.38823,
      sl: 1.37845,
      tp: 1.39845,
      profit: -1.74 + i * 0.25,
      swap: 0,
      commission: 0,
      openTime: "2026.08.27 08:30:00",
    }));

    const account: Mt5AccountSummary = {
      login: 1234567,
      name: "Demo Account",
      server: "Exness-MT5Trial",
      currency: "USD",
      leverage: 500,
      balance: 10000.0,
      equity: 9992.48,
      margin: 154.0,
      freeMargin: 9838.48,
      marginLevel: 6488.62,
      floatingProfit: -7.52,
      lastUpdated: new Date().toISOString(),
    };

    const msg = formatGroupedPositionStatusChartMessage(
      { ...DEFAULT_TELEGRAM_CONFIG, language: "vi" },
      "USDCAD",
      sevenPositions,
      {
        groupIndex: 1,
        groupTotal: 1,
        account,
        allPositions: sevenPositions,
      }
    );

    assert.ok(msg.includes("BÁO CÁO VỊ THẾ: USDCAD (7 LỆNH)"));
    assert.ok(msg.includes("0.77 Lot"));
    assert.ok(msg.includes("7 lệnh"));
    assert.ok(msg.includes("TỔNG QUAN TÀI KHOẢN"));
    assert.ok(msg.includes("Balance:"));
    assert.ok(msg.includes("Equity:"));
    // Ensure ALL 7 positions are listed in full without omission
    for (let i = 0; i < 7; i++) {
      assert.ok(msg.includes(String(282115330 + i)), `Order ticket #${282115330 + i} must be present`);
    }
    assert.ok(msg.length <= 1024, `Caption length ${msg.length} exceeds 1024 characters!`);
    assert.ok(!msg.includes("lệnh khác"), "Must not hide any positions");
  });

  it("buildPositionChartSvg renders multi-position chart correctly without error", () => {
    const bars = Array.from({ length: 40 }, (_, i) => ({
      timestamp: Date.UTC(2026, 7, 26, 20, 0, 0) + i * 30 * 60 * 1000,
      open: 1.385 + i * 0.0001,
      high: 1.3855 + i * 0.0001,
      low: 1.3845 + i * 0.0001,
      close: 1.3852 + i * 0.0001,
      volume: 100,
    }));

    const pos1 = {
      type: "BUY" as const,
      openPrice: 1.38716,
      sl: 1.38616,
      tp: 1.39116,
      volume: 0.4,
      ticket: 33111063,
      profit: 16.14,
      openTime: new Date(bars[30]!.timestamp).toISOString(),
    };

    const pos2 = {
      type: "BUY" as const,
      openPrice: 1.38717,
      sl: 1.38617,
      tp: 1.39117,
      volume: 0.1,
      ticket: 33111500,
      profit: 3.96,
      openTime: new Date(bars[32]!.timestamp).toISOString(),
    };

    const svg = buildPositionChartSvg({
      bars,
      symbol: "USDCAD.x",
      position: {
        type: "BUY",
        openPrice: 1.38716,
        sl: 1.38616,
        tp: 1.39116,
        currentPrice: 1.38772,
        volume: 0.5,
        profit: 20.1,
        positions: [pos1, pos2],
      },
      language: "vi",
      timeframeLabel: "M30",
    });

    assert.ok(svg.includes("<svg"));
    assert.ok(svg.includes("USDCAD.x"));
    assert.ok(svg.includes("0.50 LOT"));
    assert.ok(svg.includes("2 LỆNH"));
    assert.ok(svg.includes("P/L +20.10"));
  });

  it("DEFAULT_TELEGRAM_CONFIG enables replyToThread by default", () => {
    assert.strictEqual(DEFAULT_TELEGRAM_CONFIG.replyToThread, true);
  });

  it("sendTelegramMessageToAll deduplicates chatIds and dispatches exactly once per unique chat", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let callCount = 0;
    try {
      globalThis.__telegram_fetch = (async (_url: any, _init: any) => {
        callCount++;
        return new Response(JSON.stringify({ ok: true, result: { message_id: 101 } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      const res = await sendTelegramMessageToAll(
        "123456:mock-token",
        ["-1003743019919", "-1003743019919", " -1003743019919 "],
        "Test message"
      );
      assert.strictEqual(res.success, true);
      assert.strictEqual(callCount, 1, "Must only call Telegram API once for duplicate chat IDs");
      assert.strictEqual(res.messageIdMap.size, 1);
      assert.strictEqual(res.messageIdMap.get("-1003743019919"), 101);
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });

  it("sendTelegramPhotoToAll deduplicates chatIds and dispatches exactly once per unique chat", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let callCount = 0;
    try {
      globalThis.__telegram_fetch = (async (_url: any, _init: any) => {
        callCount++;
        return new Response(JSON.stringify({ ok: true, result: { message_id: 102 } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      const res = await sendTelegramPhotoToAll(
        "123456:mock-token",
        ["-1003743019919", "-1003743019919"],
        Buffer.from("dummy-png"),
        "Test caption"
      );
      assert.strictEqual(res.success, true);
      assert.strictEqual(callCount, 1, "Must only call Telegram API once for duplicate chat IDs");
      assert.strictEqual(res.messageIdMap.size, 1);
      assert.strictEqual(res.messageIdMap.get("-1003743019919"), 102);
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });

  it("getTelegramChatIds falls back to chatIds when activeChatIds is empty", () => {
    const configEmptyActive: TelegramNotificationConfig = {
      ...DEFAULT_TELEGRAM_CONFIG,
      chatIds: ["-1002473335464", "-1003818162040", "-1003743019919"],
      activeChatIds: [],
    };
    const resolvedIds = getTelegramChatIds(configEmptyActive);
    assert.strictEqual(resolvedIds.length, 3);
    assert.deepStrictEqual(resolvedIds, ["-1002473335464", "-1003818162040", "-1003743019919"]);

    const configSelectedActive: TelegramNotificationConfig = {
      ...DEFAULT_TELEGRAM_CONFIG,
      chatIds: ["-1002473335464", "-1003818162040", "-1003743019919"],
      activeChatIds: ["-1003743019919"],
    };
    const resolvedSelective = getTelegramChatIds(configSelectedActive);
    assert.strictEqual(resolvedSelective.length, 1);
    assert.deepStrictEqual(resolvedSelective, ["-1003743019919"]);
  });

  it("sendTelegramMessage retries without reply_parameters when reply message is not found", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let attempts = 0;
    const sentBodies: string[] = [];
    try {
      globalThis.__telegram_fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
        attempts++;
        const bodyStr = typeof init?.body === "string" ? init.body : "";
        sentBodies.push(bodyStr);

        if (attempts === 1) {
          // First attempt: simulate Telegram returning message to be replied not found
          return new Response(
            JSON.stringify({
              ok: false,
              error_code: 400,
              description: "Bad Request: message to be replied not found",
            }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        // Second attempt: retry without reply_parameters succeeds
        return new Response(
          JSON.stringify({ ok: true, result: { message_id: 888 } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as typeof fetch;

      const res = await sendTelegramMessage(
        "123456:mock-token",
        "-1003743019919",
        "Test trade closed notification with reply",
        { replyToMessageId: 777, ticket: 12345 }
      );

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.messageId, 888);
      assert.strictEqual(attempts, 2, "Must retry once when reply message is not found");
      // First body had reply_parameters, second body omitted it
      assert.ok(sentBodies[0]?.includes("reply_parameters"));
      assert.ok(!sentBodies[1]?.includes("reply_parameters"));
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });

  it("sendTelegramPhoto retries without reply_parameters when reply message is not found", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let attempts = 0;
    try {
      globalThis.__telegram_fetch = (async (_url: RequestInfo | URL, _init?: RequestInit) => {
        attempts++;
        if (attempts === 1) {
          return new Response(
            JSON.stringify({
              ok: false,
              error_code: 400,
              description: "Bad Request: replied message not found",
            }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(
          JSON.stringify({ ok: true, result: { message_id: 999 } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as typeof fetch;

      const res = await sendTelegramPhoto(
        "123456:mock-token",
        "-1003743019919",
        Buffer.from("dummy-png-data"),
        "Test photo caption",
        { replyToMessageId: 666, ticket: 54321 }
      );

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.messageId, 999);
      assert.strictEqual(attempts, 2, "Must retry sendPhoto without reply_parameters");
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });

  it("sendTelegramMessage dedup differentiates between different tickets with same text", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let callCount = 0;
    try {
      globalThis.__telegram_fetch = (async (_url: RequestInfo | URL, _init?: RequestInit) => {
        callCount++;
        return new Response(
          JSON.stringify({ ok: true, result: { message_id: 500 + callCount } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as typeof fetch;

      const text = "Same trade text for multiple tickets";

      // Ticket 11111
      const res1 = await sendTelegramMessage("123456:mock-token", "-1003743019919", text, { ticket: 11111 });
      assert.strictEqual(res1.success, true);
      assert.strictEqual(res1.duplicateSuppressed, undefined);

      // Ticket 22222 with exact same text must NOT be suppressed because ticket is different
      const res2 = await sendTelegramMessage("123456:mock-token", "-1003743019919", text, { ticket: 22222 });
      assert.strictEqual(res2.success, true);
      assert.strictEqual(res2.duplicateSuppressed, undefined);
      assert.strictEqual(callCount, 2, "Both distinct tickets must be sent to Telegram");

      // Ticket 11111 repeated immediately -> MUST be suppressed
      const res3 = await sendTelegramMessage("123456:mock-token", "-1003743019919", text, { ticket: 11111 });
      assert.strictEqual(res3.success, true);
      assert.strictEqual(res3.duplicateSuppressed, true);
      assert.strictEqual(callCount, 2, "Duplicate dispatch for same ticket was suppressed");
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });
});
