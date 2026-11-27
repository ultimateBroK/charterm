import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPositionChartSvg,
  computeChartRange,
  findEntryBarIndex,
  parseMt5OpenTimeToUtcMs,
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
    assert.match(svg, /stroke="#00c896"/); // TP emerald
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
      svg.match(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="[\d.]+" fill="#(?:00c896|10b981|f43f5e)"/g) ?? [];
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

    // Extract Y positions of text labels to verify vertical separation >= 28px
    const textYs = [...overlapping.matchAll(/<text [^>]*y="([\d.]+)" [^>]*font-size="22"/g)].map((m) =>
      parseFloat(m[1]!)
    );
    textYs.sort((a, b) => a - b);
    for (let i = 1; i < textYs.length; i++) {
      const diff = textYs[i]! - textYs[i - 1]!;
      assert.ok(diff >= 28, `label vertical gap (${diff}px) must be >= 28px to avoid text overlap`);
    }
  });

  it("clusters near-identical multi-position levels into clean labels without line cut-through", () => {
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

    // Clean clustered labels
    assert.match(svg, /ENTRY AVG \(2\) 1\.38716/);
    assert.match(svg, /TP 1\.3911[67]/);
    assert.match(svg, /SL 1\.3861[67]/);
    assert.match(svg, /NOW 1\.38791/);

    // Clean subheader without repetition
    assert.ok(svg.includes("0.50 LOT"));
    assert.ok(svg.includes("2 LỆNH"));
    assert.ok(svg.includes("CÁC VỊ THẾ MỞ") || svg.includes("VỊ THẾ MỞ"));
    assert.ok(svg.includes("M30"));
  });
});

describe("findEntryBarIndex & parseMt5OpenTimeToUtcMs", () => {
  const baseTs = 1_700_000_000_000;
  const barInterval = 30 * 60 * 1000; // 30 minutes
  const bars: OhlcBar[] = Array.from({ length: 20 }, (_, i) => ({
    timestamp: baseTs + i * barInterval,
    open: 1.3850 + i * 0.0005,
    high: 1.3855 + i * 0.0005,
    low: 1.3845 + i * 0.0005,
    close: 1.3852 + i * 0.0005,
  }));

  it("finds the exact candle interval corresponding to entry openTime", () => {
    // Trade opened 12 minutes into candle #5 (within [baseTs + 5*30m, baseTs + 6*30m))
    const tradeTime = new Date(baseTs + 5 * barInterval + 12 * 60 * 1000).toISOString();
    const idx = findEntryBarIndex(bars, {
      type: "BUY",
      openPrice: 1.3875,
      openTime: tradeTime,
    });
    assert.equal(idx, 5, "must precisely select candle #5 without drifting to adjacent candles");
  });

  it("finds the exact candle when openTime is at the end of candle interval", () => {
    // Trade opened 29 minutes into candle #8 (almost at next candle boundary)
    const tradeTime = new Date(baseTs + 8 * barInterval + 29 * 60 * 1000).toISOString();
    const idx = findEntryBarIndex(bars, {
      type: "BUY",
      openPrice: 1.3890,
      openTime: tradeTime,
    });
    assert.equal(idx, 8, "must select candle #8 even if timestamp is close to candle #9 start");
  });

  it("handles numeric epoch seconds openTime string", () => {
    const epochSec = Math.floor((baseTs + 3 * barInterval + 5000) / 1000);
    const idx = findEntryBarIndex(bars, {
      type: "BUY",
      openPrice: 1.3865,
      openTime: String(epochSec),
    });
    assert.equal(idx, 3);
  });

  it("handles Vietnam localized date format DD/MM/YYYY HH:mm:ss (UTC+7)", () => {
    const targetIdx = 4;
    const targetBarTs = bars[targetIdx].timestamp;
    // Format timestamp in UTC+7 as DD/MM/YYYY HH:mm:ss (UTC+7)
    const d = new Date(targetBarTs + 10 * 60 * 1000 + 7 * 3600 * 1000);
    const day = String(d.getUTCDate()).padStart(2, "0");
    const mon = String(d.getUTCMonth() + 1).padStart(2, "0");
    const yr = d.getUTCFullYear();
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mm = String(d.getUTCMinutes()).padStart(2, "0");
    const ss = String(d.getUTCSeconds()).padStart(2, "0");
    const formatted = `${day}/${mon}/${yr} ${hh}:${mm}:${ss} (UTC+7)`;

    const parsedUtc = parseMt5OpenTimeToUtcMs(formatted, bars, 1.3870);
    assert.ok(parsedUtc !== null, "Should successfully parse DD/MM/YYYY HH:mm:ss (UTC+7)");

    const idx = findEntryBarIndex(bars, {
      type: "BUY",
      openPrice: 1.3870,
      openTime: formatted,
    });
    assert.equal(idx, targetIdx, "Should locate candle #4 accurately from localized time string");
  });

  it("renders connecting links when anti-collision offsets text labels from horizontal lines", () => {
    const collidingSvg = buildPositionChartSvg({
      bars,
      symbol: "EURUSD",
      position: {
        type: "BUY",
        openPrice: 1.3870,
        currentPrice: 1.38702, // very close to openPrice, triggers label offset
        sl: 1.3850,
        tp: 1.3910,
      },
    });

    assert.ok(collidingSvg.includes("stroke-dasharray=\"3 3\""), "Should render dashed connector link for offset labels");
  });
});

