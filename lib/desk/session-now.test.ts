import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildSessionNow } from "./session-now";

describe("buildSessionNow", () => {
  it("computes minuteOfDay and echoes the provided instant", () => {
    const at = new Date("2026-01-05T13:30:00.000Z");
    const res = buildSessionNow(at);
    assert.equal(res.minuteOfDay, 13 * 60 + 30);
    assert.equal(res.nowUtc, at.toISOString());
    assert.equal(res.fetchedAt, at.toISOString());
  });

  it("returns session / killzone windows with the expected shape", () => {
    const res = buildSessionNow(new Date("2026-01-05T13:30:00.000Z"));
    assert.ok(Array.isArray(res.sessions));
    assert.ok(Array.isArray(res.killzones));
    for (const w of [...res.sessions, ...res.killzones]) {
      assert.equal(typeof w.id, "string");
      assert.equal(typeof w.label, "string");
      assert.ok(w.kind === "session" || w.kind === "killzone");
      assert.equal(typeof w.startMin, "number");
      assert.equal(typeof w.endMin, "number");
    }
  });

  it("returns a silver-bullet flag list with boolean active states", () => {
    const res = buildSessionNow(new Date("2026-01-05T13:30:00.000Z"));
    assert.ok(res.silverBullets.length > 0);
    for (const sb of res.silverBullets) {
      assert.equal(typeof sb.id, "string");
      assert.equal(typeof sb.active, "boolean");
    }
  });

  it("defaults to the current time when no argument is given", () => {
    const res = buildSessionNow();
    assert.equal(typeof res.nowUtc, "string");
    assert.ok(res.minuteOfDay >= 0 && res.minuteOfDay < 1440);
  });

  it("supports symbol parameter to evaluate closed status per asset", () => {
    const sat = new Date("2026-03-21T12:00:00.000Z");
    const btc = buildSessionNow(sat, "BTCUSD");
    assert.equal(btc.isClosed, false);
    assert.equal(btc.closedReason, null);

    const xau = buildSessionNow(sat, "XAUUSD");
    assert.equal(xau.isClosed, true);
    assert.ok(xau.closedReason != null);
  });

  it("keeps Spot Forex open with regional holidayNotice on Thanksgiving and closes on Christmas with reopenTimeVN", () => {
    const thanksgiving = new Date("2026-11-26T06:31:00.000Z"); // 13:31 VN, Tokyo active
    const res = buildSessionNow(thanksgiving);
    assert.equal(res.isClosed, false);
    assert.equal(res.marketStatus, "holiday_early_close");
    assert.ok(res.sessions.length > 0);
    assert.ok(res.holidayNotice?.includes("Lễ Tạ Ơn"));
    assert.ok(res.holidayNoticeEn?.includes("Thanksgiving"));

    const christmas = new Date("2026-12-25T09:00:00.000Z");
    const xmasRes = buildSessionNow(christmas);
    assert.equal(xmasRes.isClosed, true);
    assert.equal(xmasRes.marketStatus, "holiday_closed");
    assert.ok(xmasRes.closedReason?.includes("Nghỉ Lễ 2026-12-25"));
    assert.ok(xmasRes.closedReasonEn?.includes("Christmas Day"));
    assert.ok(xmasRes.reopenTimeVN != null);
  });
});
