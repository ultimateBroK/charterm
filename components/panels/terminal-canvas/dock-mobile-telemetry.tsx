"use client";

import { DockPnl } from "./dock-pnl";

import { Rows3Icon, SearchIcon, Table2Icon } from "lucide-react";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import {
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHIP_ACTIVE,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { IconMorph } from "@/components/ui/icon-morph";
import type { DockModel } from "./terminal-bottom-dock";

export function DockMobileTelemetry({ model }: { model: DockModel }) {
  const {
    isChartMaximized, activeTab, isVi, signals, symbol, showMobileSearch, setMobileSearchOpen,
    tradeOverlayConfig, filteredPositions, longCount, shortCount, dockVolumeSummary,
    handleViewModeChange, positionsViewMode, dockPositionsProfit, openOrdersLimitCount, demo, exness,
    openOrdersConditionalCount, filteredOpenOrders, filteredExnessOrders, historyOutcomeFilter, setHistoryOutcomeFilter,
    dockHistoryWinRate, filteredHistory, dockHistoryNetPnl,
  } = model;

  return (
    <>
      {/* Mobile-only Compact Telemetry Strip (stays open on every tab for uniform dock height) */}
      <CollapsibleContent
        open={!isChartMaximized}
        className="sm:hidden"
        innerClassName={cn(
          "flex items-center justify-between gap-2 px-2.5 h-9 border-t border-border-subtle dark:border-white/[0.08] text-micro text-muted-foreground",
          FROSTED_PANEL_CHROME,
        )}
      >
          {activeTab === "signals" ? (
            <>
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <span className="text-foreground font-semibold truncate">
                  {isVi ? "Tín hiệu" : "Signals"}
                </span>
                <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                  {signals.length}
                </span>
                <span className="font-mono tabular-nums truncate">{symbol}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-pressed={showMobileSearch}
                aria-label={isVi ? "Tìm tín hiệu" : "Search signals"}
                onClick={() => setMobileSearchOpen((prev) => !prev)}
                className={cn(
                  "size-7 rounded-md shrink-0 text-muted-foreground",
                  showMobileSearch && "bg-primary/10 text-primary",
                )}
              >
                <SearchIcon className="size-3.5" />
              </Button>
            </>
          ) : activeTab === "news" ? (
            <>
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <span
                  className={cn(
                    "size-1.5 rounded-full shrink-0",
                    tradeOverlayConfig.newsPriorityFilter === "high"
                      ? "bg-bear"
                      : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                        ? "bg-warn"
                        : "bg-info",
                  )}
                />
                <span className="text-foreground font-semibold truncate">
                  {tradeOverlayConfig.newsPriorityFilter === "high"
                    ? isVi
                      ? "Tin đỏ"
                      : "High"
                    : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                      ? isVi
                        ? "Đỏ + Cam"
                        : "Med+"
                      : isVi
                        ? "Tất cả"
                        : "All"}
                </span>
                <span className="font-mono tabular-nums truncate">{symbol}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-pressed={showMobileSearch}
                aria-label={isVi ? "Tìm tin tức" : "Search news"}
                onClick={() => setMobileSearchOpen((prev) => !prev)}
                className={cn(
                  "size-7 rounded-md shrink-0 text-muted-foreground",
                  showMobileSearch && "bg-primary/10 text-primary",
                )}
              >
                <SearchIcon className="size-3.5" />
              </Button>
            </>
          ) : activeTab === "positions" ? (
            <>
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                {filteredPositions.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span className="font-mono tabular-nums font-semibold">
                      {longCount > 0 && (
                        <span className="text-bull">
                          {longCount} {isVi ? "Mua" : "Long"}
                        </span>
                      )}
                      {longCount > 0 && shortCount > 0 && ", "}
                      {shortCount > 0 && (
                        <span className="text-bear">
                          {shortCount} {isVi ? "Bán" : "Short"}
                        </span>
                      )}
                    </span>
                  </span>
                )}
                {filteredPositions.length === 0 ? (
                  <span className="text-muted-foreground">
                    {isVi ? "0 vị thế đang mở" : "0 open positions"}
                  </span>
                ) : (
                  <span>
                    <span className="font-mono tabular-nums">{dockVolumeSummary.formatted}</span>
                  </span>
                )}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {filteredPositions.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    onClick={() =>
                      handleViewModeChange(positionsViewMode === "deck" ? "table" : "deck")
                    }
                    aria-label={
                      positionsViewMode === "deck"
                        ? isVi
                          ? "Chuyển sang dạng Bảng"
                          : "Switch to Table view"
                        : isVi
                          ? "Chuyển sang dạng Deck"
                          : "Switch to Deck view"
                    }
                    className={cn(
                      "size-7 rounded-md active:scale-[0.92] transition-[transform,color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                      positionsViewMode === "table" ? FROSTED_PANEL_CHIP_ACTIVE : FROSTED_PANEL_CHIP,
                    )}
                  >
                    <IconMorph
                      active={positionsViewMode === "table"}
                      iconOn={<Rows3Icon className="size-3.5" />}
                      iconOff={<Table2Icon className="size-3.5" />}
                    />
                  </Button>
                )}
                <Badge
                  variant={
                    dockPositionsProfit > 0
                      ? "success"
                      : dockPositionsProfit < 0
                        ? "destructive"
                        : "outline"
                  }
                  size="sm"
                  className="h-5 px-1.5 font-mono text-micro font-semibold tabular-nums shrink-0"
                >
                  <DockPnl value={dockPositionsProfit} />
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-pressed={showMobileSearch}
                  aria-label={isVi ? "Lọc mã / ticket" : "Filter symbol"}
                  onClick={() => setMobileSearchOpen((prev) => !prev)}
                  className={cn(
                    "size-7 rounded-md shrink-0 text-muted-foreground",
                    showMobileSearch && "bg-primary/10 text-primary",
                  )}
                >
                  <SearchIcon className="size-3.5" />
                </Button>
              </div>
            </>
          ) : activeTab === "orders" ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-mono text-micro tabular-nums min-w-0 truncate">
                <span>
                  {isVi ? "Limit" : "Limit"} {openOrdersLimitCount}
                </span>
                <span>
                  {demo || exness ? "Stop" : isVi ? "TP / SL" : "TP / SL"} {openOrdersConditionalCount}
                </span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {(exness ? filteredExnessOrders.length : filteredOpenOrders.length) > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    onClick={() =>
                      handleViewModeChange(positionsViewMode === "deck" ? "table" : "deck")
                    }
                    aria-label={
                      positionsViewMode === "deck"
                        ? isVi
                          ? "Chuyển sang dạng Bảng"
                          : "Switch to Table view"
                        : isVi
                          ? "Chuyển sang dạng Deck"
                          : "Switch to Deck view"
                    }
                    className={cn(
                      "size-7 rounded-md active:scale-[0.92] transition-[transform,color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                      positionsViewMode === "table" ? FROSTED_PANEL_CHIP_ACTIVE : FROSTED_PANEL_CHIP,
                    )}
                  >
                    <IconMorph
                      active={positionsViewMode === "table"}
                      iconOn={<Rows3Icon className="size-3.5" />}
                      iconOff={<Table2Icon className="size-3.5" />}
                    />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-pressed={showMobileSearch}
                  aria-label={isVi ? "Lọc lệnh chờ" : "Filter open orders"}
                  onClick={() => setMobileSearchOpen((prev) => !prev)}
                  className={cn(
                    "size-7 rounded-md shrink-0 text-muted-foreground",
                    showMobileSearch && "bg-primary/10 text-primary",
                  )}
                >
                  <SearchIcon className="size-3.5" />
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <ButtonGroup
                  aria-label={isVi ? "Lọc kết quả lệnh" : "Outcome filter"}
                  className={cn("h-6 p-0.5 rounded-md shrink-0", FROSTED_PANEL_SUBCARD)}
                >
                  {(
                    [
                      { id: "all", label: isVi ? "Tất cả" : "All" },
                      { id: "win", label: isVi ? "Thắng" : "Win" },
                      { id: "loss", label: isVi ? "Thua" : "Loss" },
                    ] as const
                  ).map((opt) => {
                    const active = historyOutcomeFilter === opt.id;
                    return (
                      <Button
                        key={opt.id}
                        type="button"
                        variant="ghost"
                        size="xs"
                        aria-pressed={active}
                        onClick={() => setHistoryOutcomeFilter(opt.id)}
                        className={cn(
                          "h-full px-1.5 text-micro font-medium rounded-sm!",
                          active && "bg-muted/80 font-semibold",
                          active && opt.id === "win" && "text-bull",
                          active && opt.id === "loss" && "text-bear",
                        )}
                      >
                        {opt.label}
                      </Button>
                    );
                  })}
                </ButtonGroup>
                <span className="hidden min-[440px]:inline font-mono tabular-nums text-micro truncate">
                  {isVi ? "Tỷ lệ thắng" : "Win Rate"}{" "}
                  <span className="font-semibold text-bull">{dockHistoryWinRate.toFixed(1)}%</span>
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {filteredHistory.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    onClick={() =>
                      handleViewModeChange(positionsViewMode === "deck" ? "table" : "deck")
                    }
                    aria-label={
                      positionsViewMode === "deck"
                        ? isVi
                          ? "Chuyển sang dạng Bảng"
                          : "Switch to Table view"
                        : isVi
                          ? "Chuyển sang dạng Deck"
                          : "Switch to Deck view"
                    }
                    className={cn(
                      "size-7 rounded-md active:scale-[0.92] transition-[transform,color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                      positionsViewMode === "table" ? FROSTED_PANEL_CHIP_ACTIVE : FROSTED_PANEL_CHIP,
                    )}
                  >
                    <IconMorph
                      active={positionsViewMode === "table"}
                      iconOn={<Rows3Icon className="size-3.5" />}
                      iconOff={<Table2Icon className="size-3.5" />}
                    />
                  </Button>
                )}
                <Badge
                  variant={dockHistoryNetPnl >= 0 ? "success" : "destructive"}
                  size="sm"
                  className="px-2 font-mono text-micro font-semibold tabular-nums shrink-0"
                >
                  <DockPnl value={dockHistoryNetPnl} />
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-pressed={showMobileSearch}
                  aria-label={isVi ? "Lọc mã / ticket" : "Filter symbol"}
                  onClick={() => setMobileSearchOpen((prev) => !prev)}
                  className={cn(
                    "size-7 rounded-md shrink-0 text-muted-foreground",
                    showMobileSearch && "bg-primary/10 text-primary",
                  )}
                >
                  <SearchIcon className="size-3.5" />
                </Button>
              </div>
            </>
          )}
      </CollapsibleContent>
    </>
  );
}
