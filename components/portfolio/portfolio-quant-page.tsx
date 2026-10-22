"use client";

import { Suspense, lazy } from "react";
import { useLocation } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
const Mt5Dashboard = lazy(() =>
  import("@/components/mt5/mt5-dashboard").then((m) => ({ default: m.Mt5Dashboard }))
);
const BacktestPageComponent = lazy(() =>
  import("@/components/desk/backtest-page").then((m) => ({ default: m.BacktestPageComponent }))
);
export function PortfolioQuantPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const searchParams = new URLSearchParams(location.searchStr);

  // Legacy tab alias (quant) kept for old bookmarked ?tab= URLs
  const mainTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "backtest" || tabParam === "quant") return "backtest";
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
        {mainTab === "backtest" && <BacktestPageComponent />}
      </Suspense>
    </div>
  );
}
