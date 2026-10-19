"use client";

import { useMemo } from "react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import { calculateRiskGuard } from "@/lib/mt5/risk-calc";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";

type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
};

export type DeskRiskState = {
  risk: RiskGuardCalculation | null;
  loading: boolean;
};

/**
 * Fetch MT5 account & tính pure calculateRiskGuard().
 * Thay thế hook useProgression cũ — loại bỏ hoàn toàn hệ thống gamified (XP, Quests, Streaks).
 */
export function useDeskRisk(): DeskRiskState {
  const { data, loading } = useDeskFetch<Mt5AccountResponse>(
    "/api/mt5/account",
    { refreshIntervalMs: 60_000, autoRefresh: true }
  );

  const risk = useMemo(() => {
    if (!data?.account) return null;
    return calculateRiskGuard(
      data.account,
      data.history ?? [],
      data.positions ?? [],
    );
  }, [data]);

  return { risk, loading };
}
