import { describe, expect, it } from "bun:test";
import { buildSnapshotXTicks, formatAxisTime } from "./trade-snapshot-svg";

function buildH4Candles(count: number, startMs = Date.UTC(2026, 10, 24, 6, 0, 0)) {
  const H4 = 4 * 3600_000;
  return Array.from({ length: count }, (_, i) => ({
    time: Math.floor((startMs + i * H4) / 1000),
  }));
}

function assertNonOverlapping(
  ticks: ReturnType<typeof buildSnapshotXTicks>,
  plotLeft: number,
  plotRight: number,
  minGap = 12,
) {
  const estBounds = (t: (typeof ticks)[number]) => {
    const w = t.label.length * 6.0;
    if (t.anchor === "start") return { left: t.x, right: t.x + w };
    if (t.anchor === "end") return { left: t.x - w, right: t.x };
    return { left: t.x - w / 2, right: t.x + w / 2 };
  };

  for (let i = 0; i < ticks.length; i++) {
    const b = estBounds(ticks[i]!);
    expect(b.left).toBeGreaterThanOrEqual(plotLeft - 0.5);
    expect(b.right).toBeLessThanOrEqual(plotRight + 0.5);
    if (i > 0) {
      const prev = estBounds(ticks[i - 1]!);
      expect(b.left - prev.right).toBeGreaterThanOrEqual(minGap - 0.01);
    }
  }
}

describe("TradeSnapshotSvg X-axis ticks", () => {
  it("renders non-overlapping DD/MM HH:mm labels on 22-bar H4 charts across drawer widths", () => {
    const candles = buildH4Candles(22);

    for (const width of [360, 460, 600]) {
      const plotLeft = 8;
      const plotRight = width - 88;
      const stepX = (plotRight - plotLeft) / candles.length;
      const ticks = buildSnapshotXTicks({
        candles,
        plotLeft,
        plotRight,
        timeframe: "h4",
        indexToX: (idx) => plotLeft + (idx + 0.5) * stepX,
      });

      expect(ticks.length).toBeGreaterThanOrEqual(2);
      assertNonOverlapping(ticks, plotLeft, plotRight);
      for (const tick of ticks) {
        expect(tick.label).toMatch(/^\d{2}\/\d{2} \d{2}:\d{2}$/);
      }
    }
  });

  it("keeps concise HH:mm labels on single-day intraday timeframes (e.g. M15)", () => {
    const startMs = Date.UTC(2026, 10, 27, 5, 0, 0);
    const M15 = 15 * 60_000;
    const candles = Array.from({ length: 22 }, (_, i) => ({
      time: Math.floor((startMs + i * M15) / 1000),
    }));
    const plotLeft = 8;
    const plotRight = 460 - 88;
    const stepX = (plotRight - plotLeft) / candles.length;

    const ticks = buildSnapshotXTicks({
      candles,
      plotLeft,
      plotRight,
      timeframe: "m15",
      indexToX: (idx) => plotLeft + (idx + 0.5) * stepX,
    });

    expect(ticks.length).toBeGreaterThanOrEqual(3);
    assertNonOverlapping(ticks, plotLeft, plotRight);
    for (const tick of ticks) {
      expect(tick.label).toMatch(/^\d{2}:\d{2}$/);
    }
  });

  it("formats D1/W1 labels as compact DD/MM without HH:mm", () => {
    const sec = Math.floor(Date.UTC(2026, 10, 27, 6, 0, 0) / 1000);
    expect(formatAxisTime(sec, true, "d1")).toMatch(/^\d{2}\/\d{2}$/);
    expect(formatAxisTime(sec, true, "h4")).toMatch(/^\d{2}\/\d{2} \d{2}:\d{2}$/);
  });
});
