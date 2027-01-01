"use client";

import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import {
  PortfolioMt5Provider,
  useOptionalPortfolioMt5Data,
} from "@/lib/mt5/use-mt5-portfolio-data";
import { AccountSpine } from "@/components/portfolio/account-spine";
import { Skeleton } from "@/components/ui/skeleton";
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

function PortfolioLoadingSkeleton() {
  return (
    <div className="flex flex-1 min-h-0 flex-col gap-3" role="status" aria-busy="true">
      <Skeleton className="h-10 w-full rounded-lg shrink-0" />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 shrink-0">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 flex-1 min-h-[400px]">
        <Skeleton className="xl:col-span-8 min-h-[320px] rounded-xl" />
        <Skeleton className="xl:col-span-4 min-h-[320px] rounded-xl" />
      </div>
    </div>
  );
}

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

  const subtabParam = searchParams?.get("subtab") || searchParams?.get("tab") || "";
  const isLiveOverview = mainTab === "mt5" &&
    !["positions", "history", "analytics", "strategy", "calendar", "rules", "integrations"].includes(subtabParam);
  const isInitialAccountLoading = Boolean(shared && mainTab !== "gate" && shared.initialLoading);

  const handleOpenRules = useCallback(() => {
    navigate({
      to: "/portfolio",
      search: (prev) => {
        const next: Record<string, unknown> = { subtab: "rules" };
        if (prev?.mode === "demo" || prev?.mode === "exness") next.mode = prev.mode;
        return next;
      },
    });
  }, [navigate]);

  const handleOpenShadow = useCallback(() => {
    navigate({
      to: "/portfolio",
      search: (prev) => {
        const next: Record<string, unknown> = { tab: "shadow" };
        if (prev?.mode === "demo" || prev?.mode === "exness") next.mode = prev.mode;
        return next;
      },
    });
  }, [navigate]);

  return (
    <div
      data-amoled-cards="true"
      className="desk-page-width flex flex-col space-y-1.5 pb-0 min-w-0 px-0! lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden"
    >
      {isInitialAccountLoading ? (
        <PortfolioLoadingSkeleton />
      ) : (
        <>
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
                  ? "shrink-0 min-w-0 sm:sticky sm:top-0 sm:z-30 bg-background lg:static"
                  : "shrink-0"
              }
            />
          )}
          <Suspense
            fallback={
              <div className="flex flex-1 min-h-0 flex-col gap-2 p-2" role="status">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="flex-1 min-h-64 w-full rounded-xl" />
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
        </>
      )}
    </div>
  );
}

export function PortfolioQuantPage() {
  const showAccounts = useLocation({
    select: (location) => location.pathname === "/portfolio" &&
      new URLSearchParams(location.searchStr).get("tab") !== "gate",
  });
  return (
    <PortfolioMt5Provider enabled={showAccounts}>
      <PortfolioContent />
    </PortfolioMt5Provider>
  );
}
