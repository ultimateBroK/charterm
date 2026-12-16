import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";

import {
  CALENDAR_FILTER_STORAGE_KEY,
  CALENDAR_FILTER_CHANGED_EVENT,
  loadCalendarFilterState,
  saveCalendarFilterState,
  type CalendarFilterState,
} from "./calendar-timeline";

describe("calendar filter persistence", () => {
  const originalLocalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    const storage = {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, value: string) => {
        mockStorage[key] = value;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    };
    (globalThis as any).localStorage = storage;
    (globalThis as any).window = {
      dispatchEvent: () => true,
    };
  });

  afterEach(() => {
    (globalThis as any).localStorage = originalLocalStorage;
    (globalThis as any).window = originalWindow;
  });

  it("returns default filters when storage is empty", () => {
    const state = loadCalendarFilterState();
    assert.deepEqual(state.impacts, ["medium", "high"]);
    assert.deepEqual(state.currencies, ["USD", "EUR", "GBP", "JPY"]);
    assert.equal(state.source, "biquote");
  });

  it("migrates legacy stored tradingview source to biquote", () => {
    mockStorage[CALENDAR_FILTER_STORAGE_KEY] = JSON.stringify({
      impacts: ["high"],
      currencies: ["USD"],
      source: "tradingview",
    });
    const state = loadCalendarFilterState();
    assert.equal(state.source, "biquote");
  });

  it("returns default filters when storage contains invalid JSON", () => {
    mockStorage[CALENDAR_FILTER_STORAGE_KEY] = "invalid json {";
    const state = loadCalendarFilterState();
    assert.deepEqual(state.impacts, ["medium", "high"]);
    assert.deepEqual(state.currencies, ["USD", "EUR", "GBP", "JPY"]);
  });

  it("saves and loads custom filter state", () => {
    let dispatchedEvent: CustomEvent<CalendarFilterState> | null = null;
    (globalThis as any).window.dispatchEvent = (ev: any) => {
      dispatchedEvent = ev;
      return true;
    };

    const customState: CalendarFilterState = {
      impacts: ["high"],
      currencies: ["USD", "JPY"],
      source: "fxempire",
    };

    saveCalendarFilterState(customState);
    assert.equal(
      mockStorage[CALENDAR_FILTER_STORAGE_KEY],
      JSON.stringify(customState),
    );
    assert.ok(dispatchedEvent != null);
    assert.equal((dispatchedEvent as any).type, CALENDAR_FILTER_CHANGED_EVENT);
    assert.deepEqual((dispatchedEvent as any).detail, customState);

    const loaded = loadCalendarFilterState();
    assert.deepEqual(loaded, customState);
  });
});
