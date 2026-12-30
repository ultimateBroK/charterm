import { describe, expect, it } from "bun:test";
import {
  formatCompactSignedUsd,
  formatProfitFactor,
  formatCompactUsdCell,
  formatUsdAxisTick,
} from "./format";

describe("trading-ui formatters at high balances", () => {
  it("formats compact signed USD with grouping and M/B/T suffixes", () => {
    expect(formatCompactSignedUsd(0)).toBe("$0.0");
    expect(formatCompactSignedUsd(122_983.75, 2)).toBe("+$122,984");
    expect(formatCompactSignedUsd(-95_848.75, 2)).toBe("-$95,849");
    expect(formatCompactSignedUsd(1_250_000)).toBe("+$1.25M");
    expect(formatCompactSignedUsd(-10_500_000)).toBe("-$10.5M");
    expect(formatCompactSignedUsd(2_400_000_000)).toBe("+$2.40B");
  });

  it("formats compact cells cleanly across k/M/B/T", () => {
    expect(formatCompactUsdCell(122_983.75)).toBe("+$123k");
    expect(formatCompactUsdCell(1_250_000)).toBe("+$1.25M");
    expect(formatCompactUsdCell(-10_122_983.75)).toBe("-$10.1M");
  });

  it("formats axis ticks with distinct precision across account magnitudes", () => {
    // Profit mode: $0 to $122.9k
    expect(formatUsdAxisTick(0, { span: 122_983.75, ticks: 4 })).toBe("$0");
    expect(formatUsdAxisTick(50_000, { span: 122_983.75, ticks: 4 })).toBe("$50k");
    expect(formatUsdAxisTick(150_000, { span: 122_983.75, ticks: 4 })).toBe("$150k");

    // Equity mode: $10M account with ~$123k swing -> distinct 2-decimal M ticks
    expect(formatUsdAxisTick(10_000_000, { span: 122_983.75, ticks: 4 })).toBe("$10.00M");
    expect(formatUsdAxisTick(10_050_000, { span: 122_983.75, ticks: 4 })).toBe("$10.05M");
    expect(formatUsdAxisTick(10_150_000, { span: 122_983.75, ticks: 4 })).toBe("$10.15M");

    // Tiny $500 swing on $10M account -> full grouped integers stay unique
    expect(formatUsdAxisTick(10_000_200, { span: 500, ticks: 4 })).toBe("$10,000,200");

    // Billions
    expect(formatUsdAxisTick(1_500_000_000, { span: 500_000_000, ticks: 4 })).toBe("$1.5B");
  });
});

it("formats empty, lossless and finite profit factors consistently", () => {
  expect(formatProfitFactor(undefined, 0, 0, 0)).toBe("—");
  expect(formatProfitFactor(99, 1, 1, 0)).toBe("∞");
  expect(formatProfitFactor(1.5, 3, 2, 1)).toBe("1.50");
});
