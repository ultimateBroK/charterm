"use client";

import React, { memo, useState, useCallback, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  ShieldCheckIcon,
  ExternalLinkIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { DurationFlow } from "@/components/desk/rolling-time";
import { groupByDateAndTime } from "@/lib/time/display";
import type { DeskCalendarEvent } from "@/lib/desk";
import type { ImpactLevel } from "@/components/desk/calendar-timeline";

export type NewsRadarCardProps = {
  events: DeskCalendarEvent[];
  highImpactCount?: number;
  now: Date;
  defaultCollapsed?: boolean;
  impacts?: ImpactLevel[];
};

export const NewsRadarCard = memo(function NewsRadarCard({
  events,
  highImpactCount,
  now,
  defaultCollapsed = true,
  impacts,
}: NewsRadarCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isOnlyHigh = Boolean(
    impacts && impacts.length === 1 && impacts[0] === "high",
  );
  const headerTitle = isOnlyHigh
    ? isVi
      ? "Tin trọng yếu"
      : "High-impact news"
    : isVi
      ? "Tin kinh tế hôm nay"
      : "Today's economic news";

  // Prop firm rule: Red news blackout (usually ±2 mins, alert 15 mins prior)
  const isHighImpactLockout = (ev: DeskCalendarEvent) => {
    if (ev.impact !== "high") return false;
    const diffMins = Math.round(
      (new Date(ev.at).getTime() - now.getTime()) / 60000,
    );
    return diffMins >= -2 && diffMins <= 15;
  };

  const hasActiveLockout = events.some(isHighImpactLockout);

  const [isCollapsed, setIsCollapsed] = useState<boolean>(
    hasActiveLockout ? false : defaultCollapsed,
  );

  useEffect(() => {
    if (hasActiveLockout) {
      setIsCollapsed(false);
      return;
    }
    try {
      const saved = getMigratedLocalStorageItem(
        "charterm:rail-card-news",
        "chat-lab:rail-card-news",
      );
      if (saved !== null) setIsCollapsed(saved === "true" || saved === "1");
    } catch {
      /* ignore */
    }
  }, [hasActiveLockout]);

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            "charterm:rail-card-news",
            next ? "true" : "false",
          );
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }, []);

  const getCountdownText = (evAt: string) => {
    const diffMins = Math.round(
      (new Date(evAt).getTime() - now.getTime()) / 60000,
    );
    if (diffMins > 60) {
      const hours = Math.floor(diffMins / 60);
      const rem = diffMins % 60;
      return isVi
        ? `sau ${hours}h${rem > 0 ? `${rem}p` : ""}`
        : `in ${hours}h${rem > 0 ? `${rem}m` : ""}`;
    }
    if (diffMins > 0) {
      return isVi ? `sau ${diffMins}p` : `in ${diffMins}m`;
    }
    if (diffMins >= -5) {
      return isVi ? "đang ra tin" : "releasing now";
    }
    return isVi ? "đã ra tin" : "released";
  };

  const redCount =
    highImpactCount ?? events.filter((e) => e.impact === "high").length;

  return (
    <section className="flex flex-col gap-2.5 px-3.5 py-3 text-card-foreground">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground font-medium min-h-5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-foreground font-semibold tracking-tight">
            {headerTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {redCount > 0 && (
            <Badge variant="destructive" size="sm" className="h-5 px-1.5 text-micro font-sans font-medium gap-1 leading-none">
              <span className="font-mono tabular-nums">{redCount}</span>
              <span>{isVi ? "Đỏ" : "High"}</span>
            </Badge>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapse}
            aria-expanded={!isCollapsed}
            className="size-6 pointer-coarse:size-8 text-muted-foreground transition-colors duration-150"
            title={
              isCollapsed
                ? isVi
                  ? "Mở rộng"
                  : "Expand"
                : isVi
                  ? "Thu gọn"
                  : "Collapse"
            }
            aria-label={
              isCollapsed
                ? isVi
                  ? "Mở rộng khối tin tức"
                  : "Expand news block"
                : isVi
                  ? "Thu gọn khối tin tức"
                  : "Collapse news block"
            }
          >
            <ToggleChevron open={!isCollapsed} className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Prop Firm Blackout Lockout Alert Banner */}
      {hasActiveLockout && (
        <Alert tone="destructive" variant="plain" className="px-2.5 py-1.5">
          <Alert.Icon />
          <Alert.Title className="font-sans text-xs font-medium">
            {isVi
              ? "Khóa lệnh: không giao dịch quanh tin đỏ (±2m)"
              : "Lockout: no trading around high-impact news (±2m)"}
          </Alert.Title>
        </Alert>
      )}

      <CollapsibleContent open={!isCollapsed} keepMountedAfterOpen innerClassName="flex flex-col gap-1.5">
          {events.length > 0 ? (
            <div className="flex flex-col gap-2">
              {groupByDateAndTime(events, (ev) => ev.at).map((group) => (
                <div key={group.date} className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 px-0.5">
                    <span className="font-mono tabular-nums text-micro font-semibold text-muted-foreground whitespace-nowrap">
                      {group.date}
                    </span>
                    <span className="h-px flex-1 bg-border-subtle" aria-hidden="true" />
                  </div>

                  {group.slots.map((slot) => {
                    const lead = slot.items[0]!;
                    const slotHasLockout = slot.items.some((ev) => isHighImpactLockout(ev));
                    const diffMins = Math.round(
                      (new Date(lead.at).getTime() - now.getTime()) / 60000,
                    );
                    const isImminent = diffMins > 0 && diffMins <= 30;
                    const countdown = getCountdownText(lead.at);

                    return (
                      <div
                        key={`${group.date}-${slot.time}`}
                        className={cn(
                          "flex flex-col overflow-hidden transition-colors",
                          slotHasLockout
                            ? "rounded-lg border bg-destructive/10 border-destructive/45"
                            : "border-b border-border/50 last:border-b-0 pb-1 last:pb-0",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1.5 px-0.5 py-1 text-micro font-mono tabular-nums">
                          <span className="font-semibold text-foreground whitespace-nowrap">
                            {slot.time}
                          </span>
                          <span
                            className={cn(
                              "tabular-nums shrink-0 font-sans font-medium whitespace-nowrap",
                              countdown === "đang ra tin" ||
                                countdown === "releasing now"
                                ? "text-destructive font-semibold"
                                : isImminent
                                  ? "text-warn font-semibold"
                                  : diffMins > 0
                                    ? "text-muted-foreground"
                                    : "text-muted-foreground/75",
                            )}
                          >
                            {diffMins > 0 ? (
                              <DurationFlow
                                totalMinutes={diffMins}
                                locale={isVi ? "vi" : "en"}
                                spaced={false}
                                prefix={isVi ? "sau " : "in "}
                                className="font-mono"
                              />
                            ) : (
                              countdown
                            )}
                          </span>
                        </div>

                        <div className="relative flex flex-col">
                          {slot.items.length > 1 && (
                            <span
                              className="pointer-events-none absolute left-[0.3125rem] top-3 bottom-3 w-px -translate-x-1/2 bg-border/70"
                              aria-hidden="true"
                            />
                          )}
                          {slot.items.map((ev, idx) => {
                            const isHigh = ev.impact === "high";
                            const isMedium = ev.impact === "medium";
                            const hasNumbers = Boolean(ev.actual || ev.forecast);
                            return (
                              <Link
                                key={`${ev.at}-${ev.currency}-${idx}`}
                                to="/macro"
                                search={{ tab: "calendar" }}
                                className="relative flex flex-col gap-0.5 pl-4 pr-1.5 py-1.5 -mx-0.5 rounded-md hover:bg-muted/45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary/60 transition-colors"
                                title={
                                  isVi
                                    ? `Chỉ số: ${ev.title}\nDự báo: ${ev.forecast || "--"} · Kỳ trước: ${ev.previous || "--"}${ev.actual ? ` · Thực tế: ${ev.actual}` : ""}`
                                    : `Indicator: ${ev.title}\nForecast: ${ev.forecast || "--"} · Previous: ${ev.previous || "--"}${ev.actual ? ` · Actual: ${ev.actual}` : ""}`
                                }
                              >
                                <span
                                  className={cn(
                                    "absolute left-[0.4375rem] top-[0.6875rem] -translate-x-1/2 size-1.5 rounded-full shrink-0",
                                    isHigh
                                      ? "bg-bear ring-2 ring-background/70"
                                      : isMedium
                                        ? "bg-warn ring-2 ring-background/70"
                                        : "bg-muted-foreground/45 ring-2 ring-background/70",
                                  )}
                                  aria-hidden="true"
                                />
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={cn(
                                      "text-micro font-mono tabular-nums shrink-0",
                                      isHigh
                                        ? "font-semibold text-bear"
                                        : isMedium
                                          ? "font-medium text-warn"
                                          : "text-muted-foreground",
                                    )}
                                  >
                                    {ev.currency}
                                  </span>
                                  <span
                                    className={cn(
                                      "text-micro leading-tight truncate",
                                      isHigh
                                        ? "font-semibold text-foreground"
                                        : "font-medium text-foreground/90",
                                    )}
                                  >
                                    {ev.title}
                                  </span>
                                </div>

                                {hasNumbers && (
                                  <div className="text-micro font-sans text-muted-foreground truncate">
                                    {ev.actual ? (
                                      <span>
                                        <span className="text-foreground font-medium">
                                          {isVi ? "TT: " : "Act: "}
                                          <span className="font-mono tabular-nums font-semibold">{ev.actual}</span>
                                        </span>
                                        {ev.forecast && (
                                          <span className="opacity-85">
                                            {" · "}
                                            {isVi ? "DB: " : "Fcst: "}
                                            <span className="font-mono tabular-nums">{ev.forecast}</span>
                                          </span>
                                        )}
                                      </span>
                                    ) : (
                                      <span>
                                        {isVi ? "Dự báo: " : "Forecast: "}
                                        <span className="font-mono tabular-nums text-foreground/85">{ev.forecast}</span>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="py-2.5 px-2 rounded-lg bg-muted/25 border border-border-subtle flex items-center justify-center gap-1.5 text-center text-micro text-muted-foreground font-mono">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-bull" />
              <span>
                {isVi
                  ? isOnlyHigh
                    ? "Không có tin tức trọng yếu hôm nay"
                    : "Không có tin tức Med/High hôm nay"
                  : isOnlyHigh
                    ? "No high-impact news today"
                    : "No Med/High news today"}
              </span>
            </div>
          )}

          {/* Footer Navigation Link */}
          <Link
            to="/macro"
            search={{ tab: "calendar" }}
            className="flex items-center justify-center gap-1.5 text-micro font-sans font-medium text-primary/90 hover:text-primary pt-2 border-t border-border/60 transition-colors"
          >
            <span>
              {isVi
                ? "Xem lịch kinh tế đầy đủ"
                : "View full economic calendar"}
            </span>
            <ExternalLinkIcon className="size-3 shrink-0" />
          </Link>
      </CollapsibleContent>
    </section>
  );
});