describe("buildPositionChartSvg with closed positions and execution trail", () => {
  const baseTs = Date.parse("2026-08-15T08:00:00Z");
  const barInterval = 30 * 60 * 1000;
  const bars: OhlcBar[] = Array.from({ length: 30 }, (_, i) => ({
    timestamp: baseTs + i * barInterval,
    open: 2600 + i * 2,
    high: 2605 + i * 2,
    low: 2598 + i * 2,
    close: 2602 + i * 2,
  }));

  it("renders exit marker and execution trail when isClosed is true", () => {
    const svg = buildPositionChartSvg({
      bars,
      symbol: "XAUUSD",
      position: {
        type: "BUY",
        openPrice: 2610,
        currentPrice: 2640,
        openTime: new Date(baseTs + 5 * barInterval).toISOString(),
        closeTime: new Date(baseTs + 20 * barInterval).toISOString(),
        sl: 2595,
        tp: 2650,
        profit: 300,
        isClosed: true,
      },
      timeframeLabel: "M30",
    });

    assert.ok(svg.includes("VỊ THẾ ĐÃ ĐÓNG"), "should display closed position title");
    assert.ok(svg.includes("stroke-dasharray=\"6 4\""), "should render dashed execution trail");
    assert.ok(svg.includes("✕"), "should render exit icon ✕");
    assert.ok(svg.includes("#00c896"), "profitable trade should use emerald color");
    assert.ok(svg.includes("P/L +300.00"), "should render profit amount in header");
  });

  it("renders loss trail with rose color when profit is negative", () => {
    const svg = buildPositionChartSvg({
      bars,
      symbol: "XAUUSD",
      position: {
        type: "BUY",
        openPrice: 2630,
        currentPrice: 2605,
        openTime: new Date(baseTs + 5 * barInterval).toISOString(),
        closeTime: new Date(baseTs + 15 * barInterval).toISOString(),
        sl: 2600,
        tp: 2660,
        profit: -250,
        isClosed: true,
      },
      timeframeLabel: "M30",
    });

    assert.ok(svg.includes("#f43f5e"), "loss trade should use rose color for execution trail");
    assert.ok(svg.includes("P/L -250.00"), "should render negative profit in header");
  });

  it("places exit ✕ below the exit circle on SELL close even when closePrice sits below exit candle low", () => {
    const sellBars: OhlcBar[] = Array.from({ length: 12 }, (_, i) => ({
      timestamp: baseTs + i * barInterval,
      open: 3678 - i,
      high: 3681 - i,
      low: 3668 - i,
      close: 3674 - i,
    }));
    const svg = buildPositionChartSvg({
      bars: sellBars,
      symbol: "XAUUSD.x",
      position: {
        type: "SELL",
        openPrice: 3679.03,
        currentPrice: 3649.03,
        openTime: new Date(baseTs + 2 * barInterval).toISOString(),
        closeTime: new Date(baseTs + 11 * barInterval).toISOString(),
        sl: 3689.03,
        tp: 3649.03,
        profit: 119.8,
        isClosed: true,
      },
      timeframeLabel: "M30",
    });

    const dotMatch = svg.match(/<circle[^>]*cy="([0-9.]+)"[^>]*r="4"/);
    const crossMatch = svg.match(/<text[^>]*y="([0-9.]+)"[^>]*>✕<\/text>/);
    assert.ok(dotMatch, "exit dot circle should be rendered");
    assert.ok(crossMatch, "exit ✕ icon should be rendered");
    const dotCy = Number(dotMatch![1]);
    const crossY = Number(crossMatch![1]);
    assert.ok(crossY > dotCy, `expected ✕ (${crossY}) below exit dot (${dotCy}) on SELL close`);
  });

  it("parses winter EET MT5 timestamps (UTC+2) instead of UTC+3 even when UTC+3 bar price also fits", () => {
    const startTs = Date.UTC(2026, 10, 27, 7, 0, 0);
    const novBars: OhlcBar[] = Array.from({ length: 16 }, (_, i) => ({
      timestamp: startTs + i * barInterval,
      open: 3678.5,
      high: 3681.0,
      low: 3643.5,
      close: 3676.0,
    }));

    const parsedOpen = parseMt5OpenTimeToUtcMs("2026.11.27 11:31:31", novBars, 3679.03);
    const parsedClose = parseMt5OpenTimeToUtcMs("2026.11.27 15:20:03", novBars, 3649.03);

    assert.equal(parsedOpen, Date.UTC(2026, 10, 27, 9, 31, 31));
    assert.equal(parsedClose, Date.UTC(2026, 10, 27, 13, 20, 3));
  });
});

