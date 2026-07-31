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
});
