"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  ClockIcon,
  ZapIcon,
  FlameIcon,
  RadioIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/ui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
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

type SessionPillDef = {
  id: string;
  code: string;
  name: string;
  vnHours: string;
  vnOpen: string;
  vnSegments: Array<{ startMin: number; endMin: number }>;
};

const FOREX_PILLS: SessionPillDef[] = [
  {
    id: "sydney",
    code: "SYD",
    name: "Sydney",
    vnHours: "04:00 - 13:00",
    vnOpen: "04:00",
    vnSegments: [{ startMin: 4 * 60, endMin: 13 * 60 }],
  },
  {
    id: "tokyo",
    code: "TKO",
    name: "Tokyo",
    vnHours: "07:00 - 16:00",
    vnOpen: "07:00",
    vnSegments: [{ startMin: 7 * 60, endMin: 16 * 60 }],
  },
  {
    id: "london",
    code: "LDN",
    name: "London",
    vnHours: "14:00 - 23:00",
    vnOpen: "14:00",
    vnSegments: [{ startMin: 14 * 60, endMin: 23 * 60 }],
  },
  {
    id: "new_york",
    code: "NYC",
    name: "New York",
    vnHours: "20:00 - 05:00",
    vnOpen: "20:00",
    vnSegments: [
      { startMin: 20 * 60, endMin: 24 * 60 },
      { startMin: 0, endMin: 5 * 60 },
    ],
  },
];

