"use client";

import React, { memo, useState, useCallback, useMemo, useEffect } from "react";
import {
  ZapIcon,
  FlameIcon,
  RadioIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { DurationFlow, TimeFlow } from "@/components/desk/rolling-time";
import type { DeskSessionResponse } from "@/lib/desk";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInSessionWindow,
  nyMinuteOfDay,
  utcMinuteOfDay,
} from "@/lib/forex/sessions";
import { marketClosedReason } from "@/lib/forex/holiday-utils";

export type SessionCockpitCardProps = {
  sessionData?: DeskSessionResponse | null;
  now: Date;
  defaultCollapsed?: boolean;
};

const SESSION_CODES: Record<string, string> = {
  sydney: "SYD",
  tokyo: "TKO",
  london: "LDN",
  new_york: "NYC",
};

const vnMinute = (utc: number) => (utc + 7 * 60) % 1440;
const formatMinute = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

// Derive both the bars and their clock labels from the same UTC session windows.
const SESSION_ROWS = FOREX_SESSIONS.map((session) => {
  const startMin = vnMinute(session.startMin);
  const endMin = vnMinute(session.endMin);
  return {
    session,
    code: SESSION_CODES[session.id] ?? session.label,
    vnOpen: formatMinute(startMin),
    vnClose: formatMinute(endMin),
    segments: startMin < endMin
      ? [{ startMin, endMin }]
      : [{ startMin, endMin: 1440 }, { startMin: 0, endMin }],
  };
});
const london = SESSION_ROWS.find(({ session }) => session.id === "london");
const newYork = SESSION_ROWS.find(({ session }) => session.id === "new_york");

