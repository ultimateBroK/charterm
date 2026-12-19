"use client";

import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import {
  PortfolioMt5Provider,
  useOptionalPortfolioMt5Data,
} from "@/lib/mt5/use-mt5-portfolio-data";
import { AccountSpine } from "@/components/portfolio/account-spine";
import { SubtabTransitionStage } from "@/components/shell/page-transition-stage";

const SPINE_COLLAPSED_STORAGE_KEY = "charterm:portfolio-spine-collapsed";
const PORTFOLIO_TAB_ORDER = ["mt5", "journal", "shadow", "gate"] as const;

const Mt5Dashboard = lazy(() =>
  import("@/components/mt5/mt5-dashboard").then((m) => ({
    default: m.Mt5Dashboard,
  })),
);
const TradeJournalPage = lazy(() =>
  import("@/components/desk/trade-journal-page").then((m) => ({
    default: m.TradeJournalPage,
  })),
);
const ShadowAuditDashboard = lazy(() =>
  import("@/components/portfolio/shadow-audit-dashboard").then((m) => ({
    default: m.ShadowAuditDashboard,
  })),
);
const GateFinanceDashboard = lazy(() =>
  import("@/components/gate/gate-finance-dashboard").then((m) => ({
    default: m.GateFinanceDashboard,
  })),
);

function PortfolioContent() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.searchStr);
  const shared = useOptionalPortfolioMt5Data();
  // Default to compact 1-line spine on non-overview portfolio views to maximize workspace height
  const [spineCollapsed, setSpineCollapsed] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SPINE_COLLAPSED_STORAGE_KEY);
      if (saved === "0") setSpineCollapsed(false);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSpine = useCallback(() => {
    setSpineCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SPINE_COLLAPSED_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Legacy tab alias (backtest, quant, journal, propr) kept for old bookmarked ?tab= URLs
  const mainTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "gate") return "gate";
    if (tabParam === "shadow") return "shadow";
    if (tabParam === "backtest" || tabParam === "quant" || tabParam === "journal") {
      return "journal";
    }
    return "mt5";
  })();

  const subtabParam = searchParams ? searchParams.get("subtab") : null;
  const isLiveOverview =
    mainTab === "mt5" && (!subtabParam || subtabParam === "overview");

  const handleOpenRules = useCallback(() => {
    navigate({ to: "/portfolio", search: { subtab: "rules" } as any });
  }, [navigate]);

  const handleOpenShadow = useCallback(() => {
    navigate({ to: "/portfolio", search: { tab: "shadow" } as any });
  }, [navigate]);

  return (
    <div
      data-amoled-cards="true"
      className="flex flex-col space-y-1.5 pb-0 min-w-0 lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden"
    >
      {shared && mainTab !== "gate" && !isLiveOverview && (
        <AccountSpine
          account={shared.account}
          positions={shared.positions}
          history={shared.history}
          risk={shared.risk}
          biasReport={shared.biasReport}
          source={shared.source}
          isLiveConnected={shared.isLiveConnected}
          onOpenRules={handleOpenRules}
          collapsed={spineCollapsed}
          className={
            spineCollapsed
              ? "shrink-0 sticky top-0 z-30 w-auto! -mx-1.5 -mt-1.5 px-1.5 pt-1.5 pb-1.5 bg-background/92 backdrop-blur-xl border-b border-border/40 dark:border-white/[0.06] lg:static lg:w-full! lg:mx-0 lg:mt-0 lg:px-0 lg:pt-0 lg:pb-0 lg:bg-transparent lg:backdrop-blur-none lg:border-b-0"
              : "shrink-0"
          }
        />
      )}
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8 text-xs text-muted-foreground animate-pulse">
            {isVi ? "Đang tải dữ liệu..." : "Loading data..."}
          </div>
        }
      >
        <SubtabTransitionStage
          tabKey={mainTab}
          order={PORTFOLIO_TAB_ORDER}
          className="flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden"
        >
          {mainTab === "mt5" && (
            <Mt5Dashboard
              spineCollapsed={spineCollapsed}
              onToggleSpine={toggleSpine}
              onOpenShadow={handleOpenShadow}
            />
          )}
          {mainTab === "gate" && <GateFinanceDashboard />}
          {mainTab === "journal" && <TradeJournalPage />}
          {mainTab === "shadow" && <ShadowAuditDashboard />}
        </SubtabTransitionStage>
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
