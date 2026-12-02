import { describe, expect, it } from "bun:test";
import {
  checkPositionSlExposure,
  computeLiquiditySweeps,
} from "./liquidity-sweeps";
import type { SuiteBar } from "../types";

function makeBar(
  time: number,
  open: number,
  high: number,
  low: number,
  close: number,
): SuiteBar {
  return { time, open, high, low, close, volume: 100 };
}

describe("computeLiquiditySweeps", () => {
  it("detects unswept BSL/SSL pools and 1-bar wick stop-hunt sweep", () => {
    const base = 1710000000;
    const step = 900;
    const bars: SuiteBar[] = [
      makeBar(base + step * 0, 2000, 2005, 1998, 2002),
      makeBar(base + step * 1, 2002, 2008, 2000, 2006),
      makeBar(base + step * 2, 2006, 2012, 2003, 2009),
      // Swing high @ index 3 = 2020
      makeBar(base + step * 3, 2009, 2020, 2007, 2014),
      makeBar(base + step * 4, 2014, 2016, 2006, 2008),
      makeBar(base + step * 5, 2008, 2011, 2001, 2003),
      // Swing low @ index 6 = 1995
      makeBar(base + step * 6, 2003, 2006, 1995, 2000),
      makeBar(base + step * 7, 2000, 2008, 1999, 2006),
      makeBar(base + step * 8, 2006, 2012, 2004, 2010),
      makeBar(base + step * 9, 2010, 2015, 2007, 2012),
      // Bar 10 sweeps swing high 2020 with wick to 2024 and closes back below at 2017
      makeBar(base + step * 10, 2012, 2024, 2011, 2017),
    ];

    const res = computeLiquiditySweeps(bars, { timeframe: "m15", decimals: 2, swingLen: 2 });
    expect(res.hasRecentHighSweep).toBe(true);
    expect(res.latestHighSweepExtreme).toBe(2024);

    const bslSweep = res.recentSweeps.find((s) => s.side === "buy_side");
    expect(bslSweep).toBeDefined();
    expect(bslSweep?.sweepMode).toBe("wick_1bar");
    expect(bslSweep?.level).toBe(2020);
    expect(bslSweep?.sweepTime).toBe(base + step * 10);

    // Swing low 1995 remains unswept below price
    expect(res.unsweptSsl.some((p) => p.level === 1995)).toBe(true);
  });

  it("detects 2-bar reclaim sweep and separates true BOS breakouts", () => {
    const base = 1710000000;
    const step = 900;
    const bars: SuiteBar[] = [
      makeBar(base + step * 0, 2010, 2015, 2005, 2008),
      makeBar(base + step * 1, 2008, 2011, 2002, 2005),
      makeBar(base + step * 2, 2005, 2007, 1998, 2001),
      // Swing low @ index 3 = 1990
      makeBar(base + step * 3, 2001, 2003, 1990, 1996),
      makeBar(base + step * 4, 1996, 2002, 1994, 2000),
      makeBar(base + step * 5, 2000, 2006, 1998, 2004),
      makeBar(base + step * 6, 2004, 2008, 1999, 2002),
      // Bar 7 closes slightly below 1990 (1988.5)
      makeBar(base + step * 7, 2002, 2003, 1986, 1988.5),
      // Bar 8 reclaims back above 1990 -> 2-bar reclaim sweep
      makeBar(base + step * 8, 1988.5, 1998, 1988, 1995),
    ];

    const res = computeLiquiditySweeps(bars, { timeframe: "m15", decimals: 2, swingLen: 2 });
    expect(res.hasRecentLowSweep).toBe(true);
    const sslSweep = res.recentSweeps.find((s) => s.side === "sell_side");
    expect(sslSweep).toBeDefined();
    expect(sslSweep?.sweepMode).toBe("reclaim_2bar");
    expect(sslSweep?.sweepExtreme).toBe(1986);
  });

  it("classifies decisive multi-bar continuation beyond swing level as broken (BOS), not swept", () => {
    const base = 1710000000;
    const step = 900;
    const bars: SuiteBar[] = [
      makeBar(base + step * 0, 2000, 2004, 1998, 2002),
      makeBar(base + step * 1, 2002, 2008, 2001, 2006),
      makeBar(base + step * 2, 2006, 2010, 2004, 2008),
      // Swing high @ 2012
      makeBar(base + step * 3, 2008, 2012, 2006, 2009),
      makeBar(base + step * 4, 2009, 2011, 2003, 2005),
      makeBar(base + step * 5, 2005, 2008, 2001, 2004),
      makeBar(base + step * 6, 2004, 2009, 2002, 2007),
      // Decisive close well above 2012, followed by higher close (true BOS)
      makeBar(base + step * 7, 2007, 2028, 2006, 2025),
      makeBar(base + step * 8, 2025, 2035, 2023, 2033),
    ];

    const res = computeLiquiditySweeps(bars, { timeframe: "m15", decimals: 2, swingLen: 2 });
    expect(res.hasRecentHighSweep).toBe(false);
    expect(res.recentSweeps.some((s) => s.level === 2012)).toBe(false);
  });

  it("flags live intra-bar liquidity raid before bar close", () => {
    const base = 1710000000;
    const step = 900;
    const bars: SuiteBar[] = [
      makeBar(base + step * 0, 2000, 2004, 1998, 2002),
      makeBar(base + step * 1, 2002, 2008, 2001, 2006),
      makeBar(base + step * 2, 2006, 2011, 2004, 2008),
      makeBar(base + step * 3, 2008, 2018, 2006, 2010),
      makeBar(base + step * 4, 2010, 2013, 2003, 2005),
      makeBar(base + step * 5, 2005, 2009, 2002, 2006),
      makeBar(base + step * 6, 2006, 2012, 2004, 2010),
      // Unclosed live candle piercing 2018
      makeBar(base + step * 7, 2010, 2021, 2009, 2019),
    ];

    const res = computeLiquiditySweeps(bars, {
      timeframe: "m15",
      decimals: 2,
      swingLen: 2,
      isLiveBarUnclosed: true,
    });
    expect(res.liveSweeps.length).toBe(1);
    expect(res.liveSweeps[0]?.side).toBe("buy_side");
    expect(res.liveSweeps[0]?.level).toBe(2018);
  });

  it("warns when an open MT5 position SL sits too close to an unswept liquidity pool", () => {
    const sweeps = computeLiquiditySweeps(
      [
        makeBar(1710000000, 2010, 2015, 2005, 2008),
        makeBar(1710000900, 2008, 2012, 2002, 2005),
        makeBar(1710001800, 2005, 2008, 1998, 2002),
        // Swing low @ 1990
        makeBar(1710002700, 2002, 2004, 1990, 1998),
        makeBar(1710003600, 1998, 2005, 1995, 2003),
        makeBar(1710004500, 2003, 2009, 2000, 2007),
        makeBar(1710005400, 2007, 2012, 2004, 2010),
      ],
      { timeframe: "m15", decimals: 2, swingLen: 2 },
    );

    const warnings = checkPositionSlExposure({
      positions: [{ ticket: 101, type: "BUY", openPrice: 2006, sl: 1991 }],
      sweeps,
      decimals: 2,
    });

    expect(warnings.length).toBe(1);
    expect(warnings[0]?.ticket).toBe(101);
    expect(warnings[0]?.poolLevel).toBe(1990);
    expect(warnings[0]?.suggestedSafeSl).toBeLessThan(1990);
  });

  it("anchors PDH/PDL liquidity pools to the actual start of the current trading day", () => {
    const day1Start = Math.floor(Date.UTC(2026, 6, 1, 0, 0) / 1000);
    const day2Start = Math.floor(Date.UTC(2026, 6, 2, 0, 0) / 1000);
    const bars: SuiteBar[] = [];
    for (let i = 0; i < 12; i++) {
      bars.push(makeBar(day1Start + i * 3600, 2000, 2005, 1995, 2002));
    }
    for (let i = 0; i < 6; i++) {
      bars.push(makeBar(day2Start + i * 3600, 2002, 2006, 1998, 2003));
    }

    const res = computeLiquiditySweeps(bars, {
      timeframe: "h1",
      decimals: 2,
      htf: { pdh: 2025, pdl: 1980 },
    });

    const pdh = res.unsweptBsl.find((p) => p.source === "pdh");
    const pdl = res.unsweptSsl.find((p) => p.source === "pdl");
    expect(pdh?.originTime).toBe(day2Start);
    expect(pdl?.originTime).toBe(day2Start);
  });
});
