"use client";

import { DockPnl } from "./dock-pnl";

import { LockIcon, XIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import type { DockModel } from "./terminal-bottom-dock";

export function DockDesktopTelemetry({ model }: { model: DockModel }) {
  const {
    isChartMaximized, positions, onTabChange, onToggleMaximizeChart, isVi, dockPositionsProfit,
    dockVolumeSummary, activeTab, filteredPositions, longCount, shortCount, isPropr,
    dockPositionsValue, dockPositionsEquityPct, isHeightLocked, filteredOpenOrders,
    filteredExnessOrders,
    orderCancelError, openOrdersLimitCount, demo, exness, openOrdersConditionalCount, filteredHistory,
    historyOutcomeFilter, setHistoryOutcomeFilter, dockHistoryNetPnl, dockHistoryWinRate,
  } = model;

  return (
    <>
      {/* Collapsed Live Summary Chip (always surfaces open position PnL + exposure even when minimized) */}
      {isChartMaximized && positions.length > 0 && (
        <>
          <div className="hidden sm:block h-3.5 w-px bg-border/55 dark:bg-white/[0.09] shrink-0" />
          <button
            type="button"
            data-slot="dock-collapsed-pnl"
            onClick={() => {
              onTabChange("positions");
              onToggleMaximizeChart();
            }}
            title={isVi ? "Mở bảng Vị thế đang mở" : "Open positions dock"}
            className={cn(
              "hidden sm:inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg border text-micro font-mono font-semibold tabular-nums shrink-0 transition-colors cursor-pointer",
              dockPositionsProfit > 0
                ? "border-bull/30 bg-bull/10 text-bull hover:bg-bull/15"
                : dockPositionsProfit < 0
                  ? "border-bear/30 bg-bear/10 text-bear hover:bg-bear/15"
                  : "border-border/70 bg-muted/40 text-foreground hover:bg-muted/70",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full shrink-0",
                dockPositionsProfit > 0
                  ? "bg-bull"
                  : dockPositionsProfit < 0
                    ? "bg-bear"
                    : "bg-muted-foreground",
              )}
            />
            <DockPnl value={dockPositionsProfit} />
            {dockVolumeSummary.formatted && (
              <span className="hidden lg:inline-flex items-center font-mono text-micro font-medium text-muted-foreground/90">
                {dockVolumeSummary.formatted}
              </span>
            )}
          </button>
        </>
      )}

      {/* Structured Desktop Telemetry (when expanded) */}
      {!isChartMaximized && activeTab === "positions" && filteredPositions.length > 0 && (
        <div
          data-slot="dock-positions-telemetry"
          className="hidden sm:flex items-center gap-2 min-w-0 shrink-0 h-full"
        >
          <div className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />
          <Badge
            variant={
              dockPositionsProfit > 0
                ? "success"
                : dockPositionsProfit < 0
                  ? "destructive"
                  : "outline"
            }
            size="sm"
            title={[
              [
                longCount > 0 ? `${longCount} ${isVi ? "Mua" : "Long"}` : null,
                shortCount > 0 ? `${shortCount} ${isVi ? "Bán" : "Short"}` : null,
              ]
                .filter(Boolean)
                .join(", "),
              `${isPropr ? (isVi ? "Khối lượng" : "Size") : (isVi ? "Khối lượng" : "Volume")} ${dockVolumeSummary.formatted}`,
              isPropr && dockPositionsValue > 0
                ? `${isVi ? "Giá trị vị thế" : "Position Value"} $${dockPositionsValue.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : null,
              dockPositionsEquityPct !== null
                ? `${dockPositionsEquityPct >= 0 ? "+" : ""}${dockPositionsEquityPct.toFixed(2)}% ${isVi ? "tài khoản" : "equity"}`
                : null,
            ]
              .filter(Boolean)
              .join(", ")}
            className="inline-flex h-5 items-center gap-1 px-2 font-mono text-micro leading-none font-semibold tabular-nums shrink-0"
          >
            <DockPnl value={dockPositionsProfit} />
            {dockPositionsEquityPct !== null && (
              <span className="hidden lg:inline text-micro leading-none font-medium opacity-80">
                ({dockPositionsEquityPct >= 0 ? "+" : ""}
                {dockPositionsEquityPct.toFixed(2)}%)
              </span>
            )}
          </Badge>

          <div
            aria-hidden="true"
            className="hidden lg:block h-3 w-px bg-border/55 shrink-0"
          />
          <span className={cn("hidden lg:inline-flex h-5 items-center gap-1.5 rounded-md px-2 text-micro leading-none font-mono tabular-nums shrink-0 whitespace-nowrap", FROSTED_PANEL_SUBCARD)}>
            {(longCount > 0 || shortCount > 0) && (
              <>
                <span className="inline-flex items-center gap-1 font-sans leading-none">
                  {longCount > 0 && (
                    <span className="text-bull font-semibold">
                      {longCount} {isVi ? "Mua" : "Long"}
                    </span>
                  )}
                  {longCount > 0 && shortCount > 0 && (
                    <span className="text-muted-foreground/45">/</span>
                  )}
                  {shortCount > 0 && (
                    <span className="text-bear font-semibold">
                      {shortCount} {isVi ? "Bán" : "Short"}
                    </span>
                  )}
                </span>
              </>
            )}
            <span className="font-medium leading-none text-foreground/90">{dockVolumeSummary.formatted}</span>
          </span>

          {isPropr && dockPositionsValue > 0 && (
            <>
              <div
                aria-hidden="true"
                className="hidden md:block h-3 w-px bg-border/55 shrink-0"
              />
              <span
                data-slot="dock-propr-position-value"
                className="hidden md:inline-flex h-5 items-center gap-1.5 text-micro leading-none font-mono tabular-nums text-muted-foreground shrink-0 whitespace-nowrap"
                title={isVi ? "Tổng giá trị vị thế Propr đang mở" : "Total open Propr position value"}
              >
                <span className="font-sans text-micro leading-none text-muted-foreground/80">
                  {isVi ? "Giá trị vị thế:" : "Position Value:"}
                </span>
                <span className="inline-flex items-center font-semibold leading-none text-foreground">
                  <RollingNumber
                    value={dockPositionsValue}
                    format={{
                      style: "currency",
                      currency: "USD",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                    duration={280}
                  />
                </span>
              </span>
            </>
          )}

          {isHeightLocked && (
            <span
              data-slot="dock-height-lock-indicator"
              title={
                isVi
                  ? "Khoá chiều cao khi có vị thế mở"
                  : "Dock height locked to open trades"
              }
              className="hidden sm:inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-micro font-medium text-muted-foreground bg-secondary/80 border border-border/70 shrink-0"
            >
              <LockIcon className="size-2.5 shrink-0" aria-hidden="true" />
            </span>
          )}
        </div>
      )}

      {!isChartMaximized && activeTab === "orders" && ((exness ? filteredExnessOrders.length : filteredOpenOrders.length) > 0 || orderCancelError || isHeightLocked) && (
        <div className="hidden sm:flex items-center gap-2 min-w-0 shrink-0 h-full">
          <div className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />
          {(exness ? filteredExnessOrders.length : filteredOpenOrders.length) > 0 && (
            <span className="inline-flex h-5 items-center gap-1.5 rounded-md border border-border/55 bg-background/45 px-2 font-mono text-micro leading-none tabular-nums text-muted-foreground shrink-0 whitespace-nowrap">
              <span>
                Limit <strong className="text-foreground font-semibold">{openOrdersLimitCount}</strong>
              </span>
              <span>
                {demo || exness ? "Stop" : "TP/SL"} <strong className="text-foreground font-semibold">{openOrdersConditionalCount}</strong>
              </span>
            </span>
          )}
          {isHeightLocked && (
            <span
              data-slot="dock-height-lock-indicator"
              title={
                isVi
                  ? "Khoá chiều cao khi có lệnh chờ"
                  : "Dock height locked to open orders"
              }
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-micro font-medium text-muted-foreground bg-secondary/80 border border-border/70 shrink-0"
            >
              <LockIcon className="size-2.5 shrink-0" aria-hidden="true" />
            </span>
          )}
          {orderCancelError && (
            <span className="text-bear text-micro font-medium truncate max-w-[180px]">
              {orderCancelError}
            </span>
          )}
        </div>
      )}

      {!isChartMaximized && activeTab === "history" && (filteredHistory.length > 0 || historyOutcomeFilter !== "all") && (
        <div className="hidden sm:flex items-center gap-2 shrink-0 whitespace-nowrap h-full">
          <div className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />
          {historyOutcomeFilter !== "all" && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setHistoryOutcomeFilter("all")}
              title={isVi ? "Xóa lọc kết quả" : "Clear outcome filter"}
              className={cn(
                "h-5 px-1.5 gap-1 text-micro font-semibold rounded-sm",
                historyOutcomeFilter === "win" ? "text-bull border-bull/35" : "text-bear border-bear/35",
              )}
            >
              <span>
                {historyOutcomeFilter === "win"
                  ? isVi
                    ? "Thắng"
                    : "Win"
                  : isVi
                    ? "Thua"
                    : "Loss"}
              </span>
              <XIcon className="size-2.5 opacity-75" />
            </Button>
          )}
          {filteredHistory.length > 0 && (
            <>
              <Badge
                variant={dockHistoryNetPnl >= 0 ? "success" : "destructive"}
                size="sm"
                title={`WR ${dockHistoryWinRate.toFixed(1)}%`}
                className="px-2 font-mono text-micro font-semibold tabular-nums"
              >
                <DockPnl value={dockHistoryNetPnl} />
              </Badge>
              <span className="hidden lg:inline-flex h-5 items-center gap-1 font-mono text-micro leading-none tabular-nums text-muted-foreground">
                <span className="font-sans text-micro leading-none text-muted-foreground/80">
                  {isVi ? "Thắng" : "Win Rate"}
                </span>
                <span className={cn("font-semibold leading-none", dockHistoryWinRate >= 50 ? "text-bull" : "text-foreground")}>
                  {dockHistoryWinRate.toFixed(1)}%
                </span>
              </span>
            </>
          )}
        </div>
      )}
    </>
  );
}
