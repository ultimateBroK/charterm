import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isForexHoliday,
  isMarketClosed,
  isWeekend,
  marketClosedReason,
} from "./holiday-utils";

// Fixed UTC dates for determinism.
const SATURDAY = new Date("2026-08-01T12:00:00.000Z"); // Sat
const SUNDAY = new Date("2026-08-02T12:00:00.000Z"); // Sun
const WEEKDAY = new Date("2026-08-04T12:00:00.000Z"); // Tue (no holiday)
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
    assert.match(r!, /Holiday \(2026-12-25\)/);
  });
  it("Sunday reason", () => {
    assert.equal(marketClosedReason(SUNDAY), "Sunday — market closed");
  });
  it("Saturday reason", () => {
    assert.equal(marketClosedReason(SATURDAY), "Saturday — market closed");
  });
  it("returns null when market is open", () => {
    assert.equal(marketClosedReason(WEEKDAY), null);
  });
});
