import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseAnalyzeSymbol } from "./series";
import { DEFAULT_ANALYZE_SYMBOL } from "./defaults";

describe("parseAnalyzeSymbol", () => {
  it("falls back to the default symbol for empty / blank input", () => {
    assert.equal(parseAnalyzeSymbol(undefined), DEFAULT_ANALYZE_SYMBOL);
    assert.equal(parseAnalyzeSymbol(null), DEFAULT_ANALYZE_SYMBOL);
    assert.equal(parseAnalyzeSymbol("   "), DEFAULT_ANALYZE_SYMBOL);
  });

  it("resolves known symbols and aliases", () => {
    assert.equal(parseAnalyzeSymbol("eurusd"), "EURUSD");
    assert.equal(parseAnalyzeSymbol("EUR/USD"), "EURUSD");
    assert.equal(parseAnalyzeSymbol("gold"), "XAUUSD");
  });

  it("resolves dynamic tickers and falls back to default for invalid symbol syntax", () => {
    assert.equal(parseAnalyzeSymbol("nvda"), "NVDA");
    assert.equal(parseAnalyzeSymbol("?? invalid @@"), DEFAULT_ANALYZE_SYMBOL);
  });
});
