import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseCalendarScope, DESK_MAJOR_CURRENCIES } from "./calendar";

describe("parseCalendarScope", () => {
  it("accepts each known scope (case-insensitive, trimmed)", () => {
    assert.equal(parseCalendarScope("week"), "week");
    assert.equal(parseCalendarScope("TODAY"), "today");
    assert.equal(parseCalendarScope(" tomorrow "), "tomorrow");
    assert.equal(parseCalendarScope("next_24h"), "next_24h");
    assert.equal(parseCalendarScope("upcoming_high"), "upcoming_high");
  });

  it("defaults to next_24h for empty or unknown input", () => {
    assert.equal(parseCalendarScope(undefined), "next_24h");
    assert.equal(parseCalendarScope(null), "next_24h");
    assert.equal(parseCalendarScope("garbage"), "next_24h");
  });
});

describe("DESK_MAJOR_CURRENCIES", () => {
  it("contains the G7 majors plus CHF and CNY", () => {
    for (const ccy of ["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF", "CNY"]) {
      assert.ok(DESK_MAJOR_CURRENCIES.includes(ccy as (typeof DESK_MAJOR_CURRENCIES)[number]));
    }
    assert.equal(DESK_MAJOR_CURRENCIES.length, 9);
  });
});
