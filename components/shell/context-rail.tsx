"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  ExternalLinkIcon,
  FlameIcon,
  RadioIcon,
  ShieldCheckIcon,
  WalletIcon,
  ZapIcon,
} from "lucide-react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarEvent, DeskCalendarResponse, DeskSessionResponse } from "@/lib/desk";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { ChallengeMeters } from "./challenge-meters";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInSessionWindow,
  nyMinuteOfDay,
} from "@/lib/forex/sessions";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";

type ContextRailProps = {
  className?: string;
  risk?: RiskGuardCalculation | null;
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. ACCOUNT & CAPITAL COCKPIT
// ─────────────────────────────────────────────────────────────────────────────

type AccountCockpitCardProps = {
  account: Mt5AccountSummary | null;
  defaultCollapsed?: boolean;
};

function AccountCockpitCard({ account, defaultCollapsed = false }: AccountCockpitCardProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  const balance = Number(account?.balance) || 100000;
  const equity = Number(account?.equity) || 101250;
  const floating = Number(account?.floatingProfit) || (equity - balance);
  const margin = Number(account?.margin) || 0;
  const freeMargin = Number(account?.freeMargin) || (equity - margin);
  const marginLevel =
    Number(account?.marginLevel) || (margin > 0 ? (equity / margin) * 100 : 0);

  const floatingPct = balance > 0 ? (floating / balance) * 100 : 0;
  const marginUtilPct =
    equity > 0 ? Math.min(100, Math.max(0, (margin / equity) * 100)) : 0;

  const fmtCurrency = (n: number) =>
    `$${Math.abs(n).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const brokerName = account?.broker || account?.server || "Goat Funded Ltd.";

  return (
    <LiquidGlass variant="card" className="flex flex-col gap-2 p-2.5 rounded-xl transition-all duration-200">
      {/* Header — clean title on left, status on right */}
      <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <WalletIcon className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="tracking-wider whitespace-nowrap">Tài Khoản</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center gap-1 text-[9px] font-mono text-emerald-400"
            title="MT5 WebSocket/Polling Active"
          >
            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-bold">LIVE</span>
          </div>
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="p-0.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title={isCollapsed ? "Mở rộng" : "Thu gọn"}
            aria-label={isCollapsed ? "Mở rộng khối tài khoản" : "Thu gọn khối tài khoản"}
          >
            {isCollapsed ? (
              <ChevronDownIcon className="w-3.5 h-3.5" />
            ) : (
              <ChevronUpIcon className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Hero Metric: Equity & Floating PnL Pill */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-[9px]">
          <span className="uppercase font-semibold text-muted-foreground tracking-wider whitespace-nowrap">
            Vốn thực (Equity)
          </span>
          <span
            className="font-mono text-muted-foreground/75 truncate max-w-[110px]"
            title={brokerName}
          >
            {brokerName}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1">
          <span className="text-xl font-bold font-mono tracking-tight text-foreground tabular-nums whitespace-nowrap">
            {fmtCurrency(equity)}
          </span>

          <div
            className={cn(
              "flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold tabular-nums border shrink-0 whitespace-nowrap",
              floating > 0
                ? "text-bull bg-bull/15 border-bull/30"
                : floating < 0
                  ? "text-bear bg-bear/15 border-bear/30"
                  : "text-muted-foreground bg-muted/20 border-border/30"
            )}
            title="Lãi / Lỗ tạm tính của các vị thế đang mở"
          >
            <span>
              {floating >= 0
                ? `+${fmtCurrency(floating)}`
                : `-${fmtCurrency(floating)}`}
            </span>
            <span className="text-[8.5px] opacity-80">
              ({floatingPct >= 0 ? `+${floatingPct.toFixed(1)}%` : `${floatingPct.toFixed(1)}%`})
            </span>
          </div>
        </div>
      </div>

      {!isCollapsed && (
        <div className="flex flex-col gap-2 pt-1 border-t border-border/40 animate-in fade-in-50 duration-200">
          {/* Secondary Metrics: 2x2 Clean Grid */}
          <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
            <div className="flex flex-col p-1.5 rounded-md bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[8.5px] whitespace-nowrap">Số dư (Balance)</span>
              <span className="font-mono font-semibold tabular-nums text-foreground truncate">
                {fmtCurrency(balance)}
              </span>
            </div>

            <div className="flex flex-col p-1.5 rounded-md bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[8.5px] whitespace-nowrap">Ký quỹ đã dùng</span>
              <span className="font-mono font-semibold tabular-nums text-foreground truncate">
                {fmtCurrency(margin)}
              </span>
            </div>

            <div className="flex flex-col p-1.5 rounded-md bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[8.5px] whitespace-nowrap">Ký quỹ khả dụng</span>
              <span className="font-mono font-semibold tabular-nums text-foreground truncate">
                {fmtCurrency(freeMargin)}
              </span>
            </div>

            <div className="flex flex-col p-1.5 rounded-md bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[8.5px] whitespace-nowrap">Tỷ lệ ký quỹ</span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums truncate",
                  margin === 0
                    ? "text-bull"
                    : marginLevel > 300
                      ? "text-bull"
                      : marginLevel > 150
                        ? "text-warn"
                        : "text-bear"
                )}
              >
                {margin === 0 ? "100% An toàn" : `${marginLevel.toFixed(1)}%`}
              </span>
            </div>
          </div>

          {/* Micro-meter: Margin Utilization */}
          <div className="flex flex-col gap-1 pt-0.5">
            <div className="flex items-center justify-between text-[9px]">
              <span className="text-muted-foreground font-medium whitespace-nowrap">Sử dụng ký quỹ:</span>
              <div className="flex items-center gap-1 font-mono tabular-nums shrink-0 whitespace-nowrap">
                <span className="font-semibold text-foreground">
                  {marginUtilPct.toFixed(1)}%
                </span>
                <span
                  className={cn(
                    "text-[8.5px] font-medium",
                    marginUtilPct < 30
                      ? "text-bull"
                      : marginUtilPct < 70
                        ? "text-warn"
                        : "text-bear"
                  )}
                >
                  {marginUtilPct < 30
                    ? "· An toàn"
                    : marginUtilPct < 70
                      ? "· Cảnh báo"
                      : "· Nguy hiểm"}
                </span>
              </div>
            </div>

            <div className="h-1 rounded-full bg-muted/60 overflow-hidden relative border border-border/20">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  marginUtilPct < 30
                    ? "bg-emerald-500"
                    : marginUtilPct < 70
                      ? "bg-amber-500"
                      : "bg-rose-500"
                )}
                style={{ width: `${Math.max(2, marginUtilPct)}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </LiquidGlass>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. SESSION & ICT KILLZONES COCKPIT
// ─────────────────────────────────────────────────────────────────────────────

type SessionCockpitCardProps = {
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

function SessionCockpitCard({
  sessionData,
  now,
  defaultCollapsed = false,
}: SessionCockpitCardProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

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
    return `UTC ${utc} · VN ${vn}`;
  }, [now]);

  // Check which of the 4 classic sessions are active
  const isPillActive = (id: string, name: string) => {
    if (isClosed) return false;
    if (activeSessions.length > 0) {
      return activeSessions.some(
        (s) => s.id === id || s.label.toLowerCase().includes(name.toLowerCase())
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
    const timeStr = hours > 0 ? `${hours}h${mins > 0 ? `${mins}p` : ""}` : `${mins}p`;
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
    };
  }, [now, isClosed, activeKillzones]);

  return (
    <LiquidGlass variant="card" className="flex flex-col gap-2 p-2.5 rounded-xl transition-all duration-200">
      {/* Header — single line */}
      <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <ClockIcon className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="tracking-wider whitespace-nowrap">Phiên Giao Dịch</span>
        </div>
        <button
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          className="p-0.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          title={isCollapsed ? "Mở rộng" : "Thu gọn"}
          aria-label={isCollapsed ? "Mở rộng khối phiên giao dịch" : "Thu gọn khối phiên giao dịch"}
        >
          {isCollapsed ? (
            <ChevronDownIcon className="w-3.5 h-3.5" />
          ) : (
            <ChevronUpIcon className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Synchronized Clock & Market State Row */}
      <div className="flex items-center justify-between text-[9px] font-mono">
        <span className="text-muted-foreground/90 whitespace-nowrap">
          {clockPair}
        </span>
        {isClosed ? (
          <span className="text-warn font-semibold whitespace-nowrap">ĐÃ ĐÓNG CỬA</span>
        ) : (
          <span className="text-bull font-semibold flex items-center gap-1 whitespace-nowrap">
            <span className="size-1.5 rounded-full bg-bull animate-pulse" />
            <span>THỊ TRƯỜNG MỞ</span>
          </span>
        )}
      </div>

      {!isCollapsed && (
        <div className="flex flex-col gap-2 pt-0.5 animate-in fade-in-50 duration-200">
          {isClosed ? (
            <div className="p-2 rounded-md bg-muted/20 border border-border/30 text-[10px] text-muted-foreground/90 leading-snug">
              <span>{closedReason || "Thị trường Forex tạm đóng cửa vào cuối tuần."}</span>
              <div className="mt-1 text-[9.5px] font-mono text-primary font-medium">
                Mở lại: 05:00 sáng Thứ Hai (VN · UTC+7)
              </div>
            </div>
          ) : (
            <>
              {/* 4-Pill World Session Matrix */}
              <div className="grid grid-cols-4 gap-1">
                {FOREX_PILLS.map((pill) => {
                  const active = isPillActive(pill.id, pill.name);
                  return (
                    <div
                      key={pill.id}
                      className={cn(
                        "flex flex-col p-1.5 rounded-md border text-center transition-all",
                        active
                          ? "bg-bull/15 border-bull/40 text-bull"
                          : "bg-muted/20 border-border/30 text-muted-foreground hover:bg-muted/30"
                      )}
                      title={`${pill.name} (${pill.vnHours} VN)`}
                    >
                      <div className="flex items-center justify-between text-[9.5px] font-bold">
                        <span>{pill.code}</span>
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            active
                              ? "bg-bull animate-pulse"
                              : "bg-muted-foreground/30"
                          )}
                        />
                      </div>
                      <span className="text-[9px] font-mono mt-0.5 tabular-nums truncate">
                        {active ? "Mở" : pill.vnOpen}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* ICT Killzone Radar */}
              <div className="flex flex-col gap-1 p-2 rounded-md bg-muted/20 border border-border/30 text-[9.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground font-medium flex items-center gap-1 whitespace-nowrap">
                    <ZapIcon className="w-3 h-3 text-amber-400 shrink-0" />
                    <span>ICT Killzone:</span>
                  </span>

                  {activeKillzones.length > 0 ? (
                    <span className="font-mono font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.2 rounded text-[9px] animate-pulse whitespace-nowrap shrink-0">
                      ⚡ {activeKillzones.map((k) => k.label).join(", ")}
                    </span>
                  ) : nextKz ? (
                    <span
                      className="font-mono text-foreground font-medium truncate max-w-[130px] text-right"
                      title={`Chờ ${nextKz.label} (${nextKz.vnTime} VN)`}
                    >
                      Chờ {nextKz.label} ({nextKz.timeStr})
                    </span>
                  ) : (
                    <span className="font-mono text-muted-foreground whitespace-nowrap">Chờ phiên mới</span>
                  )}
                </div>

                {/* Overlap & Liquidity Peaks */}
                <div className="flex items-center justify-between pt-1 border-t border-border/25 text-[9px]">
                  <span className="text-muted-foreground flex items-center gap-1 whitespace-nowrap">
                    <FlameIcon className="w-3 h-3 text-rose-400 shrink-0" />
                    <span>Trùng phiên:</span>
                  </span>
                  {isOverlapActive ? (
                    <span className="font-mono font-bold text-bull bg-bull/15 border border-bull/30 px-1 py-0.2 rounded text-[8.5px] animate-pulse whitespace-nowrap shrink-0">
                      🔥 Đang mở (Đỉnh vol)
                    </span>
                  ) : (
                    <span className="font-mono text-primary font-medium whitespace-nowrap shrink-0">
                      19:00 - 22:00 VN
                    </span>
                  )}
                </div>

                {/* Active Silver Bullet Window */}
                {activeSb && (
                  <div className="flex items-center justify-between pt-1 border-t border-border/25 text-[9px] text-primary font-mono">
                    <span className="flex items-center gap-1 font-semibold whitespace-nowrap">
                      <RadioIcon className="w-3 h-3 animate-spin shrink-0" />
                      <span>Silver Bullet:</span>
                    </span>
                    <span className="font-bold underline truncate max-w-[120px]">{activeSb.label}</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </LiquidGlass>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. ECONOMIC NEWS & PROP FIRM LOCKOUT RADAR
// ─────────────────────────────────────────────────────────────────────────────

type NewsRadarCardProps = {
  events: DeskCalendarEvent[];
  highImpactCount?: number;
  now: Date;
  defaultCollapsed?: boolean;
};

function NewsRadarCard({
  events,
  highImpactCount,
  now,
  defaultCollapsed = false,
}: NewsRadarCardProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  // Prop firm rule: Red news blackout (usually ±2 mins, alert 15 mins prior)
  const isHighImpactLockout = (ev: DeskCalendarEvent) => {
    if (ev.impact !== "high") return false;
    const diffMins = Math.round((new Date(ev.at).getTime() - now.getTime()) / 60000);
    return diffMins >= -2 && diffMins <= 15;
  };

  const hasActiveLockout = events.some(isHighImpactLockout);

  const getCountdownText = (evAt: string) => {
    const diffMins = Math.round((new Date(evAt).getTime() - now.getTime()) / 60000);
    if (diffMins > 60) {
      const hours = Math.floor(diffMins / 60);
      const rem = diffMins % 60;
      return `sau ${hours}h${rem > 0 ? `${rem}p` : ""}`;
    }
    if (diffMins > 0) {
      return `sau ${diffMins}p`;
    }
    if (diffMins >= -5) {
      return "đang ra tin";
    }
    return "đã ra tin";
  };

  const redCount = highImpactCount ?? events.filter((e) => e.impact === "high").length;

  return (
    <LiquidGlass variant="card" className="flex flex-col gap-2 p-2.5 rounded-xl transition-all duration-200">
      {/* Header — single line with title on left, red badge + chevron on right */}
      <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarIcon className="w-3.5 h-3.5 text-warn shrink-0" />
          <span className="tracking-wider whitespace-nowrap">Tin Tức Trọng Yếu</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {redCount > 0 && (
            <span className="font-mono text-[8.5px] font-bold px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 whitespace-nowrap">
              {redCount} ĐỎ
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="p-0.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title={isCollapsed ? "Mở rộng" : "Thu gọn"}
            aria-label={isCollapsed ? "Mở rộng khối tin tức" : "Thu gọn khối tin tức"}
          >
            {isCollapsed ? (
              <ChevronDownIcon className="w-3.5 h-3.5" />
            ) : (
              <ChevronUpIcon className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Prop Firm Blackout Lockout Alert Banner */}
      {hasActiveLockout && (
        <div className="p-1.5 rounded-md bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-center gap-1.5 font-mono text-[9px] font-bold animate-pulse whitespace-nowrap">
          <AlertTriangleIcon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span>⚠️ KHÓA LỆNH: Cấm trade quanh tin đỏ (±2m)!</span>
        </div>
      )}

      {!isCollapsed && (
        <div className="flex flex-col gap-1.5 animate-in fade-in-50 duration-200">
          {events.length > 0 ? (
            <div className="flex flex-col gap-1">
              {events.map((ev, idx) => {
                const isHigh = ev.impact === "high";
                const isLockout = isHighImpactLockout(ev);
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
                      "flex flex-col gap-0.5 p-1.5 rounded-md border transition-all",
                      isLockout
                        ? "bg-rose-500/10 border-rose-500/50"
                        : "bg-muted/15 border-border/30 hover:bg-muted/25"
                    )}
                    title={`Chỉ số: ${ev.title}\nDự báo: ${ev.forecast || "--"} · Kỳ trước: ${ev.previous || "--"}${ev.actual ? ` · Thực tế: ${ev.actual}` : ""}`}
                  >
                    {/* Top Row: Currency Badge, Title, VN Time */}
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          className={cn(
                            "text-[8.5px] font-mono font-bold px-1 py-0.2 rounded shrink-0 whitespace-nowrap",
                            isHigh
                              ? "bg-rose-500/20 text-rose-400 border border-rose-500/35"
                              : "bg-amber-500/15 text-amber-400 border border-amber-500/35"
                          )}
                        >
                          {ev.currency}
                        </span>
                        <span className="text-[10px] text-foreground font-medium truncate max-w-[125px]">
                          {ev.title}
                        </span>
                      </div>

                      <span className="font-mono tabular-nums text-[9px] text-foreground font-semibold shrink-0 whitespace-nowrap">
                        {timeOnly}
                      </span>
                    </div>

                    {/* Bottom Row: Forecast details and countdown */}
                    <div className="flex items-center justify-between text-[8.5px] font-mono text-muted-foreground pt-0.5">
                      <span className="truncate max-w-[120px]">
                        Dự báo: {ev.forecast || "--"}
                      </span>
                      <span
                        className={cn(
                          "tabular-nums shrink-0 font-medium whitespace-nowrap",
                          countdown === "đang ra tin"
                            ? "text-rose-400 font-bold animate-pulse"
                            : countdown.includes("sau")
                              ? "text-primary"
                              : "text-muted-foreground/70"
                        )}
                      >
                        {countdown}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-2.5 px-2 rounded-md bg-muted/15 border border-border/25 flex items-center justify-center gap-1.5 text-center text-[9.5px] text-muted-foreground font-mono">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-bull" />
              <span>An toàn: Không có tin đỏ/cam 24h tới</span>
            </div>
          )}

          {/* Footer Navigation Link */}
          <Link
            to="/macro"
            search={{ tab: "calendar" }}
            className="flex items-center justify-center gap-1 text-[9px] font-mono text-primary/80 hover:text-primary hover:underline pt-1 border-t border-border/25 transition-colors"
          >
            <span>Xem lịch kinh tế chi tiết</span>
            <ExternalLinkIcon className="w-2.5 h-2.5 shrink-0" />
          </Link>
        </div>
      )}
    </LiquidGlass>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. MAIN CONTEXT RAIL CONTAINER
// ─────────────────────────────────────────────────────────────────────────────

export function ContextRail({ className, risk }: ContextRailProps) {
  // Live clock state updated every 10 seconds for real-time count down
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  // Fetch next upcoming high-impact economic events
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=next_24h&limit=4"
  );
  const events = calendarData?.events?.slice(0, 4) ?? [];

  // Fetch real-time Forex market session & killzones
  const { data: sessionData } = useDeskFetch<DeskSessionResponse>(
    "/api/desk/session",
    { refreshIntervalMs: 30_000 }
  );

  // Fetch MT5 live account stats
  const [account, setAccount] = useState<Mt5AccountSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadAccount() {
      try {
        const res = await fetch("/api/mt5/account");
        if (res.ok) {
          const json = await res.json();
          if (!cancelled && json.account) {
            setAccount(json.account);
          }
        }
      } catch {
        // Quiet fallback
      }
    }
    loadAccount();
    const interval = setInterval(loadAccount, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <aside
      className={cn(
        "liquid-glass-panel flex flex-col gap-2 w-[260px] xl:w-[260px] 2xl:w-[275px] p-2 sm:p-2.5 rounded-2xl shrink-0 overflow-y-auto overflow-x-hidden select-none z-20",
        className
      )}
      aria-label="Tactical Trading Cockpit Sidebar"
    >
      {/* 1. Account & Capital Cockpit */}
      <AccountCockpitCard account={account} />

      {/* 2. Challenge & Drawdown Radar (Khiên Ngày & Khiên Tổng) */}
      <ChallengeMeters risk={risk ?? null} />

      {/* 3. Session & ICT Killzone Cockpit (4-Pill Matrix & Countdown) */}
      <SessionCockpitCard sessionData={sessionData} now={now} />

      {/* 4. Upcoming Economic News & Prop Firm Lockout Radar */}
      <NewsRadarCard
        events={events}
        highImpactCount={calendarData?.highImpactCount}
        now={now}
      />
    </aside>
  );
}
