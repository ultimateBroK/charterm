import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapScaleToTimeframe,
  isTimeframeActive,
} from "./adhd-hud";

describe("ADHD MTF HUD Helpers", () => {
  it("mapScaleToTimeframe maps all 10 standard indicator scales to ForexTimeframe", () => {
    assert.equal(mapScaleToTimeframe("1", "1m"), "m1");
    assert.equal(mapScaleToTimeframe("3", "3m"), "m5");
    assert.equal(mapScaleToTimeframe("5", "5m"), "m5");
    assert.equal(mapScaleToTimeframe("15", "15m"), "m15");
    assert.equal(mapScaleToTimeframe("30", "30m"), "m30");
    assert.equal(mapScaleToTimeframe("60", "1H"), "h1");
    assert.equal(mapScaleToTimeframe("120", "2H"), "h2");
    assert.equal(mapScaleToTimeframe("240", "4H"), "h4");
    assert.equal(mapScaleToTimeframe("480", "8H"), "h4");
    assert.equal(mapScaleToTimeframe("D", "1D"), "d1");
  });

  it("isTimeframeActive detects active timeframe accurately", () => {
    // Current TF is "h1"
    assert.equal(isTimeframeActive("h1", "60", "1H"), true);
    assert.equal(isTimeframeActive("h1", "240", "4H"), false);
    assert.equal(isTimeframeActive("H1", "60", "1H"), true);

    // Current TF is "m5": only 5m should be active, NOT 3m
    assert.equal(isTimeframeActive("m5", "5", "5m"), true);
    assert.equal(isTimeframeActive("m5", "3", "3m"), false);
    assert.equal(isTimeframeActive("m5", "15", "15m"), false);

    // Current TF is "h4": only 4H should be active, NOT 8H
    assert.equal(isTimeframeActive("h4", "240", "4H"), true);
    assert.equal(isTimeframeActive("h4", "480", "8H"), false);
    // Current TF is "d1"
    assert.equal(isTimeframeActive("d1", "D", "1D"), true);
    assert.equal(isTimeframeActive("d1", "60", "1H"), false);

    // Undefined or empty
    assert.equal(isTimeframeActive(undefined, "60", "1H"), false);
  });
});
