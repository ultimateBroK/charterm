import type { LotQuickLookupRow, StopPlacementOption } from "./types";

export const BALANCE_PRESETS = [5_000, 10_000, 25_000, 50_000, 100_000] as const;
export const RISK_PRESETS = [0.25, 0.5, 1.0] as const;
export const DAILY_GUARD_PCT = 2.0;

export interface ScaledStopProjection {
  riskUsd: number;
  lotSize: number;
  tp1Usd: number;
  tp2Usd: number;
  rrToTp1: number;
  rrToTp2: number;
}

export interface DcaRecoveryMath {
  accountLossPct: number;
  blownAccount: boolean;
  gainNeededPct: number | null;
  winsNeededAt2R: number | null;
  guardMultiple: number;
  exceedsDailyGuard: boolean;
}

export function sanitizePositiveNumber(
  value: number,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!Number.isFinite(value) || value <= 0) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export function scaleStopOption(
  option: StopPlacementOption,
  baseRiskUsd: number,
  customBalance: number,
  customRiskPercent: number,
): ScaledStopProjection {
  const safeBalance = sanitizePositiveNumber(customBalance, 10_000, 100, 100_000_000);
  const safeRiskPct = sanitizePositiveNumber(customRiskPercent, 0.5, 0.1, 10);
  const riskUsd = Number(((safeBalance * safeRiskPct) / 100).toFixed(2));
  const rrToTp1 = Number.isFinite(option.rrToTp1) && option.rrToTp1 > 0 ? option.rrToTp1 : 0;
  const rrToTp2 = rrToTp1 > 0 ? Number((rrToTp1 * 1.5).toFixed(2)) : 0;

  if (!Number.isFinite(option.stopDistance) || option.stopDistance <= 0 || !Number.isFinite(option.lotSize) || option.lotSize <= 0) {
    return {
      riskUsd,
      lotSize: 0,
      tp1Usd: Number((riskUsd * rrToTp1).toFixed(2)),
      tp2Usd: Number((riskUsd * rrToTp2).toFixed(2)),
      rrToTp1,
      rrToTp2,
    };
  }

  const ratio = Number.isFinite(baseRiskUsd) && baseRiskUsd > 0 ? riskUsd / baseRiskUsd : 1;
  const rawLot = option.lotSize * ratio;
  const lotSize = Number.isFinite(rawLot) && rawLot > 0 ? Number(Math.max(0.01, rawLot).toFixed(3)) : 0;

  return {
    riskUsd,
    lotSize,
    tp1Usd: Number((riskUsd * rrToTp1).toFixed(2)),
    tp2Usd: Number((riskUsd * rrToTp2).toFixed(2)),
    rrToTp1,
    rrToTp2,
  };
}

export function findClosestStopColumnIndex(
  quickLotTable: LotQuickLookupRow[],
  stopDistance: number,
): number {
  const firstRow = quickLotTable[0];
  if (!firstRow || firstRow.lotsByStopDistance.length === 0) return -1;
  if (!Number.isFinite(stopDistance) || stopDistance <= 0) return -1;

  let bestIdx = 0;
  let bestDiff = Math.abs(firstRow.lotsByStopDistance[0]!.stopDistance - stopDistance);
  for (let i = 1; i < firstRow.lotsByStopDistance.length; i++) {
    const diff = Math.abs(firstRow.lotsByStopDistance[i]!.stopDistance - stopDistance);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function computeDcaRecoveryMath(
  accountLossPct: number,
  plannedRiskPct: number,
  rewardR = 2.0,
): DcaRecoveryMath {
  const safeLossPct = Number.isFinite(accountLossPct) && accountLossPct > 0 ? accountLossPct : 0;
  const safeRiskPct = sanitizePositiveNumber(plannedRiskPct, 0.5, 0.1, 10);
  const safeRewardR = sanitizePositiveNumber(rewardR, 2.0, 0.5, 10);
  const guardMultiple = Number((safeLossPct / DAILY_GUARD_PCT).toFixed(2));
  const exceedsDailyGuard = safeLossPct > DAILY_GUARD_PCT;

  if (safeLossPct >= 100) {
    return {
      accountLossPct: Number(safeLossPct.toFixed(2)),
      blownAccount: true,
      gainNeededPct: null,
      winsNeededAt2R: null,
      guardMultiple,
      exceedsDailyGuard: true,
    };
  }

  const lossFraction = safeLossPct / 100;
  const gainNeededPct = Number(((lossFraction / (1 - lossFraction)) * 100).toFixed(2));
  const gainPerWinPct = safeRiskPct * safeRewardR;
  const winsNeededAt2R = gainPerWinPct > 0 ? Math.ceil(gainNeededPct / gainPerWinPct) : null;

  return {
    accountLossPct: Number(safeLossPct.toFixed(2)),
    blownAccount: false,
    gainNeededPct,
    winsNeededAt2R,
    guardMultiple,
    exceedsDailyGuard,
  };
}
