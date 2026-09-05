"use client";

import { useSearchParams } from "next/navigation";

import { Mt5Dashboard } from "@/components/mt5/mt5-dashboard";
import { BacktestPageComponent } from "@/components/desk/backtest-page";

export function PortfolioQuantPage() {
  const searchParams = useSearchParams();

  // Legacy tab alias (quant) kept for old bookmarked ?tab= URLs
  const mainTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "backtest" || tabParam === "quant") return "backtest";
    return "mt5";
  })();

  return (
    <div className="flex flex-col space-y-2 pb-4">
      {/* Render active subpage view directly */}
      {mainTab === "mt5" && <Mt5Dashboard />}
      {mainTab === "backtest" && <BacktestPageComponent />}
    </div>
  );
}
