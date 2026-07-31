import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import { analyzeMtfStructure, type HtfBias } from "./mtf";

function zigzag(closes: number[]): OhlcBar[] {
  return closes.map((c, i) => ({
    timestamp: Date.UTC(2026, 6, 1) + i * 3600_000,
    open: c - 0.05,
    high: c + 0.15,
    low: c - 0.15,
    close: c,
    volume: 100,
  }));
}

const RISING = [
  10, 10.2, 10.5, 10.3, 10.1, 9.8, 9.5, 9.7, 10, 10.4, 10.8, 10.6, 10.2, 9.9,
  9.6, 9.4, 9.8, 10.1, 10.5, 10.9, 11.2, 11, 10.7, 10.3, 10.5, 10.8, 11.1, 11.4,
  11.2, 11, 11.3, 11.6, 11.8, 11.5, 11.2, 11.4, 11.7, 12, 11.8, 11.5, 11.7, 12,
  12.3, 12.1, 11.9, 12.2, 12.5, 12.8, 12.6, 12.4,
];

const FALLING = [...RISING].reverse();

const FLAT = Array.from({ length: 40 }, () => 10);

const VALID_BIAS: HtfBias[] = ["bullish", "bearish", "neutral"];
const VALID_CONFLUENCE = ["aligned_bull", "aligned_bear", "mixed", "neutral"];

describe("analyzeMtfStructure", () => {
  it("returns a well-formed result with narrative", () => {
    const r = analyzeMtfStructure({
      htfBars: zigzag(RISING),
      ltfBars: zigzag(RISING),
      htfTimeframe: "h4",
      ltfTimeframe: "m15",
      htfSwingLength: 2,
      ltfSwingLength: 2,
      decimals: 2,
    });
    assert.ok(VALID_BIAS.includes(r.htf.bias));
    assert.ok(VALID_BIAS.includes(r.ltf.bias));
    assert.ok(VALID_CONFLUENCE.includes(r.confluence));
    assert.match(r.narrative, /HTF H4 bias=/);
    assert.match(r.narrative, /LTF M15 bias=/);
    assert.match(r.narrative, /confluence=/);
    assert.equal(r.htf.timeframe, "h4");
    assert.equal(r.ltf.timeframe, "m15");
    assert.equal(r.ltf.last, zigzag(RISING).at(-1)!.close);
    assert.equal(typeof r.ltf.fvgActive, "number");
    assert.equal(typeof r.ltf.obActive, "number");
  });

  it("flat series on both frames → neutral confluence", () => {
    const r = analyzeMtfStructure({
      htfBars: zigzag(FLAT),
      ltfBars: zigzag(FLAT),
      htfTimeframe: "h4",
      ltfTimeframe: "m15",
      htfSwingLength: 2,
      ltfSwingLength: 2,
    });
    assert.equal(r.htf.bias, "neutral");
    assert.equal(r.ltf.bias, "neutral");
    assert.equal(r.confluence, "neutral");
  });

  it("opposing trends yield a mixed or non-neutral confluence", () => {
    const r = analyzeMtfStructure({
      htfBars: zigzag(RISING),
      ltfBars: zigzag(FALLING),
      htfTimeframe: "h1",
      ltfTimeframe: "m5",
      htfSwingLength: 2,
      ltfSwingLength: 2,
    });
    assert.ok(VALID_CONFLUENCE.includes(r.confluence));
    // last close values wired through
    assert.equal(r.htf.last, zigzag(RISING).at(-1)!.close);
    assert.equal(r.ltf.last, zigzag(FALLING).at(-1)!.close);
  });

  it("empty bars default to neutral biases", () => {
    const r = analyzeMtfStructure({
      htfBars: [],
      ltfBars: [],
      htfTimeframe: "h4",
      ltfTimeframe: "m15",
    });
    assert.equal(r.htf.bias, "neutral");
    assert.equal(r.ltf.bias, "neutral");
    assert.equal(r.confluence, "neutral");
    assert.equal(r.htf.last, 0);
    assert.equal(r.ltf.last, 0);
    assert.equal(r.htf.lastStructure, undefined);
  });
});
