import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { currenciesForSymbol, mapCountryToCurrency } from "./map-currency";
import { filterCalendarEvents } from "./ff-client";
import { normalizeImpact, type CalendarEvent } from "./schema";

describe("mapCountryToCurrency", () => {
  it("maps common codes", () => {
    assert.equal(mapCountryToCurrency("USD"), "USD");
    assert.equal(mapCountryToCurrency("eur"), "EUR");
  });

  it("maps FXEmpire country slugs", () => {
    assert.equal(mapCountryToCurrency("united-states"), "USD");
    assert.equal(mapCountryToCurrency("euro-area"), "EUR");
    assert.equal(mapCountryToCurrency("united-kingdom"), "GBP");
    assert.equal(mapCountryToCurrency("new-zealand"), "NZD");
    assert.equal(mapCountryToCurrency("germany"), "EUR");
  });
});

describe("currenciesForSymbol", () => {
  it("splits pair", () => {
    assert.deepEqual(currenciesForSymbol("EURUSD"), ["EUR", "USD"]);
    assert.deepEqual(currenciesForSymbol("XAUUSD"), ["USD"]);
  });
});

describe("normalizeImpact + filter", () => {
  const events: CalendarEvent[] = [
    {
      title: "CPI",
      currency: "USD",
      at: "2026-07-20T12:30:00.000Z",
      impact: "high",
      forecast: "0.2%",
    },
    {
      title: "Retail",
      currency: "EUR",
      at: "2026-07-21T09:00:00.000Z",
      impact: "medium",
    },
    {
      title: "Minor",
      currency: "USD",
      at: "2026-07-22T10:00:00.000Z",
      impact: "low",
    },
  ];

  it("normalizes impact strings", () => {
    assert.equal(normalizeImpact("High"), "high");
    assert.equal(normalizeImpact("Holiday"), "holiday");
  });

  it("filters by currency and minImpact", () => {
    const filtered = filterCalendarEvents(events, {
      currencies: ["USD"],
      minImpact: "high",
    });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0]!.title, "CPI");
  });

  it("toDate date-only includes end of UTC day", () => {
    const filtered = filterCalendarEvents(events, {
      to: "2026-07-20",
    });
    // CPI is 2026-07-20T12:30Z — must be kept (not cut at 00:00Z)
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0]!.title, "CPI");
  });

  it("fromDate date-only starts at UTC midnight", () => {
    const filtered = filterCalendarEvents(events, {
      from: "2026-07-21",
      to: "2026-07-21",
    });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0]!.title, "Retail");
  });
});
