"use client";

import { Suspense, lazy, useCallback } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import { PortfolioMt5Provider, useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { AccountSpine } from "@/components/portfolio/account-spine";

const Mt5Dashboard = lazy(() =>
  import("@/components/mt5/mt5-dashboard").then((m) => ({ default: m.Mt5Dashboard }))
);
const TradeJournalPage = lazy(() =>
  import("@/components/desk/trade-journal-page").then((m) => ({ default: m.TradeJournalPage }))
);
const ShadowAuditDashboard = lazy(() =>
  import("@/components/portfolio/shadow-audit-dashboard").then((m) => ({ default: m.ShadowAuditDashboard }))
);

function PortfolioContent() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.searchStr);
  const shared = useOptionalPortfolioMt5Data();

  // Legacy tab alias (backtest, quant, journal) kept for old bookmarked ?tab= URLs
  const mainTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "shadow") return "shadow";
    if (tabParam === "backtest" || tabParam === "quant" || tabParam === "journal") return "journal";
    return "mt5";
  })();

  const handleOpenRules = useCallback(() => {
    navigate({ to: "/portfolio", search: { subtab: "rules" } as any });
  }, [navigate]);

  return (
    <div className="flex flex-col space-y-2.5 pb-4 min-w-0">
      {shared && (
        <AccountSpine
          account={shared.account}
          positions={shared.positions}
          history={shared.history}
          risk={shared.risk}
          biasReport={shared.biasReport}
          source={shared.source}
          isLiveConnected={shared.isLiveConnected}
          onOpenRules={handleOpenRules}
        />
      )}
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8 text-xs text-muted-foreground animate-pulse">
            {isVi ? "Đang tải dữ liệu..." : "Loading data..."}
          </div>
        }
      >
        {mainTab === "mt5" && <Mt5Dashboard />}
        {mainTab === "journal" && <TradeJournalPage />}
        {mainTab === "shadow" && <ShadowAuditDashboard />}
      </Suspense>
    </div>
  );
}

export function PortfolioQuantPage() {
  return (
    <PortfolioMt5Provider>
      <PortfolioContent />
    </PortfolioMt5Provider>
  );
}
