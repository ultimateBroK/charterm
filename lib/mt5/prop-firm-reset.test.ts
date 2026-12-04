import { describe, it, expect } from "../test-compat";
import {
  PROP_FIRM_RESET_CONFIGS,
  getPropFirmResetTimes,
  getTradingDayKey,
  calculateClosedPnlSinceReset,
  parseTradeDate,
  isDst,
  getZonedParts,
  zonedDateTimeToUtcMs,
} from "./prop-firm-reset";
import type { Mt5HistoryTrade } from "./types";

describe("prop-firm-reset", () => {
  describe("PROP_FIRM_RESET_CONFIGS", () => {
    it("configures The5ers with higher_of_balance_equity base mode", () => {
      expect(PROP_FIRM_RESET_CONFIGS.the5ers.baseMode).toBe("higher_of_balance_equity");
      expect(PROP_FIRM_RESET_CONFIGS.the5ers.timezone).toBe("Europe/Athens");
      expect(PROP_FIRM_RESET_CONFIGS.the5ers.resetHour).toBe(0);
    });

    it("configures Goat with higher_of_balance_equity base mode", () => {
      expect(PROP_FIRM_RESET_CONFIGS.goat.baseMode).toBe("higher_of_balance_equity");
    });

    it("configures FTMO and E8 with starting_balance_minus_fixed_cap base mode", () => {
      expect(PROP_FIRM_RESET_CONFIGS.ftmo.baseMode).toBe("starting_balance_minus_fixed_cap");
      expect(PROP_FIRM_RESET_CONFIGS.e8.baseMode).toBe("starting_balance_minus_fixed_cap");
    });
  });
  describe("parseTradeDate", () => {
    it("correctly converts bare MT5 server time string to UTC", () => {
      // Trade at 23:00:06 server time on 2026-10-28 (Summer EDT, NY - 7h)
      // Server 23:00:06 -> NY 16:00:06 EDT -> UTC 20:00:06
      const d = parseTradeDate("2026-10-28T23:00:06");
      expect(d !== null).toBe(true);
      expect(d?.toISOString()).toBe("2026-10-28T20:00:06.000Z");

      // Goat reset is at 17:00 EDT (21:00 UTC)
      const goatResetMs = new Date("2026-10-28T21:00:00.000Z").getTime();
      // Trade closed at 20:00:06 UTC, so it was BEFORE reset
      expect(d!.getTime() >= goatResetMs).toBe(false);
    });

    it("correctly identifies trade closed after reset in MT5 server time", () => {
      // Trade at 00:30:00 server time on 2026-10-29
      // Server 00:30:00 -> NY 17:30:00 EDT -> UTC 21:30:00
      const d = parseTradeDate("2026-10-29T00:30:00");
      expect(d !== null).toBe(true);
      expect(d?.toISOString()).toBe("2026-10-28T21:30:00.000Z");

      const goatResetMs = new Date("2026-10-28T21:00:00.000Z").getTime();
      expect(d!.getTime() >= goatResetMs).toBe(true);
    });

    it("preserves explicit UTC ISO strings with Z", () => {
      const d = parseTradeDate("2026-10-28T23:00:06.000Z");
      expect(d !== null).toBe(true);
      expect(d?.toISOString()).toBe("2026-10-28T23:00:06.000Z");
    });
  });


  describe("DST detection", () => {
    it("detects summer EDT and winter EST for New York", () => {
      const summerDate = new Date("2026-07-15T12:00:00Z");
      const winterDate = new Date("2026-12-15T12:00:00Z");
      expect(isDst(summerDate, "America/New_York")).toBe(true);
      expect(isDst(winterDate, "America/New_York")).toBe(false);
    });

    it("detects summer CEST and winter CET for Prague (FTMO)", () => {
      const summerDate = new Date("2026-07-15T12:00:00Z");
      const winterDate = new Date("2026-12-15T12:00:00Z");
      expect(isDst(summerDate, "Europe/Prague")).toBe(true);
      expect(isDst(winterDate, "Europe/Prague")).toBe(false);
    });

    it("detects summer EEST and winter EET for Athens (The5ers/E8)", () => {
      const summerDate = new Date("2026-07-15T12:00:00Z");
      const winterDate = new Date("2026-12-15T12:00:00Z");
      expect(isDst(summerDate, "Europe/Athens")).toBe(true);
      expect(isDst(winterDate, "Europe/Athens")).toBe(false);
    });
  });

  describe("getPropFirmResetTimes", () => {
    it("calculates Goat reset times correctly in summer (EDT)", () => {
      // 2026-10-16 12:00 UTC = 08:00 EDT (before 17:00 EDT)
      const now = new Date("2026-10-16T12:00:00Z");
      const info = getPropFirmResetTimes("goat", undefined, now);

      expect(info.firmId).toBe("goat");
      expect(info.timezone).toBe("America/New_York");
      expect(info.isDstActive).toBe(true);
      expect(info.timezoneLabel).toBe("EDT");
      // 17:00 EDT = 21:00 UTC = 04:00 VN next day
      expect(info.nextResetTime).toBe("2026-10-16T21:00:00.000Z");
      expect(info.lastResetTime).toBe("2026-10-15T21:00:00.000Z");
      expect(info.timeUntilResetMs).toBe(9 * 3600 * 1000); // 9h left
      expect(info.countdownFormatted).toBe("9h 0m");
      expect(info.resetTimeFormatted).toBe("17:00 EDT (04:00 VN)");
      expect(info.resetTimeLocalFormatted).toBe("04:00 GMT+7");
    });

    it("calculates Goat reset times correctly after 17:00 EDT", () => {
      // 2026-10-16 22:00 UTC = 18:00 EDT (after 17:00 EDT)
      const now = new Date("2026-10-16T22:00:00Z");
      const info = getPropFirmResetTimes("goat", undefined, now);

      expect(info.lastResetTime).toBe("2026-10-16T21:00:00.000Z");
      expect(info.nextResetTime).toBe("2026-10-17T21:00:00.000Z");
      expect(info.timeUntilResetMs).toBe(23 * 3600 * 1000); // 23h left
      expect(info.countdownFormatted).toBe("23h 0m");
    });

    it("calculates Goat reset times correctly in winter (EST)", () => {
      // 2026-12-16 12:00 UTC = 07:00 EST (before 17:00 EST)
      const now = new Date("2026-12-16T12:00:00Z");
      const info = getPropFirmResetTimes("goat", undefined, now);

      expect(info.isDstActive).toBe(false);
      expect(info.timezoneLabel).toBe("EST");
      // 17:00 EST = 22:00 UTC = 05:00 VN next day
      expect(info.nextResetTime).toBe("2026-12-16T22:00:00.000Z");
      expect(info.resetTimeFormatted).toBe("17:00 EST (05:00 VN)");
      expect(info.resetTimeLocalFormatted).toBe("05:00 GMT+7");
    });

    it("calculates FTMO reset times in summer (CEST: 05:00 VN) and winter (CET: 06:00 VN)", () => {
      // Summer: 2026-07-16 12:00 UTC
      const summerNow = new Date("2026-07-16T12:00:00Z");
      const summerInfo = getPropFirmResetTimes("ftmo", undefined, summerNow);
      expect(summerInfo.isDstActive).toBe(true);
      expect(summerInfo.timezoneLabel).toBe("CEST");
      expect(summerInfo.resetTimeFormatted).toBe("00:00 CEST (05:00 VN)");
      expect(summerInfo.resetTimeLocalFormatted).toBe("05:00 GMT+7");
      // 00:00 CEST = 22:00 UTC previous day
      expect(summerInfo.nextResetTime).toBe("2026-07-16T22:00:00.000Z");

      // Winter: 2026-11-16 12:00 UTC
      const winterNow = new Date("2026-11-16T12:00:00Z");
      const winterInfo = getPropFirmResetTimes("ftmo", undefined, winterNow);
      expect(winterInfo.isDstActive).toBe(false);
      expect(winterInfo.timezoneLabel).toBe("CET");
      expect(winterInfo.resetTimeFormatted).toBe("00:00 CET (06:00 VN)");
      expect(winterInfo.resetTimeLocalFormatted).toBe("06:00 GMT+7");
      // 00:00 CET = 23:00 UTC previous day
      expect(winterInfo.nextResetTime).toBe("2026-11-16T23:00:00.000Z");
    });

    it("calculates The5ers & E8 reset times correctly (EET/EEST and UTC+3/UTC+2)", () => {
      const summerNow = new Date("2026-07-16T12:00:00Z");
      const the5ersInfo = getPropFirmResetTimes("the5ers", undefined, summerNow);
      expect(the5ersInfo.resetTimeFormatted).toBe("00:00 server EEST (04:00 VN)");

      const e8Info = getPropFirmResetTimes("e8", undefined, summerNow);
      expect(e8Info.resetTimeFormatted).toBe("00:00 server UTC+3 (04:00 VN)");

      const winterNow = new Date("2026-11-16T12:00:00Z");
      const e8WinterInfo = getPropFirmResetTimes("e8", undefined, winterNow);
      expect(e8WinterInfo.resetTimeFormatted).toBe("00:00 server UTC+2 (05:00 VN)");
    });

    it("calculates Propr reset times at 00:00 UTC (07:00 VN) year-round with no DST", () => {
      const now = new Date("2026-12-04T20:21:00Z");
      const proprInfo = getPropFirmResetTimes("propr", undefined, now);
      expect(proprInfo.firmId).toBe("propr");
      expect(proprInfo.timezone).toBe("UTC");
      expect(proprInfo.isDstActive).toBe(false);
      expect(proprInfo.timezoneLabel).toBe("UTC");
      expect(proprInfo.resetTimeFormatted).toBe("00:00 UTC (07:00 VN)");
      expect(proprInfo.resetTimeLocalFormatted).toBe("07:00 GMT+7");
      expect(proprInfo.countdownFormatted).toBe("3h 39m");
    });
  });

  describe("getTradingDayKey", () => {
    it("Goat (17:00 ET): trade at 16:30 ET belongs to old cycle, trade at 17:15 ET belongs to new cycle", () => {
      // In EDT (summer): 16:30 EDT = 20:30 UTC, 17:15 EDT = 21:15 UTC
      const tradeOld = "2026-10-16T20:30:00.000Z";
      const tradeNew = "2026-10-16T21:15:00.000Z";

      expect(getTradingDayKey(tradeOld, "goat")).toBe("2026-10-16");
      expect(getTradingDayKey(tradeNew, "goat")).toBe("2026-10-17");
    });

    it("FTMO (00:00 CE(S)T): trades belong to local date in Prague", () => {
      // 2026-10-16 23:30 CEST = 21:30 UTC (date is 2026-10-16)
      const trade1 = "2026-10-16T21:30:00.000Z";
      // 2026-10-17 00:05 CEST = 22:05 UTC (date is 2026-10-17)
      const trade2 = "2026-10-16T22:05:00.000Z";

      expect(getTradingDayKey(trade1, "ftmo")).toBe("2026-10-16");
      expect(getTradingDayKey(trade2, "ftmo")).toBe("2026-10-17");
    });
  });

  describe("calculateClosedPnlSinceReset", () => {
    it("correctly includes trades closed on or after reset and calculates net PnL", () => {
      const resetMs = new Date("2026-10-16T21:00:00.000Z").getTime();

      const history: Mt5HistoryTrade[] = [
        // Before reset: excluded
        {
          ticket: 101,
          symbol: "EURUSD",
          type: "BUY",
          profit: 50,
          swap: 0,
          commission: -2,
          closeTime: "2026-10-16T20:00:00.000Z",
        },
        // After reset: included
        {
          ticket: 102,
          symbol: "XAUUSD",
          type: "SELL",
          profit: -150,
          swap: -1,
          commission: -5,
          closeTime: "2026-10-16T21:30:00.000Z",
        },
        // After reset: included
        {
          ticket: 103,
          symbol: "GBPUSD",
          type: "BUY",
          profit: 80,
          swap: 0,
          commission: -3,
          closeTime: "2026-10-16T22:15:00.000Z",
        },
      ];

      const res = calculateClosedPnlSinceReset(history, resetMs);
      // Trade 102: -150 + -1 + -5 = -156
      // Trade 103: 80 + 0 + -3 = 77
      // Total = -156 + 77 = -79
      expect(res.tradesCount).toBe(2);
      expect(res.tradeTickets).toEqual([102, 103]);
      expect(res.closedPnl).toBe(-79);
    });

    it("returns zero when history is empty or has no trades after reset", () => {
      const resetMs = new Date("2026-10-16T21:00:00.000Z").getTime();
      const res = calculateClosedPnlSinceReset([], resetMs);
      expect(res.tradesCount).toBe(0);
      expect(res.closedPnl).toBe(0);
      expect(res.tradeTickets).toEqual([]);
    });
  });
});
