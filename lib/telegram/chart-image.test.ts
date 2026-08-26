import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPositionChartSvg,
  computeChartRange,
  inferPriceDigits,
  CHART_WIDTH,
  CHART_HEIGHT,
} from "./chart-image";
import type { OhlcBar } from "@/lib/forex/analyze";

function makeBars(n = 100, base = 4400): OhlcBar[] {
  const bars: OhlcBar[] = [];
  for (let i = 0; i < n; i++) {
    const open = base + i * 0.5;
    bars.push({
      timestamp: 1_700_000_000_000 + i * 900_000,
      open,
      high: open + 8,
      low: open - 8,
      close: open + 2,
    });
  }
  return bars;
}

describe("inferPriceDigits", () => {
  it("infers digits from the open price string", () => {
    assert.equal(inferPriceDigits(4402.23), 2);
    assert.equal(inferPriceDigits(1.15353), 5);
    assert.equal(inferPriceDigits(44123.4), 1);
    assert.equal(inferPriceDigits(4400), 2); // fallback
  });
});

describe("computeChartRange", () => {
  it("includes TP/SL/entry levels outside the candle range", () => {
    const bars = makeBars(50, 4400); // ~4392..4500 range
    const range = computeChartRange(bars, {
      type: "BUY",
      openPrice: 4400,
      sl: 4100,
      tp: 4700,
    });
    assert.ok(range.min < 4100, `min ${range.min} must cover SL`);
    assert.ok(range.max > 4700, `max ${range.max} must cover TP`);
  });

  it("ignores zero or extreme outlier levels that would squish candle zoom", () => {
    const bars = makeBars(50, 2690); // ~2682..2720 range (e.g. XAUUSD)
    const range = computeChartRange(bars, {
      type: "BUY",
      openPrice: 0,
      sl: 0,
      tp: 0,
    });
    // Range should remain tight around bars (~2680..2720), not collapse to 0
    assert.ok(range.min > 2600, `min ${range.min} must not be collapsed by 0 price level`);
    assert.ok(range.max < 2800, `max ${range.max} must remain tight around bars`);
  });

  it("handles flat/empty data without NaN", () => {
    const range = computeChartRange([], {
      type: "SELL",
      openPrice: 1.1,
      sl: 1.2,
      tp: 1.0,
    });
    assert.ok(Number.isFinite(range.min) && Number.isFinite(range.max));
    assert.ok(range.min < range.max);
  });
});

