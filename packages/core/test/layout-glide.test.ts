import { describe, expect, it } from "bun:test";
import { scaleLayoutGlideDetail, type ChartLayoutGlideDetail } from "../src";

const expandX: ChartLayoutGlideDetail = {
  axis: "x",
  deltaPx: 323,
  durationMs: 300,
  mode: "resize-track",
};

describe("scaleLayoutGlideDetail", () => {
  it("returns original detail when scaleX is omitted or 1", () => {
    expect(scaleLayoutGlideDetail(expandX)).toBe(expandX);
    expect(scaleLayoutGlideDetail(expandX, 1)).toBe(expandX);
    expect(scaleLayoutGlideDetail(expandX, () => 1)).toBe(expandX);
  });

  it("scales axis=x deltaPx by numeric ratio or live getter", () => {
    expect(scaleLayoutGlideDetail(expandX, 0.5).deltaPx).toBe(162);
    expect(scaleLayoutGlideDetail({ ...expandX, deltaPx: -323 }, () => 0.4).deltaPx).toBe(-129);
  });

  it("leaves axis=y and snap-crisp details unchanged", () => {
    const vertical: ChartLayoutGlideDetail = { axis: "y", deltaPx: -120, durationMs: 240, mode: "live-resize" };
    const snap: ChartLayoutGlideDetail = { axis: "xy", deltaPx: 0, durationMs: 0, mode: "snap-crisp" };
    expect(scaleLayoutGlideDetail(vertical, 0.5)).toBe(vertical);
    expect(scaleLayoutGlideDetail(snap, 0.5)).toBe(snap);
  });

  it("scales axis=xy deltaW and targetW proportionally without touching deltaPx (height)", () => {
    const xy: ChartLayoutGlideDetail = {
      axis: "xy",
      deltaPx: 200,
      deltaW: 400,
      targetW: 1440,
      targetH: 900,
      durationMs: 260,
      mode: "live-resize",
    };
    const scaled = scaleLayoutGlideDetail(xy, 0.5);
    expect(scaled.deltaPx).toBe(200);
    expect(scaled.deltaW).toBe(200);
    expect(scaled.targetW).toBe(720);
    expect(scaled.targetH).toBe(900);
  });

  it("falls back to 1 on invalid/non-positive values and clamps tiny ratios to 0.05", () => {
    expect(scaleLayoutGlideDetail(expandX, Number.NaN)).toBe(expandX);
    expect(scaleLayoutGlideDetail(expandX, 0)).toBe(expandX);
    expect(scaleLayoutGlideDetail(expandX, -0.5)).toBe(expandX);
    expect(scaleLayoutGlideDetail(expandX, 0.01).deltaPx).toBe(Math.round(323 * 0.05));
    expect(scaleLayoutGlideDetail(expandX, 1.5)).toBe(expandX);
  });
});
