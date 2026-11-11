import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cacheSet } from "../cache";
import type { CalendarEvent } from "./schema";
import {
  describeScraperFailure,
  FF_SCRAPLING_CACHE_KEY as CACHE_KEY,
  fetchForexFactoryScrapling,
} from "./ff-scrapling";

// Past-dated with `actual` set → never counts as a "pending release".
const events: CalendarEvent[] = [
  {
    title: "ISM Manufacturing PMI",
    currency: "USD",
    at: "2020-01-06T15:00:00.000Z",
    impact: "high",
    actual: "47.2",
    forecast: "49.0",
    previous: "48.1",
  },
];

describe("fetchForexFactoryScrapling (cache-hit path)", () => {
  it("returns the cached result without spawning the scraper", async () => {
    cacheSet(
      CACHE_KEY,
      {
        source: "forexfactory",
        fetchedAt: "2020-01-06T00:00:00.000Z",
        cached: false,
        from: events[0]!.at,
        to: events[0]!.at,
        events,
        totalRaw: 1,
      },
      60_000,
    );

    const r = await fetchForexFactoryScrapling();
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.source, "forexfactory");
    assert.equal(r.cached, true);
    assert.equal(r.events.length, 1);
    assert.equal(r.events[0]!.title, "ISM Manufacturing PMI");
  });
});

describe("describeScraperFailure", () => {
  it("reports a timeout when the process was killed", () => {
    assert.match(describeScraperFailure({ killed: true }), /timed out/);
  });

  it("prefers the script's JSON error from stdout", () => {
    assert.equal(
      describeScraperFailure({ stdout: '{"error":"Forex Factory HTTP 403"}' }),
      "Forex Factory HTTP 403",
    );
  });

  it("falls back to the first line of the message, ignoring log noise", () => {
    assert.equal(
      describeScraperFailure({ message: "Command failed: x\nWARNING: y" }),
      "Command failed: x",
    );
  });
});
