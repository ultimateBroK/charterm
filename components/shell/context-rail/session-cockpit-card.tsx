"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  ClockIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ZapIcon,
  FlameIcon,
  RadioIcon,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { DurationFlow, TimeFlow } from "@/components/ui/number-flow";
import type { DeskSessionResponse } from "@/lib/desk";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInSessionWindow,
  nyMinuteOfDay,
} from "@/lib/forex/sessions";

export type SessionCockpitCardProps = {
  sessionData?: DeskSessionResponse | null;
  now: Date;
  defaultCollapsed?: boolean;
};

const FOREX_PILLS = [
  { id: "sydney", code: "SYD", name: "Sydney", vnHours: "04:00 - 13:00", vnOpen: "04:00" },
  { id: "tokyo", code: "TKO", name: "Tokyo", vnHours: "07:00 - 16:00", vnOpen: "07:00" },
  { id: "london", code: "LDN", name: "London", vnHours: "14:00 - 23:00", vnOpen: "14:00" },
  { id: "new_york", code: "NYC", name: "New York", vnHours: "20:00 - 05:00", vnOpen: "20:00" },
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
  const closedReason = sessionData?.closedReason;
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
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2.5 text-card-foreground">
      {/* Header — single line */}
      <div className="flex items-center justify-between text-[11px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <ClockIcon className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="tracking-wider whitespace-nowrap">
            {isVi ? "Phiên Giao Dịch" : "Forex Sessions"}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={toggleCollapse}
          className="size-5 rounded text-muted-foreground"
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
          {isCollapsed ? (
            <ChevronDownIcon className="w-3.5 h-3.5" />
          ) : (
            <ChevronUpIcon className="w-3.5 h-3.5" />
          )}
        </Button>
      </div>

      {/* Synchronized Clock & Market State Row */}
      <div className="flex items-center justify-between text-[10.5px] font-mono px-0.5">
        <span className="text-muted-foreground/90 whitespace-nowrap tracking-tight inline-flex items-baseline gap-1">
          <span>UTC</span>
          <TimeFlow time={clockPair.utc} duration={300} className="font-mono" />
          <span>· VN</span>
          <TimeFlow time={clockPair.vn} duration={300} className="font-mono" />
        </span>
        {isClosed ? (
          <span className="text-warn font-semibold whitespace-nowrap">
            {isVi ? "ĐÃ ĐÓNG CỬA" : "MARKET CLOSED"}
          </span>
        ) : (
          <span className="text-bull font-semibold flex items-center gap-1.5 whitespace-nowrap">
            <span className="size-1.5 rounded-full bg-bull animate-pulse" />
            <span>{isVi ? "THỊ TRƯỜNG MỞ" : "MARKET OPEN"}</span>
          </span>
        )}
      </div>

      {!isCollapsed && (
        <div className="flex flex-col gap-2 pt-0.5 animate-in fade-in-50 duration-200">
          {isClosed ? (
            <div className="p-2 rounded-md bg-muted/20 border border-border/30 text-[11px] text-muted-foreground/90 leading-snug">
              <span>
                {closedReason ||
                  (isVi
                    ? "Thị trường Forex tạm đóng cửa vào cuối tuần."
                    : "Forex market is closed for the weekend.")}
              </span>
              <div className="mt-1 text-[10.5px] font-mono text-primary font-medium">
                {isVi
                  ? "Mở lại: 05:00 sáng Thứ Hai (VN · UTC+7)"
                  : "Reopens: 05:00 Monday (VN · UTC+7)"}
              </div>
            </div>
          ) : (
            <>
              {/* 4-Pill World Session Matrix */}
              <div className="grid grid-cols-4 gap-1.5">
                {FOREX_PILLS.map((pill) => {
                  const active = isPillActive(pill.id, pill.name);
                  return (
                    <div
                      key={pill.id}
                      className={cn(
                        "flex flex-col p-1.5 rounded-lg border text-center transition-all",
                        active
                          ? "bg-bull/15 border-bull/40 text-bull shadow-[0_0_8px_rgba(16,185,129,0.12)]"
                          : "bg-muted/20 border-border/30 text-muted-foreground hover:bg-muted/30",
                      )}
                      title={`${pill.name} (${pill.vnHours} VN)`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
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
                      <span className="text-[10px] font-mono mt-1 tabular-nums truncate font-medium">
                        {active ? (isVi ? "Mở" : "Open") : pill.vnOpen}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* ICT Killzone Radar */}
              <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-muted/20 border border-border/30 text-[10.5px]">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground font-medium flex items-center gap-1.5 whitespace-nowrap">
                    <ZapIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>ICT Killzone:</span>
                  </span>

                  {activeKillzones.length > 0 ? (
                    <span className="font-mono font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded text-[10px] animate-pulse whitespace-nowrap shrink-0">
                      {activeKillzones.map((k) => k.label).join(", ")}
                    </span>
                  ) : nextKz ? (
                    <span
                      className="font-mono text-foreground font-medium truncate max-w-[155px] text-right inline-flex items-baseline gap-1"
                      title={
                        isVi
                          ? `Chờ ${nextKz.label} (${nextKz.vnTime} VN)`
                          : `Waiting ${nextKz.label} (${nextKz.vnTime} VN)`
                      }
                    >
                      <span className="truncate">
                        {isVi ? `Chờ ${nextKz.label}` : `Waiting ${nextKz.label}`}
                      </span>
                      <span className="shrink-0 inline-flex items-baseline">
                        (<DurationFlow
                          totalMinutes={nextKz.minWait}
                          locale={isVi ? "vi" : "en"}
                          spaced={false}
                          className="font-mono"
                        />)
                      </span>
                    </span>
                  ) : (
                    <span className="font-mono text-muted-foreground whitespace-nowrap">
                      {isVi
                        ? "Chờ mở phiên tiếp theo"
                        : "Waiting for next open"}
                    </span>
                  )}
                </div>

                {/* Overlap & Liquidity Peaks */}
                <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-border/25 text-[10px]">
                  <span className="text-muted-foreground flex items-center gap-1.5 whitespace-nowrap">
                    <FlameIcon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>{isVi ? "Trùng phiên:" : "Overlap:"}</span>
                  </span>
                  {isOverlapActive ? (
                    <span className="font-mono font-bold text-bull bg-bull/15 border border-bull/30 px-1.5 py-0.5 rounded text-[9.5px] animate-pulse whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                      <FlameIcon className="size-2.5 text-bull shrink-0" />
                      <span>
                        {isVi ? "Đang mở (Đỉnh vol)" : "Active (Peak vol)"}
                      </span>
                    </span>
                  ) : (
                    <span className="font-mono text-primary font-medium whitespace-nowrap shrink-0">
                      19:00 - 22:00 VN
                    </span>
                  )}
                </div>

                {/* Active Silver Bullet Window */}
                {activeSb && (
                  <div className="flex items-center justify-between pt-1 border-t border-border/25 text-[10px] text-primary font-mono">
                    <span className="flex items-center gap-1 font-semibold whitespace-nowrap">
                      <RadioIcon className="w-3 h-3 animate-spin shrink-0" />
                      <span>Silver Bullet:</span>
                    </span>
                    <span className="font-bold underline truncate max-w-[120px]">
                      {activeSb.label}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
