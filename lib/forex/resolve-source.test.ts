import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FOREX_DATA_SOURCES } from "./data-source";
import { resolveServerDataSource } from "./resolve-source";

describe("resolveServerDataSource", () => {
  it("resolves to a valid forex data source", () => {
    const source = resolveServerDataSource();
    assert.ok(FOREX_DATA_SOURCES.includes(source));
  });

  it("falls back to the default (gate) when prefs are unset/unreadable", () => {
    // Gate is currently the only source, so the resolver is deterministic
    // regardless of whether the SQLite pref exists.
    assert.equal(resolveServerDataSource(), "gate");
  });
});
