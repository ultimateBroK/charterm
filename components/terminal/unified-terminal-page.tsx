"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ActivityIcon,
  CandlestickChartIcon,
  ListIcon,
  TrendingUpIcon,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnalyzePage } from "@/components/desk/analyze-page";
import { ForecastPageComponent } from "@/components/desk/forecast-page";
import { OverviewPage } from "@/components/desk/overview-page";
import { WatchlistPage } from "@/components/desk/watchlist-page";
import { CommandPalette } from "./command-palette";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function UnifiedTerminalPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const searchParams = useSearchParams();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<string>("analyze");
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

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

  const handleSelectSymbol = (newSymbol: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("symbol", newSymbol.toUpperCase());
    router.replace(`?${params.toString()}`);
  };

  const handleSelectTimeframe = (newTf: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tf", newTf.toLowerCase());
    router.replace(`?${params.toString()}`);
  };

  return (
    <div className="flex flex-col space-y-2.5 pb-4">
      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
      />

      {/* Top Main Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-1.5">
          <TabsList className="glass-chip p-0.5 rounded-lg border border-border/30 h-auto">
            <TabsTrigger value="analyze" className="text-xs gap-1.5 px-2.5 py-1 rounded-md data-[state=active]:bg-primary/10 data-[state=active]:text-primary font-medium data-[state=active]:font-semibold">
              <CandlestickChartIcon className="size-3.5 text-primary" />
              <span>{isVi ? "Phân Tích Biểu Đồ" : "Chart & Analysis"}</span>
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

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="h-6 text-[10.5px] font-mono px-2 gap-1 border-border/40 bg-background/50 hover:bg-primary/10"
              title="Open Command Palette (Ctrl+K)"
            >
              <span>Ctrl+K</span>
            </Button>
          </div>
        </div>

        {/* Tab 1: Analyze & Chart */}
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
