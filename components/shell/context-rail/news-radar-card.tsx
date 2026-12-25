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
import { FROSTED_PANEL_CHROME, FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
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
    <section className="flex flex-col gap-2 p-3 text-card-foreground">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground font-medium min-h-6">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-foreground/90">
            {headerTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {redCount > 0 && (
            <Badge variant="destructive" size="sm" className="h-5 px-1.5 text-[11px] font-sans font-medium">
              <RollingNumber value={redCount} className="font-mono" />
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
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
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
                          "rounded-lg border overflow-hidden transition-colors",
                          slotHasLockout
                            ? "bg-destructive/10 border-destructive/50"
                            : FROSTED_PANEL_SUBCARD,
                        )}
                      >
                        <div className={cn("flex items-center justify-between gap-1.5 px-2 py-1 border-b border-border-subtle/70 dark:border-white/[0.08] text-[11px] font-mono tabular-nums", FROSTED_PANEL_CHROME)}>
                          <span className="font-semibold text-foreground whitespace-nowrap">
                            {slot.time}
                          </span>
                          <span
                            className={cn(
                              "tabular-nums shrink-0 font-medium whitespace-nowrap",
                              countdown === "đang ra tin" ||
                                countdown === "releasing now"
                                ? "text-destructive font-bold"
                                : isImminent
                                  ? "px-1.5 py-0.5 rounded bg-warn/15 text-warn border border-warn/30 font-semibold leading-none"
                                  : diffMins > 0
                                    ? "text-muted-foreground"
                                    : "text-muted-foreground/70",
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

                        <div className="divide-y divide-border-subtle/60">
                          {slot.items.map((ev, idx) => {
                            const isHigh = ev.impact === "high";
                            const isMedium = ev.impact === "medium";
                            return (
                              <Link
                                key={`${ev.at}-${ev.currency}-${idx}`}
                                to="/macro"
                                search={{ tab: "calendar" }}
                                className="flex flex-col gap-0.5 px-2.5 py-1.5 hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary/60 transition-colors"
                                title={
                                  isVi
                                    ? `Chỉ số: ${ev.title}\nDự báo: ${ev.forecast || "--"} · Kỳ trước: ${ev.previous || "--"}${ev.actual ? ` · Thực tế: ${ev.actual}` : ""}`
                                    : `Indicator: ${ev.title}\nForecast: ${ev.forecast || "--"} · Previous: ${ev.previous || "--"}${ev.actual ? ` · Actual: ${ev.actual}` : ""}`
                                }
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={cn(
                                      "size-1.5 rounded-full shrink-0",
                                      isHigh
                                        ? "bg-bear"
                                        : isMedium
                                          ? "bg-warn"
                                          : "bg-muted-foreground/35",
                                    )}
                                    aria-hidden="true"
                                  />
                                  <span
                                    className={cn(
                                      "text-[11px] font-mono tabular-nums shrink-0",
                                      isHigh
                                        ? "font-semibold text-bear"
                                        : isMedium
                                          ? "font-medium text-warn"
                                          : "text-muted-foreground",
                                    )}
                                  >
                                    {ev.currency}
                                  </span>
                                  <span className="text-[11px] text-foreground font-medium leading-tight truncate">
                                    {ev.title}
                                  </span>
                                </div>

                                <div className="pl-3 text-[11px] font-mono tabular-nums text-muted-foreground truncate">
                                  {ev.actual ? (
                                    <span>
                                      <span className="text-foreground font-medium">
                                        {isVi ? `TT: ${ev.actual}` : `Act: ${ev.actual}`}
                                      </span>
                                      <span className="opacity-80">
                                        {` · `}
                                        {isVi
                                          ? `DB: ${ev.forecast || "--"}`
                                          : `Fcst: ${ev.forecast || "--"}`}
                                      </span>
                                    </span>
                                  ) : (
                                    <span>
                                      {isVi
                                        ? `Dự báo: ${ev.forecast || "--"}`
                                        : `Forecast: ${ev.forecast || "--"}`}
                                    </span>
                                  )}
                                </div>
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
            <div className="py-2.5 px-2 rounded-lg bg-muted/25 border border-border-subtle flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground font-mono">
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
            className="flex items-center justify-center gap-1 text-[11px] font-mono text-primary/80 hover:text-primary hover:underline pt-1 border-t border-border-subtle transition-colors"
          >
            <span>
              {isVi
                ? "Xem lịch kinh tế đầy đủ"
                : "View full economic calendar"}
            </span>
            <ExternalLinkIcon className="w-2.5 h-2.5 shrink-0" />
          </Link>
      </CollapsibleContent>
    </section>
  );
});
