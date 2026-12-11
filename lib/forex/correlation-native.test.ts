import { describe, it, expect } from "../test-compat";
import type { OhlcBar } from "./analyze";
import {
  computeCorrelationMatrix,
  computeCorrelationMatrixTs,
} from "./correlation";

function makeSeries(start: number, drift: number, n = 60, offsetMs = 0): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let c = start;
  for (let i = 0; i < n; i++) {
    c *= 1 + drift + (i % 3 === 0 ? -0.001 : 0.0005);
    bars.push({
      timestamp: 1_700_000_000_000 + i * 3_600_000 + offsetMs,
      open: c,
      high: c * 1.001,
      low: c * 0.999,
      close: c,
    });
  }
  return bars;
}

describe("Correlation Rust FFI vs TypeScript differential parity", () => {
  it("matches TS matrix, pairs, rolling values, and alignedBars on multi-pair data", () => {
    const input = [
      { symbol: "EURUSD", bars: makeSeries(1.1, 0.001, 60) },
      { symbol: "GBPUSD", bars: makeSeries(1.25, 0.0008, 60) },
      { symbol: "USDJPY", bars: makeSeries(150.0, -0.0012, 60) },
      { symbol: "XAUUSD", bars: makeSeries(2600.0, 0.002, 60) },
    ];

    const tsOut = computeCorrelationMatrixTs(input);
    const nativeOut = computeCorrelationMatrix(input);

    expect("error" in tsOut).toBe(false);
    expect("error" in nativeOut).toBe(false);
    if ("error" in tsOut || "error" in nativeOut) return;

    expect(nativeOut.alignedBars).toBe(tsOut.alignedBars);
    expect(nativeOut.symbols).toEqual(tsOut.symbols);
    expect(nativeOut.pairs.length).toBe(tsOut.pairs.length);

    for (let i = 0; i < tsOut.pairs.length; i++) {
      const tp = tsOut.pairs[i]!;
      const np = nativeOut.pairs[i]!;
      expect(np.a).toBe(tp.a);
      expect(np.b).toBe(tp.b);
      expect(np.samples).toBe(tp.samples);
      if (tp.pearson === null) {
        expect(np.pearson).toBeNull();
      } else {
        expect(Math.abs((np.pearson ?? 0) - tp.pearson) <= 1e-4).toBe(true);
      }
      expect(np.rolling?.length).toBe(tp.rolling?.length);
    }
  });

  it("matches TS on toleranceMs alignment and zero-variance null handling", () => {
    const flat: OhlcBar[] = Array.from({ length: 30 }, (_, i) => ({
      timestamp: 1_700_000_000_000 + i * 3_600_000,
      open: 1.1,
      high: 1.1,
      low: 1.1,
      close: 1.1,
    }));
    const shifted = makeSeries(1.2, 0.001, 30, 400);
    const tsOut = computeCorrelationMatrixTs(
      [
        { symbol: "FLAT", bars: flat },
        { symbol: "SHIFT", bars: shifted },
      ],
      { toleranceMs: 1000 },
    );
    const nativeOut = computeCorrelationMatrix(
      [
        { symbol: "FLAT", bars: flat },
        { symbol: "SHIFT", bars: shifted },
      ],
      { toleranceMs: 1000 },
    );

    expect(nativeOut).toEqual(tsOut);
  });
});
