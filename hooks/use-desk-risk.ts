"use client";

import { useMemo } from "react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import { useRiskGuardConfig } from "@/hooks/use-risk-guard-config";
import { calculateRiskGuard } from "@/lib/mt5/risk-calc";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { useI18n } from "@/lib/i18n";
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
  const { locale } = useI18n();
  const { refreshIntervalMs, isAutoRefreshEnabled } = useMt5AutoRefresh();
  const { data, loading } = useDeskFetch<Mt5AccountResponse>(
    "/api/mt5/account",
    {
      refreshIntervalMs: isAutoRefreshEnabled ? refreshIntervalMs : 15_000,
      autoRefresh: true,
      staleTime: 0,
    }
  );

  const { config } = useRiskGuardConfig(data?.account);

  const risk = useMemo(() => {
    if (!data?.account) return null;
    return calculateRiskGuard(
      data.account,
      data.history ?? [],
      data.positions ?? [],
      config,
      locale === "vi" ? "vi" : "en"
    );
  }, [data, config, locale]);

  return { risk, loading };
}
