import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getMarketStatusInfo,
  isForexHoliday,
  isMarketClosed,
  isWeekend,
  marketClosedReason,
} from "./holiday-utils";

// Fixed UTC dates for determinism.
const SATURDAY = new Date("2026-08-01T12:00:00.000Z"); // Sat
const SUNDAY = new Date("2026-08-02T12:00:00.000Z"); // Sun
const WEEKDAY = new Date("2026-08-04T12:00:00.000Z"); // Tue (no holiday)
const FRIDAY_BEFORE_CLOSE = new Date("2026-08-07T14:00:00.000Z"); // Fri 10:00 AM NY (before 17:00 close)
const HOLIDAY = new Date("2026-12-25T09:00:00.000Z"); // Christmas
const HOLIDAY_ON_WEEKDAY = new Date("2026-01-01T09:00:00.000Z"); // New Year (Thu)

describe("isWeekend", () => {
  it("detects Saturday and Sunday", () => {
    assert.equal(isWeekend(SATURDAY), true);
    assert.equal(isWeekend(SUNDAY), true);
  });
  it("returns false on a weekday", () => {
    assert.equal(isWeekend(WEEKDAY), false);
  });
});

describe("isForexHoliday", () => {
  it("recognizes a known holiday date", () => {
    assert.equal(isForexHoliday(HOLIDAY), true);
    assert.equal(isForexHoliday(HOLIDAY_ON_WEEKDAY), true);
  });
  it("returns false for a regular weekday", () => {
    assert.equal(isForexHoliday(WEEKDAY), false);
  });
});

describe("isMarketClosed", () => {
  it("closed on weekend", () => {
    assert.equal(isMarketClosed(SATURDAY), true);
  });
  it("closed on holiday", () => {
    assert.equal(isMarketClosed(HOLIDAY_ON_WEEKDAY), true);
  });
  it("open on plain weekday", () => {
    assert.equal(isMarketClosed(WEEKDAY), false);
  });
});

describe("marketClosedReason", () => {
  it("prioritizes holiday reason", () => {
    const r = marketClosedReason(HOLIDAY);
    assert.ok(r);
    assert.match(r!, /2026-12-25/);
  });
  it("Sunday reason", () => {
    const r = marketClosedReason(SUNDAY, "en");
    assert.ok(r && r.includes("Sunday"));
  });
  it("Saturday reason", () => {
    const r = marketClosedReason(SATURDAY, "en");
    assert.ok(r && r.includes("Saturday"));
  });
  it("returns null when market is open", () => {
    assert.equal(marketClosedReason(WEEKDAY), null);
  });
});

describe("getMarketStatusInfo", () => {
  it("correctly identifies Saturday weekend closed", () => {
    const info = getMarketStatusInfo(SATURDAY);
    assert.equal(info.isWeekendClosed, true);
    assert.equal(info.isMarketClosed, true);
    assert.equal(info.dayOfWeekVN, "Thứ Bảy");
    assert.match(info.statusLabel, /NGHỈ CUỐI TUẦN/);
    assert.match(info.summaryPromptText, /Thứ Bảy/);
    assert.match(info.summaryPromptText, /TUYỆT ĐỐI KHÔNG/);
  });

  it("correctly identifies Sunday weekend closed", () => {
    const info = getMarketStatusInfo(SUNDAY);
    assert.equal(info.isWeekendClosed, true);
    assert.equal(info.isMarketClosed, true);
    assert.equal(info.dayOfWeekVN, "Chủ Nhật");
    assert.match(info.statusLabel, /NGHỈ CUỐI TUẦN/);
  });

  it("correctly identifies Friday before close", () => {
    const info = getMarketStatusInfo(FRIDAY_BEFORE_CLOSE);
    assert.equal(info.isWeekendClosed, false);
    assert.equal(info.isFridayClosingSoon, true);
    assert.match(info.statusLabel, /SẮP ĐÓNG CỬA TUẦN/);
  });

  it("correctly identifies holiday closed", () => {
    const info = getMarketStatusInfo(HOLIDAY);
    assert.equal(info.isHolidayClosed, true);
    assert.equal(info.isMarketClosed, true);
    assert.match(info.statusLabel, /NGHỈ LỄ/);
  });

  it("correctly identifies normal open weekday", () => {
    const info = getMarketStatusInfo(WEEKDAY);
    assert.equal(info.isMarketClosed, false);
    assert.equal(info.isWeekendClosed, false);
    assert.equal(info.dayOfWeekVN, "Thứ Ba");
    assert.match(info.statusLabel, /MỞ CỬA GIAO DỊCH BÌNH THƯỜNG/);
  });
});

describe("symbol-aware overloads", () => {
  it("treats Crypto (BTCUSD) as open on Saturday while traditional markets are closed", () => {
    assert.equal(isMarketClosed(SATURDAY, "BTCUSD"), false);
    assert.equal(marketClosedReason(SATURDAY, "vi", "BTCUSD"), null);
    assert.equal(isMarketClosed(SATURDAY, "XAUUSD"), true);
    assert.ok(marketClosedReason(SATURDAY, "vi", "XAUUSD") != null);
  });

  it("returns open status in getMarketStatusInfo for BTCUSD on weekends", () => {
    const info = getMarketStatusInfo(SATURDAY, "BTCUSD");
    assert.equal(info.isMarketClosed, false);
    assert.equal(info.isWeekendClosed, false);
    assert.match(info.statusLabel, /MỞ CỬA GIAO DỊCH BÌNH THƯỜNG/);
  });

  it("treats Thanksgiving 2026-11-26 morning VN as open with regional holiday notice", () => {
    const thanksgivingMorning = new Date("2026-11-26T06:31:00.000Z");
    const info = getMarketStatusInfo(thanksgivingMorning, "XAUUSD");
    assert.equal(info.isMarketClosed, false);
    assert.equal(info.isHolidayClosed, false);
    assert.equal(info.isHolidayNotice, true);
    assert.match(info.holidayName ?? "", /Thanksgiving/);
  });
});

