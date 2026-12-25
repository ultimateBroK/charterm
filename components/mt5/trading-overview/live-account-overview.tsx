"use client";

import React, { useMemo } from "react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import type { BehavioralAuditReport } from "@/lib/desk/behavioral-bias-engine";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { cn } from "@/lib/utils";
import { isProprAccount } from "@/lib/propr/volume-unit";
import { AccountPulseBand } from "./account-pulse-band";
import { OverviewPrimaryStage } from "./overview-primary-stage";
import { OverviewTacticalRail } from "./overview-tactical-rail";

export interface LiveAccountOverviewProps {
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  risk: RiskGuardCalculation;
  biasReport: BehavioralAuditReport;
  source: string;
  isLiveConnected: boolean;
  isVi: boolean;
  onNavigateTab?: (tab: "positions" | "history" | "rules") => void;
  onOpenAnalytics?: (
    lens: "charts" | "calendar" | "performance" | "radars" | "strategy",
  ) => void;
  onOpenShadow?: () => void;
  className?: string;
}

export function LiveAccountOverview({
  account,
  positions,
  history,
  risk,
  biasReport,
  source,
  isLiveConnected,
  isVi,
  onNavigateTab,
  onOpenAnalytics,
  onOpenShadow,
  className,
}: LiveAccountOverviewProps) {
  const isMock =
    source === "demo" || (!isLiveConnected && account.login === 88492015);

  const overview = useMemo(
    () => calculateTradingOverview(history, positions, account, 3, isMock),
    [history, positions, account, isMock],
  );

  return (
    <div className={cn("flex flex-col gap-3 min-w-0 lg:flex-1 lg:min-h-0", className)}>
      <AccountPulseBand
        account={account}
        positions={positions}
        history={history}
        risk={risk}
        overview={overview}
        source={source}
        isLiveConnected={isLiveConnected}
        isVi={isVi}
        onOpenRules={onNavigateTab ? () => onNavigateTab("rules") : undefined}
        className="shrink-0"
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch xl:flex-1 xl:min-h-[440px]">
        <OverviewPrimaryStage
          account={account}
          risk={risk}
          overview={overview}
          isVi={isVi}
          onOpenAnalytics={onOpenAnalytics}
          className="lg:max-xl:h-[440px] xl:col-span-8"
        />
        <OverviewTacticalRail
          positions={positions}
          biasReport={biasReport}
          overview={overview}
          isVi={isVi}
          isPropr={isProprAccount(account, source)}
          onNavigateTab={onNavigateTab}
          onOpenShadow={onOpenShadow}
          className="xl:col-span-4"
        />
      </div>
    </div>
  );
}
