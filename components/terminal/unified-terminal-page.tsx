"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING_GENTLE } from "@/lib/motion";
import { useLocation, useNavigate } from "@tanstack/react-router";

import { AnalyzePage } from "@/components/desk/analyze-page";
import { OverviewPage } from "@/components/desk/overview-page";
import { WatchlistPage } from "@/components/desk/watchlist-page";
import { CommandPalette } from "./command-palette";

import { ListIcon, PanelLeftIcon, RefreshCwIcon, CandlestickChartIcon } from "lucide-react";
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
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [showWatchlist, setShowWatchlist] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const stored = localStorage.getItem("chat-lab:watchlist-sidebar-visible");
      if (stored !== null) return stored === "1" || stored === "true";
    } catch {
      /* ignore */
    }
    return true;
  });

  const toggleWatchlist = useCallback(() => {
    setShowWatchlist((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("chat-lab:watchlist-sidebar-visible", next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  const currentSymbol = searchParams?.get("symbol")?.toUpperCase() || "XAUUSD";

  // Legacy tab aliases (market/matrix) kept for old bookmarked ?tab= URLs
  const activeTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "overview" || tabParam === "market") return "overview";
    if (tabParam === "watchlist" || tabParam === "matrix") return "watchlist";
    return "analyze";
  })();

  const handleSelectSymbol = (newSymbol: string) => {
    navigate({
      to: ".",
      search: (prev: any) => ({ ...prev, symbol: newSymbol.toUpperCase() }),
      replace: true,
    });
  };

  const handleSelectTimeframe = (newTf: string) => {
    navigate({
      to: ".",
      search: (prev: any) => ({ ...prev, tf: newTf.toLowerCase() }),
      replace: true,
    });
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
    <div className="flex flex-col space-y-2 pb-2">
      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
      />

      {/* Render active subpage view */}
      {activeTab === "analyze" && (
        <div className="space-y-2">
          {/* Quick Terminal Control Bar */}
          <div className="flex items-center justify-between gap-2 border-b border-border/30 pb-2">
            <div className="flex items-center gap-2">
              <Button
                variant={showWatchlist ? "default" : "outline"}
                size="sm"
                onClick={toggleWatchlist}
              >
                <PanelLeftIcon className="size-3.5" />
                <span className="hidden sm:inline">
                  {showWatchlist ? "Ẩn Bảng Giá" : "Hiện Bảng Giá"}
                </span>
              </Button>
            </div>
            <span className="text-[11px] text-muted-foreground hidden md:inline">
              Nhấn <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono text-[10px]">Ctrl+K</kbd> để đổi cặp tiền & khung giờ
            </span>
          </div>

          {/* Unified Workstation: Watchlist Sidebar + Main Chart & Pure Price Action */}
          <div className="flex flex-col lg:flex-row gap-2 sm:gap-2.5 items-start">
            <AnimatePresence initial={false}>
              {showWatchlist && (
                <motion.aside
                  key="watchlist-sidebar-panel"
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: "auto", opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={SPRING_GENTLE}
                  className="w-full lg:w-64 shrink-0 overflow-hidden"
                >
                  <WatchlistSidebar currentSymbol={currentSymbol} />
                </motion.aside>
              )}
            </AnimatePresence>
            <main className="flex-1 min-w-0 w-full">
              <AnalyzePage />
            </main>
          </div>
        </div>
      )}

      {activeTab === "overview" && <OverviewPage />}
      {activeTab === "watchlist" && <WatchlistPage />}
    </div>
  );
}
