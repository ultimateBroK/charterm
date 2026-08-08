import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  FORECAST_FIT_LENGTHS,
  FORECAST_HORIZONS,
  FORECAST_MAX_BARS,
  parseFitLength,
  parseForecastBars,
  parseForecastSymbol,
} from "./forecast";

describe("forecast desk helpers", () => {
  it("parseForecastSymbol: fallback về XAUUSD khi thiếu/không hợp lệ", () => {
    assert.equal(parseForecastSymbol(undefined), "XAUUSD");
    assert.equal(parseForecastSymbol(""), "XAUUSD");
    assert.equal(parseForecastSymbol("!!!"), "XAUUSD");
  });

  it("parseForecastSymbol: resolve alias hợp lệ (viết thường / crypto map / indices)", () => {
    assert.equal(parseForecastSymbol("eurusd"), "EURUSD");
    assert.equal(parseForecastSymbol("XAUUSD"), "XAUUSD");
    assert.equal(parseForecastSymbol("btcusd"), "BTCUSD");
    assert.equal(parseForecastSymbol("usdjpy"), "USDJPY");
    assert.equal(parseForecastSymbol("nas100"), "NAS100");
    assert.equal(parseForecastSymbol("dxy"), "USIDX");
    assert.equal(parseForecastSymbol("silver"), "XAGUSD");
  });

  it("parseFitLength: clamp trong [50, 400], fallback 100", () => {
    assert.equal(parseFitLength(null), 100);
    assert.equal(parseFitLength("abc"), 100);
    assert.equal(parseFitLength("200"), 200);
    assert.equal(parseFitLength("10"), 50);
    assert.equal(parseFitLength("9999"), 400);
    assert.equal(parseFitLength("0"), 100);
  });

  it("parseForecastBars: clamp trong [10, 100], fallback 50", () => {
    assert.equal(parseForecastBars(null), 50);
    assert.equal(parseForecastBars("20"), 20);
    assert.equal(parseForecastBars("5"), 10);
    assert.equal(parseForecastBars("999"), 100);
    assert.equal(parseForecastBars("-3"), 50);
  });

  it("hằng số khớp với giới hạn dữ liệu 500 bar", () => {
    // fit 400 + horizon 100 = 500 → luôn khớp với FORECAST_MAX_BARS
    for (const f of FORECAST_FIT_LENGTHS) {
      for (const h of FORECAST_HORIZONS) {
        assert.ok(f + h <= FORECAST_MAX_BARS, `${f}+${h} <= ${FORECAST_MAX_BARS}`);
      }
    }
  });
});
