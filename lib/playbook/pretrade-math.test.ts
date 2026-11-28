import { describe, expect, it } from "bun:test";
import type { LotQuickLookupRow, StopPlacementOption } from "./types";
import {
  computeDcaRecoveryMath,
  findClosestStopColumnIndex,
  sanitizePositiveNumber,
  scaleStopOption,
} from "./pretrade-math";

const BASE_OPTION: StopPlacementOption = {
  id: "structure",
  nameVi: "Sau cấu trúc",
  nameEn: "Beyond structure",
  formulaVi: "Sau swing gần nhất + đệm ATR",
  formulaEn: "Beyond the nearest swing plus an ATR buffer",
  stopPrice: 3644.65,
  stopDistance: 5.62,
  lotSize: 0.096,
  rrToTp1: 2.0,
};

describe("pretrade-math", () => {
  it("clamps and falls back safely for zero, negative, or NaN inputs", () => {
    expect(sanitizePositiveNumber(Number.NaN, 10_000, 100, 10_000_000)).toBe(10_000);
    expect(sanitizePositiveNumber(-500, 10_000, 100, 10_000_000)).toBe(10_000);
    expect(sanitizePositiveNumber(0, 0.5, 0.1, 5)).toBe(0.5);
    expect(sanitizePositiveNumber(0.05, 0.5, 0.1, 5)).toBe(0.1);
    expect(sanitizePositiveNumber(25, 0.5, 0.1, 5)).toBe(5);
  });

  it("scales lot size and projected SL/TP1/TP2 USD linearly with custom balance and risk %", () => {
    // Base risk was $50 ($10,000 * 0.5%). Custom is $250 ($25,000 * 1.0%) -> 5x lot.
    const scaled = scaleStopOption(BASE_OPTION, 50, 25_000, 1.0);
    expect(scaled.riskUsd).toBe(250);
    expect(scaled.lotSize).toBeCloseTo(0.48, 3);
    expect(scaled.tp1Usd).toBeCloseTo(500, 1);
    expect(scaled.tp2Usd).toBeCloseTo(750, 1);
  });

  it("guards zero baseRiskUsd and zero stopDistance without producing Infinity or NaN", () => {
    const zeroStop: StopPlacementOption = { ...BASE_OPTION, stopDistance: 0, lotSize: 0, rrToTp1: 0 };
    const scaled = scaleStopOption(zeroStop, 0, 10_000, 0.5);
    expect(Number.isFinite(scaled.lotSize)).toBe(true);
    expect(scaled.lotSize).toBe(0);
    expect(Number.isFinite(scaled.tp1Usd)).toBe(true);
  });

  it("finds the closest stop column index in quickLotTable and returns -1 for empty/invalid inputs", () => {
    const table: LotQuickLookupRow[] = [
      {
        accountBalance: 10_000,
        riskPercent: 0.5,
        riskUsd: 50,
        lotsByStopDistance: [
          { stopDistance: 3, stopLabel: "3", lotSize: 0.167 },
          { stopDistance: 5, stopLabel: "5", lotSize: 0.1 },
          { stopDistance: 8, stopLabel: "8", lotSize: 0.063 },
          { stopDistance: 12, stopLabel: "12", lotSize: 0.042 },
        ],
      },
    ];
    expect(findClosestStopColumnIndex(table, 5.62)).toBe(1);
    expect(findClosestStopColumnIndex(table, 9.8)).toBe(2);
    expect(findClosestStopColumnIndex([], 5)).toBe(-1);
    expect(findClosestStopColumnIndex(table, 0)).toBe(-1);
  });

  it("computes DCA recovery gain % and 2R wins needed, guarding blown accounts (>= 100%)", () => {
    const normal = computeDcaRecoveryMath(5.64, 0.5, 2.0);
    expect(normal.blownAccount).toBe(false);
    expect(normal.gainNeededPct).toBeCloseTo(5.98, 2);
    expect(normal.winsNeededAt2R).toBe(6);
    expect(normal.guardMultiple).toBeCloseTo(2.82, 2);

    const blown = computeDcaRecoveryMath(100, 0.5, 2.0);
    expect(blown.blownAccount).toBe(true);
    expect(blown.gainNeededPct).toBeNull();
    expect(blown.winsNeededAt2R).toBeNull();

    const overBlown = computeDcaRecoveryMath(145, 0.5, 2.0);
    expect(overBlown.blownAccount).toBe(true);
    expect(overBlown.gainNeededPct).toBeNull();
  });
});
