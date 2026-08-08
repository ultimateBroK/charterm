import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { computeAutoRegression } from "./auto-regression";

/** Deterministic pseudo-noise (low correlation with index) */
function makeNoise(n: number, base = 100): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(base + Math.sin(i * 1.7) * 2);
  }
  return out;
}

describe("computeAutoRegression", () => {
  it("nhận diện trend tăng hoàn hảo: r ≈ 1, slope ≈ 2", () => {
    const perfect = Array.from({ length: 120 }, (_, i) => 100 + 2 * i);
    const r = computeAutoRegression(perfect, {
      fitLength: 100,
      forecastBars: 10,
      autoLength: false,
    });
    assert.ok(Math.abs(r.r - 1) < 1e-6, `r=${r.r}`);
    assert.ok(Math.abs(r.slope - 2) < 1e-6, `slope=${r.slope}`);
    assert.equal(r.direction, "up");
    assert.equal(r.confidence, "high");
  });

  it("forecast nối tiếp slope: nối đúng điểm cuối fit và index tiếp nối", () => {
    const perfect = Array.from({ length: 120 }, (_, i) => 100 + 2 * i);
    const r = computeAutoRegression(perfect, {
      fitLength: 100,
      forecastBars: 10,
      autoLength: false,
    });
    assert.equal(r.forecast.length, 10);
    // forecast[index] = đường thẳng nền 100 + 2*absoluteIndex, bắt đầu từ closes.length
    assert.ok(Math.abs(r.forecast[9]!.value - (100 + 2 * 129)) < 1e-6);
    // điểm đầu forecast = điểm cuối fit + slope (liên tục)
    assert.ok(
      Math.abs(
        r.forecast[0]!.value - (r.fit[99]!.value + r.slope),
      ) < 1e-6,
    );
    assert.equal(r.forecast[0]!.index, 120);
    // fit bám theo window cuối
    assert.equal(r.fit.length, 100);
    assert.equal(r.fit[0]!.index, 20);
  });

  it("series phẳng → r ≈ 0, direction flat, slope ≈ 0", () => {
    const flat = Array.from({ length: 120 }, () => 50);
    const r = computeAutoRegression(flat, {
      fitLength: 100,
      forecastBars: 10,
      autoLength: false,
    });
    assert.ok(Math.abs(r.r) < 1e-9);
    assert.equal(r.direction, "flat");
    assert.ok(Math.abs(r.slope) < 1e-9);
  });

  it("trend giảm → direction down, forecast thấp hơn điểm cuối", () => {
    const falling = Array.from({ length: 120 }, (_, i) => 1000 - 3 * i);
    const r = computeAutoRegression(falling, {
      fitLength: 100,
      forecastBars: 10,
      autoLength: false,
    });
    assert.equal(r.direction, "down");
    assert.ok(r.forecast[9]!.value < falling[119]!);
  });

  it("auto-length chọn len dài có trend thay vì window ngắn nhiễu", () => {
    // 60 bar tăng đều rồi 60 bar nhiễu → window 50 cuối nhiễu (|r| ≈ 0),
    // window 100 cuối trộn trend + nhiễu (|r| ≈ 0.7) → bestLength = 100
    const rising = Array.from({ length: 60 }, (_, i) => 100 + i * 0.5);
    const series = [...rising, ...makeNoise(60)];
    const r = computeAutoRegression(series, {
      autoLength: true,
      forecastBars: 10,
    });
    assert.equal(r.bestLength, 100);
  });

  it("hit-rate walk-forward: đường thẳng hoàn hảo → accuracy 1.0", () => {
    const perfect = Array.from({ length: 300 }, (_, i) => 100 + 2 * i);
    const r = computeAutoRegression(perfect, {
      fitLength: 80,
      forecastBars: 10,
      accuracyWindows: 20,
      autoLength: false,
    });
    assert.equal(r.accuracySamples, 20);
    assert.ok(r.accuracy !== null && Math.abs(r.accuracy - 1) < 1e-9);
  });

  it("không đủ bar cho fit + forecast → throw lỗi rõ ràng", () => {
    assert.throws(
      () =>
        computeAutoRegression([1, 2, 3], {
          fitLength: 100,
          forecastBars: 10,
        }),
      /không đủ|insufficient/i,
    );
  });

  it("ucl/lcl bao quanh forecast và band hẹp khi fit gần hoàn hảo", () => {
    // trend tuyến tính + nhiễu nhỏ → residual > 0 → band > 0 nhưng hẹp
    const series = Array.from(
      { length: 200 },
      (_, i) => 100 + i + Math.sin(i * 3) * 0.1,
    );
    const r = computeAutoRegression(series, {
      fitLength: 100,
      forecastBars: 20,
      autoLength: false,
    });
    assert.equal(r.ucl.length, 20);
    assert.equal(r.lcl.length, 20);
    for (let i = 0; i < 20; i++) {
      assert.ok(r.ucl[i]!.value > r.forecast[i]!.value);
      assert.ok(r.lcl[i]!.value < r.forecast[i]!.value);
    }
    assert.ok(r.ucl[0]!.value - r.lcl[0]!.value < 1);
  });
});