describe("buildPositionChartSvg", () => {
  const svg = buildPositionChartSvg({
    bars: makeBars(100),
    symbol: "XAUUSD",
    position: {
      type: "BUY",
      openPrice: 4402.23,
      sl: 4390.0,
      tp: 4430.0,
      currentPrice: 4405.11,
      volume: 0.5,
      ticket: 1049281,
    },
    language: "vi",
    timeframeLabel: "M15",
    sourceNote: "Nguồn: Gate TradFi",
  });

  it("renders a pure-black background canvas", () => {
    assert.match(svg, /<svg /);
    assert.match(svg, /fill="#000000"/);
    assert.match(svg, new RegExp(`width="${CHART_WIDTH}" height="${CHART_HEIGHT}"`));
    assert.match(svg, /viewBox="0 0 1600 900"/);
  });

  it("draws the ENTRY / TP / SL lines with prices", () => {
    assert.match(svg, /ENTRY 4402.23/);
    assert.match(svg, /TP 4430.00/);
    assert.match(svg, /SL 4390.00/);
    assert.match(svg, /stroke="#60a5fa"/); // entry blue
    assert.match(svg, /stroke="#10b981"/); // TP emerald
    assert.match(svg, /stroke="#f43f5e"/); // SL rose
    // dashed level lines
    assert.match(svg, /stroke-dasharray="14 10"/);
  });

  it("draws candles with the symbol badge and header", () => {
    assert.match(svg, />XAUUSD</);
    assert.match(svg, />LONG</);
    assert.match(svg, /0.5 LOT/);
    assert.match(svg, /#1049281/);
    assert.match(svg, /M15/);
    assert.match(svg, /Nguồn: Gate TradFi/);
    // at least a few candle rects
    const rects = svg.match(/<rect /g);
    assert.ok(rects && rects.length > 5);
  });

  it("shifts candles away from the right-edge label zone (chart shift)", () => {
    const candleRects =
      svg.match(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="[\d.]+" fill="#(?:10b981|f43f5e)"/g) ?? [];
    assert.ok(candleRects.length > 5, "candle rects found");
    let maxRight = 0;
    for (const r of candleRects) {
      const m = r.match(/x="([\d.]+)" width="([\d.]+)"/);
      if (!m) continue;
      maxRight = Math.max(maxRight, Number(m[1]) + Number(m[2]));
    }
    // candle area ends at CHART_WIDTH(1600) - padR(64) - labelZone(320) = 1216;
    // allow 8px slack so the last candle is never covered by level labels
    assert.ok(maxRight <= 1224, `candles must not enter the expanded label zone (max right edge ${maxRight})`);
  });

  it("draws an entry candle marker and starts level lines from entry candle", () => {
    assert.match(svg, /ENTRY 4402.23/);
    assert.match(svg, />▲</);
    assert.match(svg, /<circle cx="[\d.]+" cy="[\d.]+" r="4"/);
  });

  it("skips the NOW line when no currentPrice is given", () => {
    const noNow = buildPositionChartSvg({
      bars: makeBars(30),
      symbol: "EURUSD",
      position: { type: "SELL", openPrice: 1.089, sl: 1.094, tp: 1.082 },
    });
    assert.doesNotMatch(noNow, /NOW /);
    assert.match(noNow, />SHORT</);
  });

  it("escapes symbol/ticket HTML entities", () => {
    const weird = buildPositionChartSvg({
      bars: makeBars(30),
      symbol: "<XAU>&",
      position: { type: "BUY", openPrice: 4400, sl: 4300, tp: 4500, ticket: 1 },
    });
    assert.doesNotMatch(weird, /<XAU>/);
    assert.match(weird, /&lt;XAU&gt;&amp;/);
  });

  it("prevents NOW label from overlapping ENTRY label when prices are close", () => {
    const overlapping = buildPositionChartSvg({
      bars: makeBars(30),
      symbol: "XAUUSD.x",
      position: {
        type: "BUY",
        openPrice: 4406.3,
        currentPrice: 4404.9, // close to entry price (only 1.4 pts apart)
        sl: 4396.3,
        tp: 4436.3,
      },
    });
    assert.match(overlapping, /ENTRY 4406.3/);
    assert.match(overlapping, /NOW 4404.9/);

    // Extract Y positions of label backing rects to verify vertical separation >= 36px
    const rectYs = [...overlapping.matchAll(/<rect [^>]*y="([\d.]+)" [^>]*height="38"/g)].map((m) =>
      parseFloat(m[1]!)
    );
    rectYs.sort((a, b) => a - b);
    for (let i = 1; i < rectYs.length; i++) {
      const diff = rectYs[i]! - rectYs[i - 1]!;
      assert.ok(diff >= 35.9, `label vertical gap (${diff}px) must be >= 36px to avoid text overlap`);
    }
  });

  it("clusters near-identical multi-position levels into clean pill badges without line cut-through", () => {
    const pos1 = {
      type: "BUY" as const,
      openPrice: 1.38716,
      sl: 1.38616,
      tp: 1.39116,
      volume: 0.4,
      ticket: 33111063,
      profit: 16.14,
    };
    const pos2 = {
      type: "BUY" as const,
      openPrice: 1.38717,
      sl: 1.38617,
      tp: 1.39117,
      volume: 0.1,
      ticket: 33111500,
      profit: 3.96,
    };

    const forexBars: OhlcBar[] = Array.from({ length: 40 }, (_, i) => ({
      timestamp: 1_700_000_000_000 + i * 900_000,
      open: 1.385 + i * 0.0001,
      high: 1.3855 + i * 0.0001,
      low: 1.3845 + i * 0.0001,
      close: 1.3852 + i * 0.0001,
    }));

    const svg = buildPositionChartSvg({
      bars: forexBars,
      symbol: "USDCAD.x",
      position: {
        type: "BUY",
        openPrice: 1.38716,
        sl: 1.38616,
        tp: 1.39116,
        currentPrice: 1.38791,
        volume: 0.5,
        profit: 20.1,
        positions: [pos1, pos2],
      },
      language: "vi",
      timeframeLabel: "M30",
    });

    // Clean clustered badges
    assert.match(svg, /ENTRY AVG \(2\) 1\.38716/);
    assert.match(svg, /TP 1\.3911[67]/);
    assert.match(svg, /SL 1\.3861[67]/);
    assert.match(svg, /NOW 1\.38791/);

    // Clean subheader without repetition
    assert.ok(svg.includes("0.50 LOT"));
    assert.ok(svg.includes("2 LỆNH"));
    assert.ok(svg.includes("VỊ THẾ MỞ"));
    assert.ok(svg.includes("M30"));

    // Pill badges with dark fill and colored borders
    assert.match(svg, /fill="#090d16"/);
  });
});
