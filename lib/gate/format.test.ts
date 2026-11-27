import { describe, expect, it } from "bun:test";
import { formatDate, formatDateTime, formatDateTimeSeconds, formatMoney } from "./format";
import type { GateFxRates } from "./types";

const FX: GateFxRates = {
  btcUsdt: 60000,
  usdVnd: 25800,
  spotPricesUsdt: { BTC: 60000, USDT: 1 },
  updatedAt: 1795804851394,
  fxFallback: false,
};

describe("Gate international ISO-8601 date & money formatters", () => {
  it("formats epoch seconds and milliseconds in YYYY-MM-DD HH:mm with 4-digit year", () => {
    const tsSec = 1794206707; // 2026-11-09 ...
    const tsMs = tsSec * 1000;

    expect(formatDate(tsSec)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatDateTime(tsSec)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(formatDateTime(tsMs)).toBe(formatDateTime(tsSec));
    expect(formatDateTimeSeconds(tsSec)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    // Invalid / non-positive timestamps return em-dash
    expect(formatDate(0)).toBe("—");
    expect(formatDateTime(-1)).toBe("—");
    expect(formatDateTime(Number.NaN)).toBe("—");
  });

  it("formats USDT, BTC, and VND cleanly without NaN", () => {
    expect(formatMoney(146.12, "USDT", FX)).toBe("$146.12");
    expect(formatMoney(-7.83, "USDT", FX, { signed: true })).toBe("-$7.83");
    expect(formatMoney(120, "BTC", FX)).toBe("0.002000 BTC");
    expect(formatMoney(10, "VND", FX)).toBe("258,000 ₫");
  });
});
