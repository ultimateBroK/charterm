"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ActivityIcon,
  CandlestickChartIcon,
  ListIcon,
  SparklesIcon,
  TrendingUpIcon,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnalyzePage } from "@/components/desk/analyze-page";
import { ForecastPageComponent } from "@/components/desk/forecast-page";
import { OverviewPage } from "@/components/desk/overview-page";
import { WatchlistPage } from "@/components/desk/watchlist-page";
import { useI18n } from "@/lib/i18n";

export function UnifiedTerminalPage() {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const searchParams = useSearchParams();

  const [activeTab, setActiveTab] = useState<string>("analyze");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "forecast" || tab === "scenarios") {
      setActiveTab("forecast");
    } else if (tab === "overview" || tab === "market") {
      setActiveTab("overview");
    } else if (tab === "watchlist" || tab === "matrix") {
      setActiveTab("watchlist");
    } else if (tab === "analyze" || tab === "chart") {
      setActiveTab("analyze");
    }
  }, [searchParams]);

  return (
    <div className="flex flex-col space-y-2.5 pb-4">
      {/* Top Main Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-1.5">
          <TabsList className="glass-chip p-0.5 rounded-lg border border-border/30 h-auto">
            <TabsTrigger value="analyze" className="text-xs gap-1.5 px-2.5 py-1 rounded-md data-[state=active]:bg-primary/10 data-[state=active]:text-primary font-medium data-[state=active]:font-semibold">
              <CandlestickChartIcon className="size-3.5 text-primary" />
              <span>{isVi ? "Biểu Đồ & SMC" : "Chart & SMC"}</span>
            </TabsTrigger>

            <TabsTrigger value="forecast" className="text-xs gap-1.5 px-2.5 py-1 rounded-md data-[state=active]:bg-primary/10 data-[state=active]:text-primary font-medium data-[state=active]:font-semibold">
              <TrendingUpIcon className="size-3.5 text-cyan-400" />
              <span>{isVi ? "Dự Báo Kịch Bản" : "Forecast"}</span>
            </TabsTrigger>

            <TabsTrigger value="overview" className="text-xs gap-1.5 px-2.5 py-1 rounded-md data-[state=active]:bg-primary/10 data-[state=active]:text-primary font-medium data-[state=active]:font-semibold">
              <ActivityIcon className="size-3.5 text-purple-400" />
              <span>{isVi ? "Tổng Quan" : "Overview"}</span>
            </TabsTrigger>

            <TabsTrigger value="watchlist" className="text-xs gap-1.5 px-2.5 py-1 rounded-md data-[state=active]:bg-primary/10 data-[state=active]:text-primary font-medium data-[state=active]:font-semibold">
              <ListIcon className="size-3.5 text-amber-400" />
              <span>{isVi ? "Danh Mục" : "Watchlist"}</span>
            </TabsTrigger>
          </TabsList>

          <span className="text-[10.5px] font-mono text-muted-foreground/70 hidden md:inline">
            {isVi ? "FX Research & Trading Terminal" : "Trading Terminal"}
          </span>
        </div>

        {/* Tab 1: Analyze & SMC Chart */}
        <TabsContent value="analyze" className="m-0 space-y-2.5">
          <AnalyzePage />
        </TabsContent>

        {/* Tab 2: Forecast & Scenarios */}
        <TabsContent value="forecast" className="m-0 space-y-2.5">
          <ForecastPageComponent />
        </TabsContent>

        {/* Tab 3: Market Overview */}
        <TabsContent value="overview" className="m-0 space-y-2.5">
          <OverviewPage />
        </TabsContent>

        {/* Tab 4: Full Watchlist */}
        <TabsContent value="watchlist" className="m-0 space-y-2.5">
          <WatchlistPage />
        </TabsContent>
      </Tabs>
    </div>
  );
}
