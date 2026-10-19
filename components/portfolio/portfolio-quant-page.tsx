"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { WalletIcon, BookOpenIcon } from "lucide-react";
import { Mt5Dashboard } from "@/components/mt5/mt5-dashboard";
import { BacktestPageComponent } from "@/components/desk/backtest-page";
import { cn } from "@/lib/utils";

const PORTFOLIO_TABS = [
  { id: "mt5", label: "MT5 Live Terminal & Vị Thế", href: "/portfolio", icon: WalletIcon },
  { id: "backtest", label: "Nhật Ký & Backtest Quỹ", href: "/portfolio?tab=backtest", icon: BookOpenIcon },
];

export function PortfolioQuantPage() {
  const searchParams = useSearchParams();

  // Legacy tab alias (quant) kept for old bookmarked ?tab= URLs
  const mainTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "backtest" || tabParam === "quant") return "backtest";
    return "mt5";
  })();

  return (
    <div className="flex flex-col space-y-3 pb-4">
      {/* Subtab Navigation Bar */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl border border-border/50 bg-card/60 backdrop-blur-md w-fit">
        {PORTFOLIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = mainTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                isActive
                  ? "bg-primary text-black shadow-xs font-bold"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Render active subpage view directly */}
      {mainTab === "mt5" && <Mt5Dashboard />}
      {mainTab === "backtest" && <BacktestPageComponent />}
    </div>
  );
}
