import { describe, it, expect } from "bun:test";
import {
  formatCurrency,
  formatTradePrice,
  getPipMetrics,
  formatPip,
  formatDuration,
  formatPercentage,
  formatUiNumber,
  formatUiPercent,
} from "./index";

describe("Formatting Kernel", () => {
  describe("formatCurrency", () => {
    it("formats standard positive values", () => {
      expect(formatCurrency(1234.56)).toBe("$1,234.56");
      expect(formatCurrency(1234.56, { showSign: true })).toBe("+$1,234.56");
    });

    it("formats negative values correctly", () => {
      expect(formatCurrency(-500)).toBe("-$500.00");
      expect(formatCurrency(-24.84, { showSign: true })).toBe("-$24.84");
      expect(formatCurrency(-0.0001)).toBe("$0.00");
      expect(formatCurrency(-0.0001, { showSign: true })).toBe("$0.00");
    });
    it("handles roundWhole and custom currency symbols", () => {
      expect(formatCurrency(1500.8, { roundWhole: true })).toBe("$1,501");
      expect(formatCurrency(1500.8, { roundWhole: true, currencySymbol: "€" })).toBe("€1,501");
    });

    it("handles edge cases and invalid numbers", () => {
      expect(formatCurrency(NaN)).toBe("$0.00");
      expect(formatCurrency(null)).toBe("$0.00");
      expect(formatCurrency(undefined)).toBe("$0.00");
      expect(formatCurrency(0)).toBe("$0.00");
    });
  });

  describe("getPipMetrics and formatPip", () => {
    it("distinguishes gold from standard forex", () => {
      const gold = getPipMetrics("XAUUSD");
      expect(gold.isGold).toBe(true);
      expect(gold.pipSize).toBe(0.1);
      expect(gold.unit).toBe("pts");

      const eur = getPipMetrics("EURUSD");
      expect(eur.isGold).toBe(false);
      expect(eur.pipSize).toBe(0.0001);
      expect(eur.unit).toBe("pips");
    });

    it("formats pip differences accurately", () => {
      expect(formatPip(0.0025, "EURUSD", { includeUnit: true })).toBe("25.0 pips");
      expect(formatPip(-1.5, "XAUUSD", { includeUnit: true })).toBe("-15.0 pts");
    });
  });

  describe("formatDuration", () => {
    it("formats minutes", () => {
      expect(formatDuration(45, "m")).toBe("45m");
      expect(formatDuration(120, "m")).toBe("2h");
      expect(formatDuration(365, "m")).toBe("6h 5m");
    });

    it("formats milliseconds", () => {
      expect(formatDuration(45 * 60 * 1000, "ms")).toBe("45m");
      expect(formatDuration(125 * 60 * 1000, "ms")).toBe("2h 5m");
    });

    it("handles invalid or zero", () => {
      expect(formatDuration(0)).toBe("0m");
      expect(formatDuration(-10)).toBe("0m");
    });
  });

  describe("formatPercentage", () => {
    it("formats percentage properly", () => {
      expect(formatPercentage(5.234)).toBe("5.23%");
      expect(formatPercentage(5.234, { showSign: true })).toBe("+5.23%");
      expect(formatPercentage(-12.5)).toBe("-12.50%");
      expect(formatPercentage(NaN)).toBe("0.00%");
    });
  });

  describe("formatTradePrice", () => {
    it("rounds XAUUSD prices cleanly to 2 decimal places", () => {
      expect(formatTradePrice(3762.3, "XAUUSD")).toBe("3762.30");
      expect(formatTradePrice(3780.4999999999995, "XAUUSD")).toBe("3780.50");
      expect(formatTradePrice(3755.6999999999994, "XAUUSD")).toBe("3755.70");
      expect(formatTradePrice(3778.313097, "XAUUSD")).toBe("3778.31");
    });

    it("preserves instrument precision for FX pairs and handles invalid prices", () => {
      expect(formatTradePrice(1.085, "EURUSD")).toBe("1.08500");
      expect(formatTradePrice(154.1234, "USDJPY")).toBe("154.123");
      expect(formatTradePrice(undefined, "XAUUSD")).toBe("—");
      expect(formatTradePrice(0, "XAUUSD")).toBe("—");
      expect(formatTradePrice(NaN, "XAUUSD")).toBe("—");
    });
  });

  describe("formatUiNumber and formatUiPercent", () => {
    it("formats finite numbers consistently with en-US grouping and tabular decimals", () => {
      expect(formatUiNumber(12345.678, 2)).toBe("12,345.68");
      expect(formatUiNumber(1000)).toBe("1,000");
      expect(formatUiNumber(null)).toBe("—");
      expect(formatUiNumber(Number.NaN)).toBe("—");
    });

    it("formats percents with explicit sign option", () => {
      expect(formatUiPercent(3.456, 1, true)).toBe("+3.5%");
      expect(formatUiPercent(-2.1, 1, true)).toBe("-2.1%");
      expect(formatUiPercent(0, 2, true)).toBe("0.00%");
      expect(formatUiPercent(undefined)).toBe("—");
    });
  });
});