export const SessionCockpitCard = memo(function SessionCockpitCard({
  sessionData,
  now,
  defaultCollapsed = false,
}: SessionCockpitCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [isCollapsed, setIsCollapsed] = useState<boolean>(defaultCollapsed);

  useEffect(() => {
    try {
      const saved = getMigratedLocalStorageItem(
        "charterm:rail-card-session",
        "chat-lab:rail-card-session",
      );
      if (saved !== null) return setIsCollapsed(saved === "true" || saved === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            "charterm:rail-card-session",
            next ? "true" : "false",
          );
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }, []);

  const isClosed = sessionData?.isClosed ?? false;
  const holidayNotice = useMemo(() => {
    if (isClosed) return null;
    return isVi ? sessionData?.holidayNotice : sessionData?.holidayNoticeEn;
  }, [isClosed, isVi, sessionData?.holidayNotice, sessionData?.holidayNoticeEn]);
  const closedReason = useMemo(() => {
    if (!isClosed) return null;
    if (isVi) {
      return sessionData?.closedReason ?? marketClosedReason(now, "vi", sessionData?.symbol);
    }
    return sessionData?.closedReasonEn ?? marketClosedReason(now, "en", sessionData?.symbol);
  }, [isClosed, isVi, now, sessionData?.closedReason, sessionData?.closedReasonEn, sessionData?.symbol]);
  const activeSessions = sessionData?.sessions ?? [];
  const activeKillzones = sessionData?.killzones ?? [];
  const silverBullets = sessionData?.silverBullets ?? [];

  // Clock format VN (local time)
  const clockPair = useMemo(() => {
    const vn = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    return { vn };
  }, [now]);

  const isActive = ({ session }: typeof SESSION_ROWS[number]) => {
    if (isClosed) return false;
    if (!activeSessions.length) return isInSessionWindow(now, session);
    return activeSessions.some(
      (s) => s.id === session.id || s.label.toLowerCase().includes(session.label.toLowerCase()),
    );
  };

  const isOverlapActive = london && newYork && isActive(london) && isActive(newYork);
  const vnMinuteOfDay = vnMinute(utcMinuteOfDay(now));
  const vnNowPct = ((vnMinuteOfDay / 1440) * 100).toFixed(2);

  // Active Silver Bullet window
  const activeSb = silverBullets.find((sb) => sb.active);

  // Compute countdown to next killzone when no killzone is currently active
  const nextKz = useMemo(() => {
    if (isClosed) return null;
    if (activeKillzones.length > 0) return null;

    const nyMin = nyMinuteOfDay(now);
    let closestKz = null;
    let minWait = Infinity;

    for (const kz of ICT_KILLZONES) {
      if (isInSessionWindow(now, kz)) continue;
      let wait = kz.startMin - nyMin;
      if (wait <= 0) wait += 24 * 60;
      if (wait < minWait) {
        minWait = wait;
        closestKz = kz;
      }
    }

    if (!closestKz) return null;

    const hours = Math.floor(minWait / 60);
    const mins = minWait % 60;
    const timeStr =
      hours > 0
        ? isVi
          ? `${hours}h${mins > 0 ? `${mins}p` : ""}`
          : `${hours}h${mins > 0 ? `${mins}m` : ""}`
        : isVi
          ? `${mins}p`
          : `${mins}m`;
    const nextStartMs = now.getTime() + minWait * 60 * 1000;
    const vnTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(nextStartMs));

    return {
      label: closestKz.label,
      vnTime,
      timeStr,
      minWait,
    };
  }, [now, isClosed, activeKillzones, isVi]);

  return (
    <section className="flex flex-col gap-2 p-3 text-card-foreground">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground font-medium min-h-6">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-foreground/90 whitespace-nowrap">
            {isVi ? "Phiên giao dịch" : "Sessions"}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-muted-foreground whitespace-nowrap inline-flex items-baseline gap-1">
            <span>VN</span>
            <TimeFlow time={clockPair.vn} duration={300} className="font-mono text-foreground font-medium" />
          </span>
          {isClosed ? (
            <Badge variant="warning" size="sm" className="font-medium whitespace-nowrap">
              {isVi ? "Đóng" : "Closed"}
            </Badge>
          ) : (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              {holidayNotice && (
                <Badge
                  variant="warning"
                  size="sm"
                  className="font-medium"
                  title={holidayNotice}
                >
                  {isVi ? "Lễ" : "Holiday"}
                </Badge>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-bull whitespace-nowrap">
                <span className="size-1.5 rounded-full bg-bull" aria-hidden="true" />
                {isVi ? "Mở" : "Open"}
              </span>
            </span>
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
                  ? "Mở rộng khối phiên giao dịch"
                  : "Expand sessions block"
                : isVi
                  ? "Thu gọn khối phiên giao dịch"
                  : "Collapse sessions block"
            }
          >
            <ToggleChevron open={!isCollapsed} className="size-3.5" />
          </Button>
        </div>
      </div>

      <CollapsibleContent open={!isCollapsed} keepMountedAfterOpen innerClassName="flex flex-col gap-2">
          {isClosed ? (
            <div className={cn("p-2.5 rounded-xl text-xs text-muted-foreground/90 leading-snug", FROSTED_PANEL_SUBCARD)}>
              <span>
                {closedReason ||
                  (isVi
                    ? "Thị trường Forex tạm đóng cửa vào cuối tuần."
                    : "Forex market is closed for the weekend.")}
              </span>
              <div className="mt-1 text-xs text-primary font-medium">
                {sessionData?.reopenTimeVN
                  ? `${isVi ? "Mở lại" : "Reopens"}: ${sessionData.reopenTimeVN}`
                  : isVi
                    ? "Mở lại: 05:00 sáng Thứ Hai (VN · UTC+7)"
                    : "Reopens: 05:00 Monday (VN · UTC+7)"}
                {(isVi ? sessionData?.reopenCountdownVi : sessionData?.reopenCountdownEn) && (
                  <span className="text-[11px] text-muted-foreground ml-1.5 font-mono">
                    ({isVi ? sessionData?.reopenCountdownVi : sessionData?.reopenCountdownEn})
                  </span>
                )}
              </div>
            </div>
          ) : (
            <>
              {holidayNotice && (
                <div className="px-2 py-1 rounded-lg bg-warn/10 border border-warn/30 text-[11px] text-warn font-medium leading-snug">
                  {holidayNotice}
                </div>
              )}

              <div
                data-slot="session-radar-24h"
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-muted-foreground"
              >
                <div className="col-start-2 relative h-4">
                  {[0, 6, 12, 18, 24].map((hour) => (
                    <span key={hour} className="absolute -translate-x-1/2" style={{ left: `${hour / 24 * 100}%` }}>
                      {String(hour).padStart(2, "0")}
                    </span>
                  ))}
                </div>
                <span className="text-right font-sans">{isVi ? "Giờ mở" : "Opens"}</span>
                {SESSION_ROWS.map((row) => {
                  const active = isActive(row);
                  return (
                    <div key={row.session.id} className="col-span-full grid grid-cols-subgrid items-center h-5" title={`${row.session.label} (${row.vnOpen}–${row.vnClose} VN)`}>
                      <span className={active ? "font-semibold text-foreground" : undefined}>{row.code}</span>
                      <div className="relative h-1.5 rounded-sm bg-muted/60">
                        {row.segments.map(({ startMin, endMin }) => (
                          <span
                            key={startMin}
                            className={cn("absolute inset-y-0 rounded-sm", active ? "bg-primary/80" : "bg-muted-foreground/30")}
                            style={{ left: `${startMin / 1440 * 100}%`, width: `${(endMin - startMin) / 1440 * 100}%` }}
                          />
                        ))}
                        <span
                          className="absolute top-1/2 -translate-y-1/2 h-6 w-px bg-foreground/80"
                          style={{ left: `${vnNowPct}%` }}
                          suppressHydrationWarning
                          aria-hidden="true"
                        />
                      </div>
                      <span className={cn("text-right", active && "text-bull font-sans font-medium")}>
                        {active ? (isVi ? "Mở" : "Open") : row.vnOpen}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* ICT Killzone & Overlap Transponder Ledger */}
              <div className={cn("flex flex-col divide-y divide-border-subtle dark:divide-white/[0.08] rounded-xl overflow-hidden text-xs", FROSTED_PANEL_SUBCARD)}>
                <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                  <span className="text-muted-foreground font-medium flex items-center gap-1 whitespace-nowrap shrink-0">
                    <ZapIcon className="size-3 text-muted-foreground shrink-0" />
                    <span>Killzone</span>
                  </span>

                  {activeKillzones.length > 0 ? (
                    <Badge variant="warning" size="sm" dot className="font-semibold shrink-0">
                      {activeKillzones.map((k) => k.label).join(", ")}
                    </Badge>
                  ) : nextKz ? (
                    <span
                      className="text-foreground font-medium text-right inline-flex items-baseline gap-1 min-w-0"
                      title={
                        isVi
                          ? `Chờ ${nextKz.label} (${nextKz.vnTime} VN)`
                          : `Waiting ${nextKz.label} (${nextKz.vnTime} VN)`
                      }
                    >
                      <span className="truncate">
                        {nextKz.label}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-muted-foreground inline-flex items-baseline">
                        (<DurationFlow
                          totalMinutes={nextKz.minWait}
                          locale={isVi ? "vi" : "en"}
                          spaced={false}
                          className="font-mono"
                        />)
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground whitespace-nowrap">
                      {isVi ? "Chờ mở phiên" : "Awaiting open"}
                    </span>
                  )}
                </div>

                {/* Overlap & UTC Reference */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 text-[11px]">
                  <span className="text-muted-foreground flex items-center gap-1 whitespace-nowrap">
                    <FlameIcon className="size-3 text-muted-foreground shrink-0" />
                    <span>{isVi ? "LDN–NYC" : "LDN–NYC overlap"}</span>
                  </span>
                  <span className={cn("font-mono font-medium", isOverlapActive ? "text-bull" : "text-foreground")}>
                    {london && newYork ? `${newYork.vnOpen}–${london.vnClose} VN` : "—"}
                  </span>
                </div>

                {/* Active Silver Bullet Window */}
                {activeSb && (
                  <div className="flex items-center justify-between px-2 py-1.5 text-[11px] text-primary">
                    <span className="flex items-center gap-1 font-semibold whitespace-nowrap">
                      <RadioIcon className="w-3 h-3 shrink-0" />
                      <span>Silver Bullet:</span>
                    </span>
                    <span className="font-medium">
                      {activeSb.label}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
      </CollapsibleContent>
    </section>
  );
});
