"use client";

import { Suspense, lazy } from "react";
import { useLocation } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
const Mt5Dashboard = lazy(() =>
  import("@/components/mt5/mt5-dashboard").then((m) => ({ default: m.Mt5Dashboard }))
);
const TradeJournalPage = lazy(() =>
  import("@/components/desk/trade-journal-page").then((m) => ({ default: m.TradeJournalPage }))
);
const ShadowAuditDashboard = lazy(() =>
  import("@/components/portfolio/shadow-audit-dashboard").then((m) => ({ default: m.ShadowAuditDashboard }))
);
export function PortfolioQuantPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const searchParams = new URLSearchParams(location.searchStr);

  // Legacy tab alias (quant) kept for old bookmarked ?tab= URLs
  // Tab alias support (backtest, quant, journal) kept for URLs
  const mainTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "shadow") return "shadow";
    if (tabParam === "backtest" || tabParam === "quant" || tabParam === "journal") return "journal";
    return "mt5";
  })();

  return (
    <div className="flex flex-col space-y-3 pb-4">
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
