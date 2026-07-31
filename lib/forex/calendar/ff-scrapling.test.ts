import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cacheSet } from "../cache";
import type { CalendarEvent } from "./schema";
import { fetchForexFactoryScrapling } from "./ff-scrapling";

const CACHE_KEY = "ff_scrapling_calendar_week_v1";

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
