import { describe, it, expect } from "bun:test";
import {
  formatCurrency,
  getPipMetrics,
  formatPip,
  formatDuration,
  formatPercentage,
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
});
