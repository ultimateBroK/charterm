"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { AnalyzePage } from "@/components/desk/analyze-page";
import { ForecastPageComponent } from "@/components/desk/forecast-page";
import { OverviewPage } from "@/components/desk/overview-page";
import { WatchlistPage } from "@/components/desk/watchlist-page";
import { CommandPalette } from "./command-palette";

import { ListIcon, TrendingUpIcon, PanelLeftIcon, RefreshCwIcon, CandlestickChartIcon } from "lucide-react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { WatchlistResponse } from "@/lib/desk";
import { WatchlistTable } from "@/components/desk/watchlist-table";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function WatchlistSidebar({ currentSymbol }: { currentSymbol?: string }) {
  const { data, loading, refetch } = useDeskFetch<WatchlistResponse>(
    "/api/desk/watchlist?timeframe=h1",
  );
  return (
    <div className="flex flex-col h-full space-y-2 p-3 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
      <div className="flex items-center justify-between pb-2 border-b border-border/40">
        <div className="flex items-center gap-1.5">
          <ListIcon className="size-3.5 text-primary" />
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Bảng Giá Theo Dõi
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-6"
          onClick={refetch}
          disabled={loading}
          title="Làm mới"
        >
          <RefreshCwIcon className={cn("size-3", loading && "animate-spin")} />
        </Button>
      </div>
      <div className="overflow-y-auto max-h-[720px] scrollbar-thin">
        {data?.items ? (
          <WatchlistTable items={data.items} compact highlightSymbol={currentSymbol} />
        ) : (
          <div className="py-8 text-center text-xs text-muted-foreground">Đang tải bảng giá...</div>
        )}
      </div>
    </div>
  );
}

export function UnifiedTerminalPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [showWatchlist, setShowWatchlist] = useState(true);
  const [showForecast, setShowForecast] = useState(false);

  const currentSymbol = searchParams?.get("symbol")?.toUpperCase() || "XAUUSD";

  // Legacy tab aliases (scenarios/market/matrix) kept for old bookmarked ?tab= URLs
  const activeTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "forecast" || tabParam === "scenarios") return "forecast";
    if (tabParam === "overview" || tabParam === "market") return "overview";
    if (tabParam === "watchlist" || tabParam === "matrix") return "watchlist";
    return "analyze";
  })();

  const handleSelectSymbol = (newSymbol: string) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
    params.set("symbol", newSymbol.toUpperCase());
    router.replace(`?${params.toString()}`);
  };

  const handleSelectTimeframe = (newTf: string) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
    params.set("tf", newTf.toLowerCase());
    router.replace(`?${params.toString()}`);
  };

  // Listen for Ctrl+K globally
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex flex-col space-y-2 pb-4">
      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
      />

      {/* Render active subpage view */}
      {activeTab === "analyze" && (
        <div className="space-y-3">
          {/* Quick Terminal Control Bar */}
          <div className="flex items-center justify-between gap-2 border-b border-border/30 pb-2">
            <div className="flex items-center gap-2">
              <Button
                variant={showWatchlist ? "default" : "outline"}
                size="sm"
                onClick={() => setShowWatchlist((prev) => !prev)}
                className="h-7 text-xs gap-1.5 px-2.5"
              >
                <PanelLeftIcon className="size-3.5" />
                <span className="hidden sm:inline">
                  {showWatchlist ? "Ẩn Bảng Giá" : "Hiện Bảng Giá"}
                </span>
              </Button>
              <Button
                variant={showForecast ? "default" : "outline"}
                size="sm"
                onClick={() => setShowForecast((prev) => !prev)}
                className="h-7 text-xs gap-1.5 px-2.5"
              >
                <TrendingUpIcon className="size-3.5" />
                <span>{showForecast ? "Đóng Dự Báo AI" : "Mở Dự Báo AI"}</span>
              </Button>
            </div>
            <span className="text-[11px] text-muted-foreground hidden md:inline">
              Nhấn <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono text-[10px]">Ctrl+K</kbd> để đổi cặp tiền & khung giờ
            </span>
          </div>

          {/* Unified Workstation: Watchlist Sidebar + Main Chart & Pure Price Action */}
          <div className="flex flex-col lg:flex-row gap-3 items-start">
            {showWatchlist && (
              <aside className="w-full lg:w-72 shrink-0">
                <WatchlistSidebar currentSymbol={currentSymbol} />
              </aside>
            )}
            <main className="flex-1 min-w-0 w-full">
              <AnalyzePage />
            </main>
          </div>

          {/* Inline AI Trend Forecast if toggled */}
          {showForecast && (
            <div className="pt-3 border-t border-border/40">
              <div className="mb-2 flex items-center gap-2">
                <TrendingUpIcon className="size-4 text-primary" />
                <h3 className="text-sm font-bold tracking-tight">Dự Báo Xu Hướng Xác Suất AI</h3>
              </div>
              <ForecastPageComponent />
            </div>
          )}
        </div>
      )}

      {activeTab === "forecast" && <ForecastPageComponent />}
      {activeTab === "overview" && <OverviewPage />}
      {activeTab === "watchlist" && <WatchlistPage />}
    </div>
  );
}
