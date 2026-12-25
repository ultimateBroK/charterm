"use client";

import { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { NewspaperIcon } from "lucide-react";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import type { TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import { groupByDateAndTime } from "@/lib/time/display";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { DurationFlow } from "@/components/desk/rolling-time";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CHROME,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";

export interface NewsTabProps {
  isVi: boolean;
  locale: "vi" | "en";
  symbol: string;
  searchTerm: string;
  onSearchTermChange: (term: string) => void;
  shownNews: DeskCalendarEvent[];
  newsNowMs: number;
  tradeOverlayConfig: TradeOverlayConfig;
  onTradeOverlayConfigChange: (next: TradeOverlayConfig) => void;
}

export function NewsTab({
  isVi,
  locale,
  symbol,
  searchTerm,
  onSearchTermChange,
  shownNews,
  newsNowMs,
  tradeOverlayConfig,
  onTradeOverlayConfigChange,
}: NewsTabProps) {
  const navigate = useNavigate();
  const groupedNews = useMemo(
    () => groupByDateAndTime(shownNews, (ev) => ev.at),
    [shownNews],
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {shownNews.length === 0 ? (
        <div className="flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-contain scrollbar-thin px-4 py-2.5 text-center">
          <div className="m-auto flex flex-col items-center gap-1.5 max-w-md shrink-0">
            <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75 shrink-0">
              <NewspaperIcon className="size-3.5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-foreground/90 leading-tight">
                {isVi
                  ? "Không có sự kiện tin tức khớp bộ lọc hiện tại"
                  : "No economic events matching current filter"}
              </p>
              <p className="text-[11px] text-muted-foreground/85 leading-snug">
                <span className="font-mono">{symbol} / USD</span> ·{" "}
                {tradeOverlayConfig.newsPriorityFilter === "high"
                  ? isVi
                    ? "Đang lọc chỉ Tin đỏ"
                    : "Filtering High Impact only"
                  : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                    ? isVi
                      ? "Đang lọc Đỏ + Cam"
                      : "Filtering Med+ Impact"
                    : isVi
                      ? "Đang hiển thị tất cả mức độ"
                      : "Showing all impact levels"}
              </p>
            </div>

            {/* Actionable Quick Filter Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
              {searchTerm.trim().length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onSearchTermChange("")}
                  className="h-6 px-2.5 text-[11px]"
                >
                  {isVi ? "Xóa tìm kiếm" : "Clear filter"}
                </Button>
              )}
              {tradeOverlayConfig.newsPriorityFilter === "high" && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onTradeOverlayConfigChange({
                      ...tradeOverlayConfig,
                      newsPriorityFilter: "medium_high",
                    })
                  }
                  className="h-6 px-2.5 text-[11px] border-warn/35 text-warn hover:bg-warn/10"
                >
                  {isVi ? "Mở Đỏ + Cam" : "Show Med+"}
                </Button>
              )}
              {tradeOverlayConfig.newsPriorityFilter !== "all" && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    onTradeOverlayConfigChange({
                      ...tradeOverlayConfig,
                      newsPriorityFilter: "all",
                    })
                  }
                  className="h-6 px-2.5 text-[11px]"
                >
                  {isVi ? "Xem tất cả tin" : "Show All"}
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          role="region"
          aria-label={isVi ? "Tin tức kinh tế" : "Economic news"}
          tabIndex={0}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin px-2.5 py-2 space-y-2.5"
        >
          {groupedNews.map((group) => (
            <div key={group.date} className="space-y-1.5">
              <div className="flex items-center gap-2 px-1 pt-0.5 first:pt-0">
                <span className="font-mono tabular-nums text-[10.5px] font-semibold text-foreground/80 whitespace-nowrap">
                  {group.date}
                </span>
                <span className="h-px flex-1 bg-border/50" aria-hidden="true" />
                <span className="font-mono tabular-nums text-micro text-muted-foreground/75">
                  {group.totalCount}
                </span>
              </div>

              <div className="space-y-1.5">
                {group.slots.map((slot) => {
                  const slotMs = new Date(slot.items[0]!.at).getTime();
                  const minutesUntil =
                    newsNowMs > 0 && Number.isFinite(slotMs)
                      ? Math.round((slotMs - newsNowMs) / 60_000)
                      : null;
                  const isUpcoming = minutesUntil !== null && minutesUntil > 0;

                  return (
                    <div
                      key={`${group.date}-${slot.time}`}
                      className={cn(
                        "rounded-xl overflow-hidden flex items-stretch shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]",
                        FROSTED_PANEL_CARD,
                      )}
                    >
                      <div className={cn("min-w-[84px] sm:min-w-[96px] shrink-0 border-r border-border/40 dark:border-white/[0.08] px-2 py-2 flex flex-col items-start justify-center gap-1", FROSTED_PANEL_CHROME)}>
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-foreground/90 leading-none whitespace-nowrap">
                          {slot.time}
                        </span>
                        {isUpcoming && minutesUntil !== null && (
                          <DurationFlow
                            totalMinutes={minutesUntil}
                            locale={locale}
                            prefix={isVi ? "Còn " : "in "}
                            className="px-1 py-0.5 rounded-[4px] border border-primary/25 bg-primary/10 font-mono tabular-nums text-micro font-semibold text-primary leading-none"
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 divide-y divide-border/35">
                        {slot.items.map((ev, idx) => {
                          const isHigh = ev.impact === "high";
                          const isMed = ev.impact === "medium";
                          const dotCls = isHigh
                            ? "bg-bear"
                            : isMed
                              ? "bg-warn"
                              : "bg-muted-foreground/45";

                          return (
                            <div
                              key={`${ev.currency}-${ev.title}-${ev.at}-${idx}`}
                              role="link"
                              tabIndex={0}
                              onClick={() =>
                                navigate({ to: "/macro", search: { tab: "calendar" } })
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  navigate({ to: "/macro", search: { tab: "calendar" } });
                                }
                              }}
                              className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary/60 transition-colors"
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span
                                  aria-hidden="true"
                                  className={cn("size-1.5 rounded-full shrink-0", dotCls)}
                                />
                                <span
                                  className={cn(
                                    "w-8 text-micro font-mono tabular-nums shrink-0",
                                    isHigh
                                      ? "font-semibold text-bear"
                                      : isMed
                                        ? "font-medium text-warn"
                                        : "text-muted-foreground",
                                  )}
                                >
                                  {ev.currency}
                                </span>
                                <span className="font-medium text-foreground truncate">{ev.title}</span>
                                {isHigh && (
                                  <Badge
                                    variant="destructive"
                                    size="sm"
                                    className="text-micro font-mono font-medium shrink-0"
                                  >
                                    {isVi ? "Mạnh" : "High"}
                                  </Badge>
                                )}
                              </div>

                              <div className="flex items-center gap-2.5 text-[10.5px] shrink-0">
                                {ev.actual && (
                                  <span className="text-bull font-semibold">
                                    <span className="text-muted-foreground/60 font-normal mr-1">Act</span>
                                    <span className="font-mono tabular-nums">{ev.actual}</span>
                                  </span>
                                )}
                                {ev.forecast && (
                                  <span className="text-foreground/85">
                                    <span className="text-muted-foreground/60 mr-1">Fcst</span>
                                    <span className="font-mono tabular-nums">{ev.forecast}</span>
                                  </span>
                                )}
                                {ev.previous && (
                                  <span className="hidden md:inline text-muted-foreground">
                                    <span className="text-muted-foreground/55 mr-1">Prev</span>
                                    <span className="font-mono tabular-nums">{ev.previous}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
