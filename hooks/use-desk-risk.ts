"use client";

import { useDemo } from "@/lib/gate/use-demo";
import { useEffect, useMemo, useState } from "react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import { useRiskGuardConfig } from "@/hooks/use-risk-guard-config";
import { calculateRiskGuard } from "@/lib/mt5/risk-calc";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import { useI18n } from "@/lib/i18n";
import {
  DEFAULT_TRACKING_ACCOUNT,
  loadLabSettings,
  sanitizeTrackingAccountPreference,
  type LabSettings,
  type TrackingAccountPreference,
} from "@/lib/lab-settings";
import { proprAccountUrl as getProprAccountUrl } from "@/lib/propr/account-query";
import { adaptProprSnapshotToMt5 } from "@/lib/propr/mt5-adapter";
import type { ProprPortfolioSnapshot } from "@/lib/propr/types";

type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
  source?: string;
};

type ProprAccountApiResponse = ProprPortfolioSnapshot & {
  ok?: boolean;
};

export type DeskRiskState = {
  risk: RiskGuardCalculation | null;
  account: Mt5AccountSummary | null;
  isConnected: boolean;
  loading: boolean;
  provider: "mt5" | "propr";
  proprSnapshot: ProprPortfolioSnapshot | null;
  refreshPropr: () => void;
};

/**
 * Fetch live account & compute calculateRiskGuard() for StatusBar / DeskShell.
 * Obeys `settings.trackingAccount` ("auto" prioritizes live MT5 -> falls back to Propr;
 * "mt5" locks MT5; "propr" locks selected Propr Live account).
 */
export function useDeskRisk(): DeskRiskState {
  const { locale } = useI18n();
  const demo=useDemo();
  const { refreshIntervalMs, isAutoRefreshEnabled } = useMt5AutoRefresh();
  const mt5Conn = useMt5Connection();
  const [tracking, setTracking] = useState<TrackingAccountPreference>(DEFAULT_TRACKING_ACCOUNT);

  useEffect(() => {
    const loaded = loadLabSettings();
    setTracking(sanitizeTrackingAccountPreference(loaded.trackingAccount));
    const onSettingsChanged = (e: Event) => {
      const detail = (e as CustomEvent<LabSettings>).detail;
      if (detail?.trackingAccount) {
        setTracking(sanitizeTrackingAccountPreference(detail.trackingAccount));
      }
    };
    window.addEventListener("charterm:settings-changed", onSettingsChanged);
    return () => window.removeEventListener("charterm:settings-changed", onSettingsChanged);
  }, []);

  // Only poll full /api/mt5/account when the shared connection hub confirmed MT5 is live.
  // When MT5 is offline, zero background /api/mt5/account requests are fired.
  const shouldPollMt5 =
    tracking.mode !== "propr" && mt5Conn.isConnected && mt5Conn.provider === "mt5";
  const { data: mt5Data, loading: mt5Loading } = useDeskFetch<Mt5AccountResponse>(
    shouldPollMt5 ? "/api/mt5/account" : null,
    {
      refreshIntervalMs: isAutoRefreshEnabled ? refreshIntervalMs : 15_000,
      autoRefresh: shouldPollMt5,
      staleTime: 0,
    },
  );

  const mt5IsLive = Boolean(
    shouldPollMt5 &&
      mt5Data?.connected &&
      mt5Data.account &&
      (mt5Data.source === "mt5-mcp" || mt5Data.source === "live"),
  );

  const shouldPollPropr =
    tracking.mode !== "mt5" && mt5Conn.provider === "propr" && mt5Conn.isConnected;
  const proprUrl = shouldPollPropr
    ? getProprAccountUrl(tracking.proprAccountId)
    : null;

  const {
    data: proprData,
    loading: proprLoading,
    refetch: refetchPropr,
  } = useDeskFetch<ProprAccountApiResponse>(
    proprUrl,
    {
      // The connection hub already refreshes this query, including on reconnect.
      enabled: false,
    },
  );

  const adaptedPropr = useMemo(() => {
    if (!shouldPollPropr || !proprData?.configured || !proprData.selectedAccount) return null;
    return adaptProprSnapshotToMt5(proprData);
  }, [shouldPollPropr, proprData]);

  const activeAccount = demo ? demo.view.account : adaptedPropr
    ? adaptedPropr.account
    : shouldPollPropr && proprLoading && !mt5IsLive
      ? null
      : (mt5Data?.account ?? null);
  const activePositions = demo ? demo.view.positions : adaptedPropr ? adaptedPropr.positions : (mt5Data?.positions ?? []);
  const activeHistory = demo ? demo.view.history : adaptedPropr ? adaptedPropr.history : (mt5Data?.history ?? []);

  const { config: storedConfig } = useRiskGuardConfig(activeAccount ?? undefined);
  const effectiveConfig = adaptedPropr ? adaptedPropr.riskConfig : storedConfig;

  const risk = useMemo(() => {
    if (!activeAccount || activeAccount.server === "gate-demo") return null;
    return calculateRiskGuard(
      activeAccount,
      activeHistory,
      activePositions,
      effectiveConfig,
      locale === "vi" ? "vi" : "en",
    );
  }, [activeAccount, activeHistory, activePositions, effectiveConfig, locale]);

  return {
    risk,
    account: activeAccount,
    isConnected: Boolean(activeAccount && demo || adaptedPropr || mt5IsLive),
    loading: mt5Loading && proprLoading,
    provider: adaptedPropr ? "propr" : "mt5",
    proprSnapshot: adaptedPropr ? (proprData ?? null) : null,
    refreshPropr: refetchPropr,
  };
}
