import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  currenciesForPair,
  isNewsSuppressed,
  type NewsEventLite,
} from "./news-window";

const NOW = new Date("2026-08-17T10:00:00.000Z").getTime();

const EVENTS: NewsEventLite[] = [
  { title: "Nonfarm Payrolls", currency: "USD", impact: "high", at: new Date(NOW + 30 * 60_000).toISOString() },
  { title: "UK CPI", currency: "GBP", impact: "high", at: new Date(NOW + 90 * 60_000).toISOString() },
  { title: "Retail Sales", currency: "USD", impact: "medium", at: new Date(NOW + 20 * 60_000).toISOString() },
];

describe("currenciesForPair", () => {
  it("maps metals and indices to their dominant currency", () => {
    assert.deepEqual(currenciesForPair("XAUUSD"), ["USD"]);
    assert.deepEqual(currenciesForPair("XAUUSD.x"), ["USD"]);
    assert.deepEqual(currenciesForPair("US30"), ["USD"]);
    assert.deepEqual(currenciesForPair("NAS100"), ["USD"]);
    assert.deepEqual(currenciesForPair("GER40"), ["EUR"]);
    assert.deepEqual(currenciesForPair("JPN225"), ["JPY"]);
  });

  it("derives base/quote for FX pairs", () => {
    assert.deepEqual(currenciesForPair("EURUSD"), ["EUR", "USD"]);
    assert.deepEqual(currenciesForPair("GBPJPY"), ["GBP", "JPY"]);
  });
});

describe("isNewsSuppressed", () => {
  it("suppresses when a high-impact event for a pair currency is in-window", () => {
    const r = isNewsSuppressed(EVENTS, ["USD"], NOW, 45);
    assert.equal(r.suppressed, true);
    assert.equal(r.event?.title, "Nonfarm Payrolls");
    assert.equal(r.minutesTo, 30);
  });

  it("does not suppress events outside the window", () => {
    // GBP CPI is 90 min out — outside the 45 min window
    const r = isNewsSuppressed(EVENTS, ["GBP"], NOW, 45);
    assert.equal(r.suppressed, false);
  });

  it("ignores medium/low impact events", () => {
    // Retail Sales is USD + 20 min but only medium impact
    const r = isNewsSuppressed(EVENTS, ["USD"], NOW, 45);
    assert.equal(r.event?.title, "Nonfarm Payrolls"); // the high one wins
  });

  it("does not suppress when the event currency does not touch the pair", () => {
    const r = isNewsSuppressed(EVENTS, ["AUD"], NOW, 45);
    assert.equal(r.suppressed, false);
  });

  it("returns fail-open for empty events", () => {
    assert.equal(isNewsSuppressed([], ["USD"], NOW, 45).suppressed, false);
  });

  it("reports negative minutesTo for events that already passed", () => {
    const past = [
      { title: "FOMC", currency: "USD", impact: "high", at: new Date(NOW - 20 * 60_000).toISOString() },
    ];
    const r = isNewsSuppressed(past, ["USD"], NOW, 45);
    assert.equal(r.suppressed, true);
    assert.equal(r.minutesTo, -20);
  });
});
