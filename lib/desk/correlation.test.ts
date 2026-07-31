import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseCorrSymbols } from "./correlation";
import { DEFAULT_WATCHLIST } from "./defaults";

describe("parseCorrSymbols", () => {
  it("returns the default basket for empty input", () => {
    assert.deepEqual(parseCorrSymbols(undefined), DEFAULT_WATCHLIST.slice(0, 4));
    assert.deepEqual(parseCorrSymbols("   "), DEFAULT_WATCHLIST.slice(0, 4));
  });

  it("parses a delimited list, resolving aliases and de-duping", () => {
    const out = parseCorrSymbols("eurusd, gbpusd; eurusd XAUUSD");
    assert.deepEqual(out, ["EURUSD", "GBPUSD", "XAUUSD"]);
  });

  it("caps the list at six resolvable symbols", () => {
    const out = parseCorrSymbols(
      "eurusd gbpusd usdjpy usdchf audusd usdcad nzdusd eurgbp",
    );
    assert.equal(out.length, 6);
  });

  it("falls back to default when fewer than two resolve", () => {
    assert.deepEqual(parseCorrSymbols("eurusd nonsense"), DEFAULT_WATCHLIST.slice(0, 4));
  });
});
