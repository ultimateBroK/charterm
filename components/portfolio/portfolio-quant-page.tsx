"use client";

import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { Mt5Dashboard } from "@/components/mt5/mt5-dashboard";
import { BacktestPageComponent } from "@/components/desk/backtest-page";

export function PortfolioQuantPage() {
  const pathname = usePathname() || "/portfolio";
  const searchParams = useSearchParams();

  const mainTab = useMemo(() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "backtest" || tabParam === "quant" || pathname === "/backtest") {
      return "backtest";
    }
    return "mt5";
  }, [pathname, searchParams]);

  return (
    <div className="flex flex-col space-y-2 pb-4">
      {/* Render active subpage view directly */}
      {mainTab === "mt5" && <Mt5Dashboard />}
      {mainTab === "backtest" && <BacktestPageComponent />}
    </div>
  );
}
