import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  getSymbolProfile,
  isSymbolMarketClosed,
  isSymbolHardClosed,
  isCandleIntervalMarketClosed,
  isCandleIntervalHardClosed,
  getSymbolMarketStatus,
  getSymbolWeeklySchedule,
  getSymbolUpcomingHolidays,
  getSymbolMarketBreakBoxes,
} from "./market-schedule";

describe("Symbol Market Schedule Engine", () => {
  describe("getSymbolProfile", () => {
    it("classifies crypto pairs as continuous 24/7/365", () => {
      const btc = getSymbolProfile("BTCUSD");
      assert.equal(btc.assetClass, "crypto");
      assert.equal(btc.timezone, "UTC");

      const eth = getSymbolProfile("ethusd");
      assert.equal(eth.assetClass, "crypto");
    });

    it("classifies gold and silver under CME 23/5", () => {
      const xau = getSymbolProfile("XAUUSD");
      assert.equal(xau.assetClass, "metals");
      assert.equal(xau.timezone, "America/New_York");
      assert.match(xau.exchange, /CME/);

      const xag = getSymbolProfile("xagusd");
      assert.equal(xag.assetClass, "metals");
    });

    it("classifies major forex pairs under Interbank 24/5", () => {
      const eurusd = getSymbolProfile("EURUSD");
      assert.equal(eurusd.assetClass, "forex");
      assert.equal(eurusd.timezone, "America/New_York");

      const usdjpy = getSymbolProfile("USDJPY");
      assert.equal(usdjpy.assetClass, "forex");
    });

    it("classifies European indices (GER40, UK100) with their native exchanges", () => {
      const dax = getSymbolProfile("GER40");
      assert.equal(dax.assetClass, "indices_eu");
      assert.equal(dax.timezone, "Europe/Berlin");

      const ftse = getSymbolProfile("UK100");
      assert.equal(ftse.assetClass, "indices_eu");
      assert.equal(ftse.timezone, "Europe/London");
    });
  });

  describe("isSymbolMarketClosed", () => {
    // A Saturday: 2026-03-21 12:00 UTC
    const saturday = new Date("2026-03-21T12:00:00Z");
    // A Sunday afternoon (15:00 UTC = 11:00 AM NY)
    const sundayMorningNY = new Date("2026-03-22T15:00:00Z");
    // Wednesday 17:30 NY time: During EDT (UTC-4), 17:30 EDT = 21:30 UTC
    // 2026-03-18 is Wednesday. 21:30 UTC is 17:30 EDT.
    const wednesday1730NY = new Date("2026-03-18T21:30:00Z");
    // Wednesday 14:00 NY time (18:00 UTC): Normal trading session
    const wednesday1400NY = new Date("2026-03-18T18:00:00Z");

    it("keeps Crypto (BTCUSD, ETHUSD) open on Saturday, Sunday, and holidays", () => {
      const btcSat = isSymbolMarketClosed("BTCUSD", saturday);
      assert.equal(btcSat.isClosed, false);
      assert.equal(btcSat.status, "open");

      const ethSun = isSymbolMarketClosed("ETHUSD", sundayMorningNY);
      assert.equal(ethSun.isClosed, false);
      assert.equal(ethSun.status, "open");

      // Good Friday 2026-04-03
      const btcHoliday = isSymbolMarketClosed("BTCUSD", new Date("2026-04-03T15:00:00Z"));
      assert.equal(btcHoliday.isClosed, false);
      assert.equal(btcHoliday.status, "open");
    });

    it("closes Metals (XAUUSD) during weekend", () => {
      const xauSat = isSymbolMarketClosed("XAUUSD", saturday);
      assert.equal(xauSat.isClosed, true);
      assert.equal(xauSat.status, "weekend_closed");
      assert.ok(xauSat.reason?.includes("Thứ Bảy") || xauSat.reason?.includes("nghỉ cuối tuần"));

      const xauSun = isSymbolMarketClosed("XAUUSD", sundayMorningNY);
      assert.equal(xauSun.isClosed, true);
      assert.equal(xauSun.status, "weekend_closed");
    });

    it("triggers Metals (XAUUSD) daily maintenance break at 17:30 NY Mon-Thu", () => {
      const xauBreak = isSymbolMarketClosed("XAUUSD", wednesday1730NY);
      assert.equal(xauBreak.isClosed, true);
      assert.equal(xauBreak.status, "daily_break");
      assert.match(xauBreak.reason ?? "", /bảo trì/i);

      // Normal trading time on Wednesday
      const xauOpen = isSymbolMarketClosed("XAUUSD", wednesday1400NY);
      assert.equal(xauOpen.isClosed, false);
      assert.equal(xauOpen.status, "open");
    });

    it("keeps Forex (EURUSD) open at 17:30 NY (no daily break for forex)", () => {
      const eurusdWed = isSymbolMarketClosed("EURUSD", wednesday1730NY);
      assert.equal(eurusdWed.isClosed, false);
      assert.equal(eurusdWed.status, "open");

      const eurusdSat = isSymbolMarketClosed("EURUSD", saturday);
      assert.equal(eurusdSat.isClosed, true);
      assert.equal(eurusdSat.status, "weekend_closed");
    });

    it("handles CME holidays for Metals (Good Friday full closure & Thanksgiving early close)", () => {
      const goodFriday = new Date("2026-04-03T15:00:00Z");
      const xauHol = isSymbolMarketClosed("XAUUSD", goodFriday);
      assert.equal(xauHol.isClosed, true);
      assert.equal(xauHol.status, "holiday_closed");
      assert.match(xauHol.reason ?? "", /Thứ Sáu Tốt Lành|Good Friday/i);

      // Thanksgiving 2026-11-26 06:31 UTC = 13:31 VN = 01:31 EST -> OPEN with early-close notice
      const thanksMorning = new Date("2026-11-26T06:31:00Z");
      const xauThanksMorning = isSymbolMarketClosed("XAUUSD", thanksMorning);
      assert.equal(xauThanksMorning.isClosed, false);
      assert.equal(xauThanksMorning.status, "holiday_early_close");

      // Thanksgiving 2026-11-26 20:00 UTC = 15:00 EST -> CLOSED during 14:30-18:00 EST halt
      const thanksHalt = new Date("2026-11-26T20:00:00Z");
      const xauThanksHalt = isSymbolMarketClosed("XAUUSD", thanksHalt);
      assert.equal(xauThanksHalt.isClosed, true);
      assert.equal(xauThanksHalt.status, "holiday_closed");

      // Thanksgiving 2026-11-26 23:15 UTC = 18:15 EST -> REOPENED
      const thanksReopen = new Date("2026-11-26T23:15:00Z");
      const xauThanksReopen = isSymbolMarketClosed("XAUUSD", thanksReopen);
      assert.equal(xauThanksReopen.isClosed, false);
      assert.equal(xauThanksReopen.status, "open");

      // Spot Forex stays open on Thanksgiving with regional thin-liquidity status
      const eurThanks = isSymbolMarketClosed("EURUSD", thanksMorning);
      assert.equal(eurThanks.isClosed, false);
      assert.equal(eurThanks.status, "holiday_early_close");
    });

    it("keeps Metals (XAUUSD) open until 14:45 NY on Day After Thanksgiving and treats holiday_closed as not hard-closed", () => {
      // 2026-11-27 19:10 UTC = 14:10 EST = 2026-11-28 02:10 VN -> OPEN (early close at 14:45 NY / 02:45 VN)
      const blackFriOpen = new Date("2026-11-27T19:10:00Z");
      const sOpen = getSymbolMarketStatus("XAUUSD", blackFriOpen, "en");
      assert.equal(sOpen.isClosed, false);
      assert.equal(sOpen.status, "holiday_early_close");
      assert.equal(sOpen.countdown?.type, "close");
      assert.equal(sOpen.countdown?.timeVN, "2026-11-28 02:45 (UTC+7)");

      // 2026-11-27 19:45 UTC = 14:45 EST -> holiday_closed, but NOT hard-closed
      const blackFriHalt = new Date("2026-11-27T19:45:00Z");
      const sHalt = isSymbolMarketClosed("XAUUSD", blackFriHalt);
      assert.equal(sHalt.isClosed, true);
      assert.equal(sHalt.status, "holiday_closed");
      assert.equal(isSymbolHardClosed("XAUUSD", blackFriHalt), false);
      assert.equal(isCandleIntervalHardClosed("XAUUSD", blackFriHalt.getTime(), 3600_000), false);

      // Good Friday is also holiday_closed, not hard-closed
      const goodFriday = new Date("2026-04-03T15:00:00Z");
      assert.equal(isSymbolHardClosed("XAUUSD", goodFriday), false);
      assert.equal(isCandleIntervalHardClosed("XAUUSD", goodFriday.getTime(), 3600_000), false);

      // Weekend and daily break ARE hard-closed
      assert.equal(isSymbolHardClosed("XAUUSD", saturday), true);
      assert.equal(isCandleIntervalHardClosed("XAUUSD", saturday.getTime(), 3600_000), true);
      assert.equal(isSymbolHardClosed("XAUUSD", wednesday1730NY), true);
      assert.equal(isCandleIntervalHardClosed("XAUUSD", Date.parse("2026-11-09T22:00:00.000Z"), 3600_000), true);
    });
  });

  describe("isCandleIntervalMarketClosed", () => {
    it("keeps H4 and H2 bars spanning daily reopen (22:00 UTC EST) even though barStart is in 17:00-18:00 NY break", () => {
      // Monday 2026-11-09 22:00 UTC = 17:00 EST (daily break 17:00-18:00 NY, reopens 23:00 UTC)
      const monH4Start = Date.parse("2026-11-09T22:00:00.000Z");
      assert.equal(isSymbolMarketClosed("XAUUSD", monH4Start).isClosed, true);
      assert.equal(isCandleIntervalMarketClosed("XAUUSD", monH4Start, 4 * 3600_000), false);
      assert.equal(isCandleIntervalMarketClosed("XAUUSD", monH4Start, 2 * 3600_000), false);
      // H1 22:00-23:00 UTC is entirely inside the daily maintenance break
      assert.equal(isCandleIntervalMarketClosed("XAUUSD", monH4Start, 3600_000), true);
    });

    it("drops Friday 22:00 UTC H4 bar when entire 4h span is weekend closed", () => {
      const friH4Start = Date.parse("2026-11-13T22:00:00.000Z");
      assert.equal(isCandleIntervalMarketClosed("XAUUSD", friH4Start, 4 * 3600_000), true);
    });
  });

  describe("getSymbolMarketStatus", () => {
    it("returns comprehensive status and countdown detail", () => {
      const saturday = new Date("2026-03-21T12:00:00Z");
      const status = getSymbolMarketStatus("XAUUSD", saturday, "vi");
      assert.equal(status.isClosed, true);
      assert.equal(status.status, "weekend_closed");
      assert.ok(status.countdown != null);
      assert.equal(status.countdown.type, "reopen");
      assert.match(status.countdown.formattedVi, /Mở cửa trở lại sau/);
    });

    it("returns null countdown for continuous crypto", () => {
      const saturday = new Date("2026-03-21T12:00:00Z");
      const status = getSymbolMarketStatus("BTCUSD", saturday, "en");
      assert.equal(status.isClosed, false);
      assert.equal(status.status, "open");
      assert.equal(status.countdown, null);
    });

    it("computes accurate early-close and same-day reopen countdowns on Thanksgiving", () => {
      const morning = new Date("2026-11-26T06:31:00Z"); // 01:31 EST
      const sOpen = getSymbolMarketStatus("XAUUSD", morning, "en");
      assert.equal(sOpen.isClosed, false);
      assert.equal(sOpen.status, "holiday_early_close");
      assert.equal(sOpen.countdown?.type, "close");
      assert.equal(sOpen.countdown?.timeVN, "2026-11-27 02:30 (UTC+7)");

      const halt = new Date("2026-11-26T20:00:00Z"); // 15:00 EST
      const sHalt = getSymbolMarketStatus("XAUUSD", halt, "en");
      assert.equal(sHalt.isClosed, true);
      assert.equal(sHalt.status, "holiday_closed");
      assert.equal(sHalt.countdown?.type, "reopen");
      assert.equal(sHalt.countdown?.timeVN, "2026-11-27 06:00 (UTC+7)");
    });

    it("keeps New Year's Day eve rollover closed until Monday open instead of counting down 8 minutes", () => {
      // 2026-12-31 22:52 UTC = 2026-12-31 17:52 EST = 2027-01-01 05:52 VN
      const nyeRollover = new Date("2026-12-31T22:52:44Z");
      const xau = getSymbolMarketStatus("XAUUSD", nyeRollover, "vi");
      assert.equal(xau.isClosed, true);
      assert.equal(xau.status, "holiday_closed");
      assert.equal(xau.countdown?.timeVN, "2027-01-04 06:00 (UTC+7)");
      assert.match(xau.countdown?.formattedVi ?? "", /3 ngày/);

      const eur = getSymbolMarketStatus("EURUSD", nyeRollover, "vi");
      assert.equal(eur.isClosed, true);
      assert.equal(eur.status, "holiday_closed");
      assert.equal(eur.countdown?.timeVN, "2027-01-04 05:00 (UTC+7)");
    });
  });

  describe("getSymbolWeeklySchedule", () => {
    it("generates 7 days where every day sums exactly to 1440 minutes", { timeout: 15000 }, () => {
      const timezones = ["utc7", "utc", "exchange"] as const;
      const symbols = ["XAUUSD", "BTCUSD", "EURUSD", "GER40"];

      for (const sym of symbols) {
        for (const tz of timezones) {
          const days = getSymbolWeeklySchedule(sym, tz);
          assert.equal(days.length, 7, `Expected 7 days for ${sym} in ${tz}`);

          for (const day of days) {
            let totalMin = 0;
            for (const seg of day.segments) {
              assert.ok(seg.endMin > seg.startMin, `Segment bounds invalid: ${seg.startMin} - ${seg.endMin}`);
              totalMin += seg.endMin - seg.startMin;
            }
            assert.equal(
              totalMin,
              1440,
              `Total minutes on ${day.dayNameEn} for ${sym} in ${tz} should equal 1440, got ${totalMin}`,
            );
          }
        }
      }
    });

    it("verifies Crypto (BTCUSD) has 100% open segments across all 7 days", () => {
      const days = getSymbolWeeklySchedule("BTCUSD", "utc7");
      for (const day of days) {
        assert.equal(day.segments.length, 1);
        assert.equal(day.segments[0].status, "open");
        assert.equal(day.segments[0].startMin, 0);
        assert.equal(day.segments[0].endMin, 1440);
      }
    });

    it("verifies Metals (XAUUSD) has daily_break and weekend_closed segments", () => {
      const days = getSymbolWeeklySchedule("XAUUSD", "exchange");
      // On Monday in NY (exchange), there should be daily_break
      const monday = days.find((d) => d.dayOfWeek === 1);
      assert.ok(monday != null);
      const hasBreak = monday.segments.some((s) => s.status === "daily_break");
      assert.ok(hasBreak, "Monday should contain daily_break for XAUUSD in NY time");

      // Saturday in NY is all weekend_closed
      const saturday = days.find((d) => d.dayOfWeek === 6);
      assert.ok(saturday != null);
      assert.equal(saturday.segments.length, 1);
      assert.equal(saturday.segments[0].status, "weekend_closed");
    });

    it("reflects the real current week, DST offset, and holidays in UTC+7", () => {
      // 2026-12-31 23:09 UTC = 2027-01-01 06:09 UTC+7 (Fri, US EST = UTC-5)
      const now = new Date("2026-12-31T23:09:00Z");
      const days = getSymbolWeeklySchedule("XAUUSD", "utc7", now);
      assert.equal(days[0].date, "2026-12-28"); // Mon
      assert.equal(days[4].date, "2027-01-01"); // Fri
      assert.equal(days[4].isToday, true);
      assert.equal(days[6].date, "2027-01-03"); // Sun

      // Mon opens at 06:00 VN (not 05:00 EDT)
      assert.equal(days[0].segments[0].status, "weekend_closed");
      assert.equal(days[0].segments[0].endMin, 360);

      // Tue daily break is 05:00-06:00 VN (not 04:00-05:00 EDT)
      const tueBreak = days[1].segments.find((s) => s.status === "daily_break");
      assert.ok(tueBreak != null);
      assert.equal(tueBreak.startMin, 300);
      assert.equal(tueBreak.endMin, 360);

      // Fri 2027-01-01 is holiday_closed from 05:00 to 24:00 VN
      const friHoliday = days[4].segments.find((s) => s.status === "holiday_closed");
      assert.ok(friHoliday != null);
      assert.equal(friHoliday.startMin, 300);
      assert.equal(friHoliday.endMin, 1440);

      // Sat 2027-01-02 finishes holiday until 05:00 VN, then weekend_closed
      assert.equal(days[5].segments[0].status, "holiday_closed");
      assert.equal(days[5].segments[0].endMin, 300);
      assert.equal(days[5].segments[1].status, "weekend_closed");
      assert.equal(days[5].segments[1].endMin, 1440);
    });
  });

  describe("getSymbolUpcomingHolidays", () => {
    it("returns upcoming holidays sorted by date for CME", () => {
      const ref = new Date("2026-03-01T00:00:00Z");
      const holidays = getSymbolUpcomingHolidays("XAUUSD", 5, ref);
      assert.ok(holidays.length > 0);
      assert.equal(holidays[0].date, "2026-04-03"); // Good Friday
      assert.equal(holidays[0].nameVi, "Thứ Sáu Tốt Lành");
      assert.ok(holidays[0].daysAway > 0);
    });

    it("returns empty array for Crypto", () => {
      const holidays = getSymbolUpcomingHolidays("BTCUSD");
      assert.deepEqual(holidays, []);
    });
  });

  describe("getSymbolMarketBreakBoxes", () => {
    it("returns non-empty weekend break boxes for XAUUSD across a 10-day span", () => {
      // 2026-03-16 (Mon) to 2026-03-26 (Thu)
      const startSec = Math.floor(new Date("2026-03-16T00:00:00Z").getTime() / 1000);
      const endSec = Math.floor(new Date("2026-03-26T00:00:00Z").getTime() / 1000);

      const boxes = getSymbolMarketBreakBoxes({
        symbol: "XAUUSD",
        startTimeSec: startSec,
        endTimeSec: endSec,
        locale: "vi",
      });

      assert.ok(boxes.length > 0);
      const weekendBox = boxes.find((b) => b.sessionTag === "Weekend Break");
      assert.ok(weekendBox != null);
      assert.equal(weekendBox.kind, "session");
      assert.equal(weekendBox.subKind, "weekend_separator");
      assert.equal(weekendBox.isSeparator, true);
      assert.equal(weekendBox.label, "Nghỉ Cuối Tuần");
    });

    it("returns empty array for Crypto (BTCUSD)", () => {
      const startSec = Math.floor(new Date("2026-03-16T00:00:00Z").getTime() / 1000);
      const endSec = Math.floor(new Date("2026-03-26T00:00:00Z").getTime() / 1000);

      const boxes = getSymbolMarketBreakBoxes({
        symbol: "BTCUSD",
        startTimeSec: startSec,
        endTimeSec: endSec,
      });

      assert.deepEqual(boxes, []);
    });

    it("returns empty array for macro timeframes (W1, MN1, w1, mn)", () => {
      const startSec = Math.floor(new Date("2026-03-16T00:00:00Z").getTime() / 1000);
      const endSec = Math.floor(new Date("2026-03-26T00:00:00Z").getTime() / 1000);

      const w1Boxes = getSymbolMarketBreakBoxes({
        symbol: "XAUUSD",
        startTimeSec: startSec,
        endTimeSec: endSec,
        timeframe: "W1",
      });
      assert.deepEqual(w1Boxes, []);

      const mnBoxes = getSymbolMarketBreakBoxes({
        symbol: "XAUUSD",
        startTimeSec: startSec,
        endTimeSec: endSec,
        timeframe: "mn",
      });
      assert.deepEqual(mnBoxes, []);
    });

    it("returns weekend break boxes for intraday timeframes (m5, h1)", () => {
      const startSec = Math.floor(new Date("2026-03-16T00:00:00Z").getTime() / 1000);
      const endSec = Math.floor(new Date("2026-03-26T00:00:00Z").getTime() / 1000);

      const m5Boxes = getSymbolMarketBreakBoxes({
        symbol: "XAUUSD",
        startTimeSec: startSec,
        endTimeSec: endSec,
        timeframe: "m5",
      });
      assert.ok(m5Boxes.length > 0);
      assert.equal(m5Boxes[0].subKind, "weekend_separator");
    });

    it("treats propr / propr-ws perp sources as continuous 24/7 with zero closures or breaks", () => {
      const saturday = new Date("2026-04-04T15:00:00Z");
      const wedBreak = new Date("2026-04-08T21:30:00Z"); // 17:30 NY
      const goodFriday = new Date("2026-04-03T15:00:00Z");

      assert.equal(isSymbolMarketClosed("XAUUSD", saturday, "gate").isClosed, true);
      assert.equal(isSymbolMarketClosed("XAUUSD", saturday, "propr").isClosed, false);
      assert.equal(isSymbolMarketClosed("XAUUSD", saturday, "propr-ws").isClosed, false);
      assert.equal(isSymbolMarketClosed("XAUUSD", wedBreak, "propr").isClosed, false);
      assert.equal(isSymbolMarketClosed("XAUUSD", goodFriday, "propr").isClosed, false);

      const status = getSymbolMarketStatus("XAUUSD", saturday, "en", "propr");
      assert.equal(status.isClosed, false);
      assert.equal(status.status, "open");
      assert.equal(status.countdown, null);

      const profile = getSymbolProfile("XAUUSD", "propr");
      assert.equal(profile.isContinuous247, true);
      assert.equal(profile.timezone, "UTC");

      assert.deepEqual(getSymbolUpcomingHolidays("XAUUSD", 5, saturday, "propr"), []);

      const weekly = getSymbolWeeklySchedule("XAUUSD", "utc7", saturday, "propr");
      assert.equal(weekly.length, 7);
      for (const day of weekly) {
        assert.equal(day.segments.length, 1);
        assert.equal(day.segments[0].status, "open");
      }

      const startSec = Math.floor(new Date("2026-03-16T00:00:00Z").getTime() / 1000);
      const endSec = Math.floor(new Date("2026-03-26T00:00:00Z").getTime() / 1000);
      assert.deepEqual(
        getSymbolMarketBreakBoxes({
          symbol: "XAUUSD",
          startTimeSec: startSec,
          endTimeSec: endSec,
          timeframe: "m5",
          source: "propr",
        }),
        [],
      );
    });
  });
});
