import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";

import { kvGet, kvRemove, kvSet } from "@/lib/db/sqlite";
import {
  WATCHLIST_PREF_KEY,
  DATA_SOURCE_PREF_KEY,
  getWatchlistPrefs,
  setWatchlistPrefs,
  clearWatchlistPrefs,
  getDataSourcePrefs,
  setDataSourcePrefs,
  getDeskPrefs,
} from "./prefs";
import { DEFAULT_WATCHLIST } from "./defaults";

// prefs.ts persists to the SQLite kv store. Back up the real keys so this test
// never leaves stray/altered production preferences behind.
let origWatch: string | null = null;
let origDs: string | null = null;

before(() => {
  origWatch = kvGet(WATCHLIST_PREF_KEY);
  origDs = kvGet(DATA_SOURCE_PREF_KEY);
  // Start from a clean slate so the "nothing stored" cases are deterministic.
  kvRemove(WATCHLIST_PREF_KEY);
  kvRemove(DATA_SOURCE_PREF_KEY);
});

after(() => {
  if (origWatch === null) kvRemove(WATCHLIST_PREF_KEY);
  else kvSet(WATCHLIST_PREF_KEY, origWatch);
  if (origDs === null) kvRemove(DATA_SOURCE_PREF_KEY);
  else kvSet(DATA_SOURCE_PREF_KEY, origDs);
});

afterEach(() => {
  kvRemove(WATCHLIST_PREF_KEY);
  kvRemove(DATA_SOURCE_PREF_KEY);
});

describe("watchlist prefs", () => {
  it("returns the default watchlist when nothing stored", () => {
    const prefs = getWatchlistPrefs();
    assert.deepEqual(prefs.symbols, [...DEFAULT_WATCHLIST]);
    assert.equal(prefs.updatedAt, new Date(0).toISOString());
  });

  it("round-trips normalized symbols through set/get", () => {
    const saved = setWatchlistPrefs(["eurusd", "gbpusd", "eurusd"]);
    assert.deepEqual(saved.symbols, ["EURUSD", "GBPUSD"]);
    assert.deepEqual(getWatchlistPrefs().symbols, ["EURUSD", "GBPUSD"]);
  });

  it("throws when symbols is not an array", () => {
    assert.throws(() => setWatchlistPrefs(null as unknown as string[]), /must be an array/);
  });

  it("falls back to default when stored symbols is not an array", () => {
    kvSet(WATCHLIST_PREF_KEY, JSON.stringify({ symbols: "nope", updatedAt: "x" }));
    assert.deepEqual(getWatchlistPrefs().symbols, [...DEFAULT_WATCHLIST]);
  });

  it("preserves a provided updatedAt timestamp", () => {
    kvSet(
      WATCHLIST_PREF_KEY,
      JSON.stringify({ symbols: ["EURUSD"], updatedAt: "2026-05-01T00:00:00.000Z" }),
    );
    assert.equal(getWatchlistPrefs().updatedAt, "2026-05-01T00:00:00.000Z");
  });

  it("falls back to default on corrupted JSON", () => {
    kvSet(WATCHLIST_PREF_KEY, "not json");
    assert.deepEqual(getWatchlistPrefs().symbols, [...DEFAULT_WATCHLIST]);
  });

  it("clearWatchlistPrefs removes the stored value", () => {
    setWatchlistPrefs(["EURUSD"]);
    clearWatchlistPrefs();
    assert.equal(kvGet(WATCHLIST_PREF_KEY), null);
  });
});

describe("data source prefs", () => {
  it("returns the default source when nothing stored", () => {
    const prefs = getDataSourcePrefs();
    assert.equal(prefs.dataSource, "gate");
    assert.equal(prefs.updatedAt, new Date(0).toISOString());
  });

  it("round-trips a valid data source", () => {
    const saved = setDataSourcePrefs("gate");
    assert.equal(saved.dataSource, "gate");
    assert.equal(getDataSourcePrefs().dataSource, "gate");
  });

  it("throws on an invalid data source", () => {
    assert.throws(
      () => setDataSourcePrefs("bogus" as unknown as "gate"),
      /Invalid dataSource/,
    );
  });

  it("falls back to default for an invalid stored source", () => {
    kvSet(DATA_SOURCE_PREF_KEY, JSON.stringify({ dataSource: "nope" }));
    assert.equal(getDataSourcePrefs().dataSource, "gate");
  });

  it("falls back to default on corrupted JSON", () => {
    kvSet(DATA_SOURCE_PREF_KEY, "{oops");
    assert.equal(getDataSourcePrefs().dataSource, "gate");
  });
});

describe("getDeskPrefs", () => {
  it("combines watchlist + data source and picks the latest updatedAt", () => {
    setWatchlistPrefs(["EURUSD", "XAUUSD"]);
    setDataSourcePrefs("gate");
    const prefs = getDeskPrefs();
    assert.deepEqual(prefs.symbols, ["EURUSD", "XAUUSD"]);
    assert.equal(prefs.dataSource, "gate");
    assert.ok(prefs.updatedAt > new Date(0).toISOString());
  });
});
