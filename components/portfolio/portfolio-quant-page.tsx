"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FlaskConicalIcon,
  SparklesIcon,
  WalletIcon,
} from "lucide-react";

import { Mt5Dashboard } from "@/components/mt5/mt5-dashboard";
import { BacktestPageComponent } from "@/components/desk/backtest-page";
import { useI18n } from "@/lib/i18n";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/desk/page-header";
import { Button } from "@/components/ui/button";

export function PortfolioQuantPage() {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const searchParams = useSearchParams();

  const [mainTab, setMainTab] = useState<string>("mt5");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "backtest" || tab === "quant") {
      setMainTab("backtest");
    } else if (tab === "mt5" || tab === "live") {
      setMainTab("mt5");
    }
  }, [searchParams]);

  return (
    <div className="flex flex-col space-y-3 pb-6">
      {/* Page Header */}
      <PageHeader
        title={t.nav.portfolio || (isVi ? "Tài Khoản & Lab (Portfolio)" : "Portfolio & Quant")}
        description={
          isVi
            ? "Theo dõi tài khoản MT5 live, bảng lệnh mở, lịch sử giao dịch và phòng lab kiểm thử chiến lược định lượng"
            : "Live MT5 broker bridge, position monitoring, and quantitative strategy backtesting engine"
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/chat?q=get_risk_exposure">
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-xs text-primary glass-chip border-transparent hover:bg-primary/10"
              >
                <SparklesIcon className="size-3.5 text-primary animate-pulse" />
                <span>{t.common.askChat}</span>
              </Button>
            </Link>
          </div>
        }
      />

      {/* Main Switcher: MT5 Live vs Quant Backtester */}
      <Tabs value={mainTab} onValueChange={setMainTab} className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2">
          <TabsList className="glass-chip p-1 rounded-xl">
            <TabsTrigger value="mt5" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <WalletIcon className="size-3.5 text-emerald-400" />
              <span>{isVi ? "MT5 Live Execution" : "MT5 Live Account"}</span>
              <span className="ml-1 text-[9px] font-mono px-1 py-0.2 bg-emerald-500/20 text-emerald-400 rounded">
                LIVE
              </span>
            </TabsTrigger>

            <TabsTrigger value="backtest" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <FlaskConicalIcon className="size-3.5 text-purple-400" />
              <span>{isVi ? "Quant & Backtest Lab" : "Strategy Backtester"}</span>
            </TabsTrigger>
          </TabsList>

          <span className="text-[11px] font-mono text-muted-foreground hidden sm:inline">
            {isVi ? "Thực thi & Kiểm thử định lượng" : "Execution & Quantitative Testing"}
          </span>
        </div>

        {/* Tab 1: MT5 Live Execution */}
        <TabsContent value="mt5" className="space-y-4 m-0">
          <Mt5Dashboard />
        </TabsContent>

        {/* Tab 2: Quant & Backtest Lab */}
        <TabsContent value="backtest" className="space-y-4 m-0">
          <BacktestPageComponent />
        </TabsContent>
      </Tabs>
    </div>
  );
}
