"use client";

import React, { useState, useCallback, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  AlertTriangleIcon,
  ShieldCheckIcon,
  ExternalLinkIcon,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { DurationFlow } from "@/components/desk/rolling-time";
import type { DeskCalendarEvent } from "@/lib/desk";
import type { ImpactLevel } from "@/components/desk/calendar-timeline";

export type NewsRadarCardProps = {
  events: DeskCalendarEvent[];
  highImpactCount?: number;
  now: Date;
  defaultCollapsed?: boolean;
  impacts?: ImpactLevel[];
};

export function NewsRadarCard({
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
      ? "Tin Tức Trọng Yếu"
      : "High Impact News"
    : isVi
      ? "Lịch Tin Tức Hôm Nay"
      : "Today's Economic News";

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
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2.5 text-card-foreground">
      {/* Header — single line with title on left, red badge + chevron on right */}
      <div className="flex items-center justify-between text-[11px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarIcon className="w-3.5 h-3.5 text-warn shrink-0" />
          <span className="tracking-wider whitespace-nowrap">
            {headerTitle}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {redCount > 0 && (
            <span className="font-mono text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 whitespace-nowrap inline-flex items-baseline gap-0.5">
              <RollingNumber value={redCount} className="font-mono" />
              <span>{isVi ? "ĐỎ" : "RED"}</span>
            </span>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapse}
            className="text-muted-foreground"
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
            {isCollapsed ? (
              <ChevronDownIcon className="w-3.5 h-3.5" />
            ) : (
              <ChevronUpIcon className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>
      </div>

      {/* Prop Firm Blackout Lockout Alert Banner */}
      {hasActiveLockout && (
        <div className="p-1.5 rounded-md bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-center gap-1.5 font-mono text-[10px] font-bold animate-pulse whitespace-nowrap">
          <AlertTriangleIcon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span>
            {isVi
              ? "KHÓA LỆNH: Cấm trade quanh tin đỏ (±2m)!"
              : "LOCKOUT: No trading around red news (±2m)!"}
          </span>
        </div>
      )}

      {!isCollapsed && (
        <div className="flex flex-col gap-1.5 animate-in fade-in-50 duration-200">
          {events.length > 0 ? (
            <div className="flex flex-col gap-1">
              {events.map((ev, idx) => {
                const isHigh = ev.impact === "high";
                const isLockout = isHighImpactLockout(ev);
                const diffMins = Math.round(
                  (new Date(ev.at).getTime() - now.getTime()) / 60000,
                );
                const countdown = getCountdownText(ev.at);
                const timeOnly = new Intl.DateTimeFormat("en-GB", {
                  timeZone: "Asia/Ho_Chi_Minh",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                }).format(new Date(ev.at));

                return (
                  <div
                    key={`${ev.at}-${idx}`}
                    className={cn(
                      "flex flex-col gap-1 p-2 rounded-lg border transition-all",
                      isLockout
                        ? "bg-rose-500/10 border-rose-500/50"
                        : "bg-muted/15 border-border/30 hover:bg-muted/25",
                    )}
                    title={
                      isVi
                        ? `Chỉ số: ${ev.title}\nDự báo: ${ev.forecast || "--"} · Kỳ trước: ${ev.previous || "--"}${ev.actual ? ` · Thực tế: ${ev.actual}` : ""}`
                        : `Indicator: ${ev.title}\nForecast: ${ev.forecast || "--"} · Previous: ${ev.previous || "--"}${ev.actual ? ` · Actual: ${ev.actual}` : ""}`
                    }
                  >
                    {/* Top Row: Currency Badge, Title, VN Time */}
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          className={cn(
                            "text-[9.5px] font-mono font-bold px-1 py-0.2 rounded shrink-0 whitespace-nowrap",
                            isHigh
                              ? "bg-rose-500/20 text-rose-400 border border-rose-500/35"
                              : "bg-amber-500/15 text-amber-400 border border-amber-500/35",
                          )}
                        >
                          {ev.currency}
                        </span>
                        <span className="text-[11px] text-foreground font-medium truncate max-w-[145px]">
                          {ev.title}
                        </span>
                      </div>

                      <span className="font-mono tabular-nums text-[10px] text-foreground font-semibold shrink-0 whitespace-nowrap">
                        {timeOnly}
                      </span>
                    </div>

                    {/* Bottom Row: Forecast details and countdown */}
                    <div className="flex items-center justify-between text-[9.5px] font-mono text-muted-foreground pt-0.5">
                      <span className="truncate max-w-[145px]">
                        {ev.actual ? (
                          <span className="truncate">
                            <span className="text-foreground font-semibold">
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
                      </span>
                      <span
                        className={cn(
                          "tabular-nums shrink-0 font-medium whitespace-nowrap",
                          countdown === "đang ra tin" ||
                            countdown === "releasing now"
                            ? "text-rose-400 font-bold animate-pulse"
                            : diffMins > 0
                              ? "text-primary"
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
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-2.5 px-2 rounded-md bg-muted/15 border border-border/25 flex items-center justify-center gap-1.5 text-center text-[10.5px] text-muted-foreground font-mono">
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
            className="flex items-center justify-center gap-1 text-[10px] font-mono text-primary/80 hover:text-primary hover:underline pt-1 border-t border-border/25 transition-colors"
          >
            <span>
              {isVi
                ? "Xem lịch kinh tế đầy đủ"
                : "View full economic calendar"}
            </span>
            <ExternalLinkIcon className="w-2.5 h-2.5 shrink-0" />
          </Link>
        </div>
      )}
    </section>
  );
}
