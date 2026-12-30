"use client";

import { SlidersHorizontalIcon } from "lucide-react";
import type { NewsPriorityFilter } from "@/lib/desk/trade-overlays";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Switch } from "@/components/panelui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_SIZE_SM } from "@/lib/desk/chart-viewport";
import type { DockModel } from "./terminal-bottom-dock";

export function DockDisplayMenu({ model }: { model: DockModel }) {
  const {
    isChartMaximized, isVi, historyOutcomeFilter, onOpenOverlaySettings, activeTab,
    setHistoryOutcomeFilter, tradeOverlayConfig, onTradeOverlayConfigChange,
  } = model;

  return (
    <>
      {/* Unified Display, View Mode & Overlays Popover */}
      <Popover>
        <PopoverTrigger
          render={
            <Button
              data-slot="dock-display-trigger"
              variant="ghost"
              size="icon-xs"
              className={cn(
                "relative text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60 touch-manipulation",
                isChartMaximized
                  ? "size-6 min-h-0 min-w-0 rounded-lg hover:not-disabled:bg-accent/70 dark:hover:not-disabled:bg-white/[0.06]"
                  : `size-7 pointer-fine:size-5 ${PHONE_CHROME_SIZE_SM} rounded-md`,
              )}
              title={isVi ? "Hiển thị, chế độ xem & bộ lọc" : "Display, layout & filters"}
              aria-label={isVi ? "Hiển thị, chế độ xem & bộ lọc" : "Display, layout & filters"}
            >
              <SlidersHorizontalIcon className="size-3.5" />
              {historyOutcomeFilter !== "all" && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 right-1 pointer-fine:top-0.5 pointer-fine:right-0.5 size-1.5 rounded-full bg-primary"
                />
              )}
            </Button>
          }
        />
        <PopoverContent
          align="end"
          className="w-72 p-3 rounded-xl z-50 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between border-b border-border-subtle pb-2">
            <span className="text-xs font-medium text-foreground">
              {isVi ? "Hiển thị & bộ lọc" : "Display & filters"}
            </span>
            <button
              type="button"
              onClick={onOpenOverlaySettings}
              className="text-micro text-primary hover:underline cursor-pointer"
            >
              {isVi ? "Nâng cao" : "Advanced"}
            </button>
          </div>

          {/* History Outcome Filter */}
          {activeTab === "history" && (
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-subtle">
              <span className="text-micro font-semibold text-foreground">
                {isVi ? "Lọc kết quả" : "Outcome Filter"}
              </span>
              <ButtonGroup aria-label={isVi ? "Lọc kết quả lệnh" : "Outcome filter"}>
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
                      variant={active ? "secondary" : "outline"}
                      size="xs"
                      aria-pressed={active}
                      onClick={() => setHistoryOutcomeFilter(opt.id)}
                      className={cn(
                        "h-6 px-2 text-micro font-medium",
                        active && opt.id === "win" && "text-bull font-semibold",
                        active && opt.id === "loss" && "text-bear font-semibold",
                      )}
                    >
                      {opt.label}
                    </Button>
                  );
                })}
              </ButtonGroup>
            </div>
          )}

          {/* News Priority Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-micro font-semibold text-foreground">
                {isVi ? "Tin tức dưới biểu đồ (News)" : "Economic News Rail"}
              </span>
              <Switch
                label={isVi ? "Tin tức dưới biểu đồ (News)" : "Economic News Rail"}
                checked={tradeOverlayConfig.showTimelineNews}
                onCheckedChange={(checked) =>
                  onTradeOverlayConfigChange({
                    ...tradeOverlayConfig,
                    showTimelineNews: checked,
                  })
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              {(
                [
                  {
                    id: "high",
                    label: isVi ? "Tin đỏ" : "Red",
                    dot: "bg-bear",
                    activeCls: "border-bear/45 bg-bear/15 text-bear font-bold",
                  },
                  {
                    id: "medium_high",
                    label: isVi ? "Đỏ+Cam" : "Med+",
                    dot: "bg-warn",
                    activeCls: "border-warn/45 bg-warn/15 text-warn font-bold",
                  },
                  {
                    id: "all",
                    label: isVi ? "Tất cả" : "All",
                    dot: "bg-info",
                    activeCls: "border-info/45 bg-info/15 text-info font-bold",
                  },
                ] as Array<{
                  id: NewsPriorityFilter;
                  label: string;
                  dot: string;
                  activeCls: string;
                }>
              ).map((opt) => {
                const selected = tradeOverlayConfig.newsPriorityFilter === opt.id;
                return (
                  <Button
                    key={opt.id}
                    variant="outline"
                    size="xs"
                    disabled={!tradeOverlayConfig.showTimelineNews}
                    onClick={() =>
                      onTradeOverlayConfigChange({
                        ...tradeOverlayConfig,
                        newsPriorityFilter: opt.id,
                      })
                    }
                    className={cn(
                      "h-7 gap-1 px-1.5 text-micro",
                      selected
                        ? opt.activeCls
                        : "border-border-subtle bg-muted/25 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full shrink-0", opt.dot)} />
                    <span>{opt.label}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Trade Toggles */}
          <div className="space-y-2 pt-2 border-t border-border-subtle">
            <div className="flex items-center justify-between gap-2">
              <span className="text-micro text-foreground">
                {isVi ? "Vị thế đang mở (MT5)" : "Open positions"}
              </span>
              <Switch
                label={isVi ? "Vị thế đang mở (MT5)" : "Open positions"}
                checked={tradeOverlayConfig.showPositions}
                onCheckedChange={(checked) =>
                  onTradeOverlayConfigChange({
                    ...tradeOverlayConfig,
                    showPositions: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-micro text-foreground">
                {isVi ? "Lệnh chờ (Limit)" : "Limit Orders"}
              </span>
              <Switch
                label={isVi ? "Lệnh chờ (Limit)" : "Limit Orders"}
                checked={tradeOverlayConfig.showPendingOrders}
                onCheckedChange={(checked) =>
                  onTradeOverlayConfigChange({
                    ...tradeOverlayConfig,
                    showPendingOrders: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-micro text-foreground">
                {isVi ? "Lịch sử lệnh trên nến" : "Chart Trade Segments"}
              </span>
              <Switch
                label={isVi ? "Lịch sử lệnh trên nến" : "Chart Trade Segments"}
                checked={tradeOverlayConfig.showHistory}
                onCheckedChange={(checked) =>
                  onTradeOverlayConfigChange({
                    ...tradeOverlayConfig,
                    showHistory: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-micro text-foreground">
                {isVi ? "Lịch sử lệnh dưới Timeline" : "Timeline Trade Pins"}
              </span>
              <Switch
                label={isVi ? "Lịch sử lệnh dưới Timeline" : "Timeline Trade Pins"}
                checked={tradeOverlayConfig.showTimelineTrades}
                onCheckedChange={(checked) =>
                  onTradeOverlayConfigChange({
                    ...tradeOverlayConfig,
                    showTimelineTrades: checked,
                  })
                }
              />
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
