import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  SILVER_BULLET_WINDOWS,
  activeSilverBullets,
  analyzeSilverBullets,
  nyMinuteOfDay,
} from "./silver-bullet";

describe("silver bullet", () => {
  it("has three ICT windows", () => {
    assert.equal(SILVER_BULLET_WINDOWS.length, 3);
  });

  it("nyMinuteOfDay returns 0-1439", () => {
    const m = nyMinuteOfDay(Date.UTC(2026, 6, 15, 14, 30, 0));
    assert.ok(m >= 0 && m < 24 * 60);
  });

  it("activeSilverBullets is array", () => {
    // 10:30 ET ≈ 14:30 UTC in summer (EDT UTC-4)
    const at = Date.UTC(2026, 6, 15, 14, 30, 0);
    const active = activeSilverBullets(at);
    assert.ok(Array.isArray(active));
  });

  it("analyzeSilverBullets aggregates bars", () => {
    const bars: any[] = [];
    // 10:00-11:00 ET July 15 2026 = 14:00-15:00 UTC (EDT)
    for (let m = 0; m < 60; m += 5) {
      bars.push({
        timestamp: Date.UTC(2026, 6, 15, 14, m, 0),
        open: 1.1,
        high: 1.105,
        low: 1.095,
        close: 1.102,
      });
    }
    const a = analyzeSilverBullets(bars, {
      decimals: 5,
      now: Date.UTC(2026, 6, 15, 14, 30, 0),
    });
    assert.ok(a.windows.length === 3);
    const nyAm = a.windows.find((w) => w.id === "ny_am_sb");
    assert.ok(nyAm);
    assert.ok((nyAm!.bars ?? 0) > 0);
  });
});
