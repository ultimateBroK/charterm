import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeKalmanFilter } from "./kalman";

describe("computeKalmanFilter", () => {
  it("trả về mảng rỗng khi closes rỗng", () => {
    const res = computeKalmanFilter([]);
    assert.equal(res.points.length, 0);
    assert.equal(res.direction, "flat");
  });

  it("nhận diện xu hướng tăng với Kalman Filter", () => {
    const trendUp = Array.from({ length: 100 }, (_, i) => 100 + i * 1.5);
    const res = computeKalmanFilter(trendUp);
    assert.equal(res.points.length, 100);
    assert.equal(res.direction, "up");
    assert.ok(res.currentSlope > 0);
  });

  it("nhận diện xu hướng giảm với Kalman Filter", () => {
    const trendDown = Array.from({ length: 100 }, (_, i) => 1000 - i * 2);
    const res = computeKalmanFilter(trendDown);
    assert.equal(res.points.length, 100);
    assert.equal(res.direction, "down");
    assert.ok(res.currentSlope < 0);
  });

  it("lọc nhiễu hiệu quả trên chuỗi có noise", () => {
    const noisy = Array.from({ length: 100 }, (_, i) => 200 + i * 0.8 + Math.sin(i) * 3);
    const res = computeKalmanFilter(noisy);
    assert.equal(res.points.length, 100);
    assert.ok(res.currentPrice > 250);
  });
});