export function SessionCockpitCard({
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

  // Clock format UTC & VN
  const clockPair = useMemo(() => {
    const utc = new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    const vn = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    return { utc, vn };
  }, [now]);

  // Check which of the 4 classic sessions are active
  const isPillActive = (id: string, name: string) => {
    if (isClosed) return false;
    if (activeSessions.length > 0) {
      return activeSessions.some(
        (s) => s.id === id || s.label.toLowerCase().includes(name.toLowerCase()),
      );
    }
    const win = FOREX_SESSIONS.find((w) => w.id === id);
    return win ? isInSessionWindow(now, win) : false;
  };

  const isLdnActive = isPillActive("london", "London");
  const isNycActive = isPillActive("new_york", "New York");
  const isOverlapActive = isLdnActive && isNycActive;
  const vnMinuteOfDay = useMemo(() => (utcMinuteOfDay(now) + 7 * 60) % 1440, [now]);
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
    <section className="flex flex-col gap-2 p-2.5 text-card-foreground">
      {/* Avionics Bay 03 Header — index chip + title + live market status + chevron */}
      <div className="flex items-center justify-between gap-1.5 text-[11px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-[10px] font-bold px-1 py-0.25 rounded bg-muted/60 border border-border-subtle text-muted-foreground leading-none shrink-0">
            03
          </span>
          <ClockIcon className="size-3.5 text-primary shrink-0" />
          <span className="tracking-wider whitespace-nowrap">
            {isVi ? "Phiên Giao Dịch" : "Forex Sessions"}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="normal-case text-[11px] text-muted-foreground/90 whitespace-nowrap inline-flex items-baseline gap-1">
            <span>VN</span>
            <TimeFlow time={clockPair.vn} duration={300} className="font-mono text-foreground font-medium" />
          </span>
          {isClosed ? (
            <span className="text-[11px] px-1.5 py-0.5 rounded border border-warn/30 bg-warn/10 text-warn font-semibold leading-none whitespace-nowrap">
              {isVi ? "ĐÓNG" : "CLOSED"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              {holidayNotice && (
                <span
                  className="text-[10px] px-1 py-0.5 rounded border border-warn/35 bg-warn/10 text-warn font-semibold leading-none"
                  title={holidayNotice}
                >
                  {isVi ? "LỄ" : "HOL"}
                </span>
              )}
              <span className="text-[11px] px-1.5 py-0.5 rounded border border-bull/25 bg-bull/10 text-bull font-semibold leading-none inline-flex items-center gap-1 whitespace-nowrap">
                <span className="size-1.5 rounded-full bg-bull" />
                <span>{isVi ? "MỞ" : "OPEN"}</span>
              </span>
            </span>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapse}
            aria-expanded={!isCollapsed}
            className="size-5 text-muted-foreground active:scale-90 transition-transform duration-150"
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

      <CollapsibleContent open={!isCollapsed} innerClassName="flex flex-col gap-2">
          {isClosed ? (
            <div className="p-2.5 rounded-xl bg-background/65 border border-border-subtle text-xs text-muted-foreground/90 leading-snug">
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

              {/* 24H Live Avionics Session Radar Strip */}
              <div
                data-slot="session-radar-24h"
                className="rounded-xl bg-background/70 border border-border-subtle p-2 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="uppercase tracking-wider font-semibold text-muted-foreground">
                    24H RADAR (VN)
                  </span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded border leading-none font-semibold",
                      isOverlapActive
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-border-subtle bg-muted/40 text-muted-foreground",
                    )}
                  >
                    {isOverlapActive
                      ? (isVi ? "ĐỈNH LDN·NYC" : "PEAK LDN·NYC")
                      : "LDN·NYC 20–23h"}
                  </span>
                </div>

                <div className="relative h-11 rounded-md bg-muted/20 border border-border-subtle/70 overflow-hidden flex flex-col justify-between py-1">
                  {/* Peak Overlap Band: 20:00–23:00 VN (1200..1380 / 1440 = 83.33%..95.83%) */}
                  <div
                    className="absolute inset-y-0 bg-primary/12 border-x border-primary/25 pointer-events-none"
                    style={{ left: "83.33%", width: "12.5%" }}
                    aria-hidden="true"
                  />

                  {FOREX_PILLS.map((pill) => {
                    const active = isPillActive(pill.id, pill.name);
                    return (
                      <div key={`radar-${pill.id}`} className="relative h-1.5 w-full">
                        {pill.vnSegments.map((seg, idx) => {
                          const leftPct = ((seg.startMin / 1440) * 100).toFixed(2);
                          const widthPct = (((seg.endMin - seg.startMin) / 1440) * 100).toFixed(2);
                          return (
                            <span
                              key={idx}
                              className={cn(
                                "absolute inset-y-0 rounded-full transition-colors",
                                active
                                  ? isOverlapActive && (pill.id === "london" || pill.id === "new_york")
                                    ? "bg-primary/85"
                                    : "bg-bull/80"
                                  : "bg-muted-foreground/22",
                              )}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              title={`${pill.code}: ${pill.vnHours} VN`}
                            />
                          );
                        })}
                      </div>
                    );
                  })}

                  {/* Live NOW vertical sweep cursor */}
                  <div
                    className="absolute inset-y-0 w-[1.5px] bg-primary pointer-events-none z-10"
                    style={{ left: `${vnNowPct}%` }}
                    suppressHydrationWarning
                    aria-hidden="true"
                  >
                    <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 size-1.5 rotate-45 bg-primary rounded-[1px]" />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[9.5px] font-mono tabular-nums text-muted-foreground/75 leading-none px-0.5">
                  <span>00</span>
                  <span>06</span>
                  <span>12</span>
                  <span>18</span>
                  <span>24</span>
                </div>
              </div>

              {/* 4-Switch Avionics World Session Matrix */}
              <div className="grid grid-cols-4 gap-1">
                {FOREX_PILLS.map((pill) => {
                  const active = isPillActive(pill.id, pill.name);
                  return (
                    <div
                      key={pill.id}
                      className={cn(
                        "flex flex-col px-1.5 py-1.5 rounded-lg border text-center transition-colors",
                        active
                          ? "bg-bull/12 border-bull/35 border-t-2 border-t-bull text-bull"
                          : "bg-muted/20 border-border-subtle text-muted-foreground hover:bg-muted/35",
                      )}
                      title={`${pill.name} (${pill.vnHours} VN)`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono font-bold leading-none">
                        <span>{pill.code}</span>
                        <span
                          className={cn(
                            "size-1.5 rounded-full shrink-0",
                            active
                              ? "bg-bull animate-pulse"
                              : "bg-muted-foreground/30",
                          )}
                        />
                      </div>
                      <span
                        className={cn(
                          "text-[11px] mt-1 leading-none font-medium",
                          !active && "font-mono tabular-nums",
                        )}
                      >
                        {active ? (isVi ? "Mở" : "Open") : pill.vnOpen}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* ICT Killzone & Overlap Transponder Ledger */}
              <div className="flex flex-col divide-y divide-border-subtle rounded-lg bg-muted/20 border border-border-subtle text-xs">
                <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                  <span className="text-muted-foreground font-medium flex items-center gap-1 whitespace-nowrap shrink-0">
                    <ZapIcon className="size-3 text-warn shrink-0" />
                    <span>Killzone:</span>
                  </span>

                  {activeKillzones.length > 0 ? (
                    <Badge variant="warning" size="sm" dot="pulse" className="h-5 px-1.5 text-[11px] font-semibold shrink-0">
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
                      <span className="shrink-0 font-mono tabular-nums text-primary inline-flex items-baseline">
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
                      {isVi ? "Chờ mở phiên" : "Waiting open"}
                    </span>
                  )}
                </div>

                {/* Overlap & UTC Reference */}
                <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px]">
                  <span className="text-muted-foreground flex items-center gap-1 whitespace-nowrap">
                    <FlameIcon className="size-3 text-bear shrink-0" />
                    <span>{isVi ? "Trùng phiên:" : "Overlap:"}</span>
                  </span>
                  {isOverlapActive ? (
                    <Badge variant="success" size="sm" dot="pulse" className="h-5 px-1.5 text-[11px] font-semibold shrink-0">
                      <FlameIcon className="size-2.5 shrink-0" />
                      <span>
                        {isVi ? "Đang mở (Đỉnh vol)" : "Active (Peak vol)"}
                      </span>
                    </Badge>
                  ) : (
                    <span className="font-mono text-primary font-medium whitespace-nowrap shrink-0">
                      19:00–22:00 VN · UTC <TimeFlow time={clockPair.utc} duration={300} className="font-mono text-muted-foreground" />
                    </span>
                  )}
                </div>

                {/* Active Silver Bullet Window */}
                {activeSb && (
                  <div className="flex items-center justify-between px-2 py-1.5 text-[11px] text-primary">
                    <span className="flex items-center gap-1 font-semibold whitespace-nowrap">
                      <RadioIcon className="w-3 h-3 animate-spin shrink-0" />
                      <span>Silver Bullet:</span>
                    </span>
                    <span className="font-bold underline">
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
}
