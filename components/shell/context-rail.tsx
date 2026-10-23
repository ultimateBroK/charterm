"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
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
import {
  DEFAULT_RISK_GUARD_CONFIG,
  PROP_FIRM_MODELS,
  type RiskGuardConfig,
  type RiskPhaseId,
} from "@/lib/mt5/risk-calc";
import {
  saveRiskGuardConfigToServer,
  saveRiskGuardConfigToStorage,
} from "@/lib/mt5/risk-guard-storage";
import { ChallengeMeters } from "./challenge-meters";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInSessionWindow,
  nyMinuteOfDay,
} from "@/lib/forex/sessions";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  CALENDAR_FILTER_CHANGED_EVENT,
  loadCalendarFilterState,
  eventImpactLevel,
  type CalendarFilterState,
  type ImpactLevel,
} from "@/components/desk/calendar-timeline";

export type ContextRailProps = {
  className?: string;
  risk?: RiskGuardCalculation | null;
  symbol?: string;
  timeframe?: string;
  onCollapse?: () => void;
};
// ─────────────────────────────────────────────────────────────────────────────
// 1. ACCOUNT & CAPITAL COCKPIT
// ─────────────────────────────────────────────────────────────────────────────

type AccountCockpitCardProps = {
  account: Mt5AccountSummary | null;
  risk?: RiskGuardCalculation | null;
  defaultCollapsed?: boolean;
};

function AccountCockpitCard({ account, risk, defaultCollapsed = false }: AccountCockpitCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("chat-lab:rail-card-account");
        if (saved !== null) return saved === "true" || saved === "1";
      } catch {
        /* ignore */
      }
    }
    return defaultCollapsed;
  });

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("chat-lab:rail-card-account", next ? "true" : "false");
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }, []);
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

  // Prop Firm Phase & Model Recognition
  const currentPhase: RiskPhaseId = (risk?.config?.phase as RiskPhaseId) || "phase1";
  const isFunded = currentPhase === "funded";

  const phaseMeta = (() => {
    switch (currentPhase) {
      case "phase1":
        return {
          label: isVi ? "Phase 1 · Đánh giá" : "Phase 1 · Evaluation",
          shortLabel: "P1",
          badgeClass: "text-sky-400 bg-sky-500/15 border-sky-500/30",
        };
      case "phase2":
        return {
          label: isVi ? "Phase 2 · Xác minh" : "Phase 2 · Verification",
          shortLabel: "P2",
          badgeClass: "text-amber-400 bg-amber-500/15 border-amber-500/30",
        };
      case "phase3":
        return {
          label: isVi ? "Phase 3 · Thử thách 3" : "Phase 3 · Challenge 3",
          shortLabel: "P3",
          badgeClass: "text-indigo-400 bg-indigo-500/15 border-indigo-500/30",
        };
      case "funded":
      default:
        return {
          label: isVi ? "Funded · Tài khoản thật" : "Funded · Live",
          shortLabel: "LIVE",
          badgeClass: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
        };
    }
  })();

  const firmName =
    risk?.brandTheme?.firmName ||
    (risk?.config?.firm ? risk.config.firm.toUpperCase() : "GOAT FUNDED");

  const modelDisplayName =
    risk?.selectedModel
      ? (isVi ? risk.selectedModel.nameVi : risk.selectedModel.name)
      : (risk?.config?.presetName || (isVi ? "2-Step Evaluation" : "2-Step Evaluation"));

  const handleSwitchPhase = useCallback((targetPhase: RiskPhaseId) => {
    const currentConfig = risk?.config || DEFAULT_RISK_GUARD_CONFIG;
    const activeModel =
      (currentConfig.modelId && PROP_FIRM_MODELS[currentConfig.modelId]) ||
      PROP_FIRM_MODELS["goat_2step_goat"];

    let targetPct = 0;
    if (targetPhase === "phase1") {
      targetPct = activeModel ? activeModel.profitTargetPhase1Percent : 10;
    } else if (targetPhase === "phase2") {
      targetPct = activeModel ? (activeModel.profitTargetPhase2Percent ?? activeModel.profitTargetPhase1Percent) : 5;
    } else if (targetPhase === "phase3") {
      targetPct = activeModel ? (activeModel.profitTargetPhase3Percent ?? activeModel.profitTargetPhase1Percent) : 5;
    } else {
      targetPct = 0;
    }

    const phaseLabel =
      targetPhase === "phase1"
        ? "Phase 1"
        : targetPhase === "phase2"
        ? "Phase 2"
        : targetPhase === "phase3"
        ? "Phase 3"
        : "Funded";

    const updatedConfig: RiskGuardConfig = {
      ...currentConfig,
      phase: targetPhase,
      profitTargetPercent: targetPct,
      presetName: `${activeModel?.name || currentConfig.firm} · ${phaseLabel}`,
      customProfitTargetAmount: null,
      customProfitTargetPercent: null,
    };

    saveRiskGuardConfigToStorage(updatedConfig, account?.login);
    saveRiskGuardConfigToServer(updatedConfig, account?.login).catch(() => {});
  }, [risk?.config, account?.login]);

  const totalSteps = risk?.selectedModel?.totalSteps ?? 2;
  const availablePhases: { id: RiskPhaseId; label: string; tooltip: string }[] = [
    { id: "phase1", label: "P1", tooltip: isVi ? "Phase 1 · Đánh giá (Evaluation)" : "Phase 1 · Evaluation" },
    ...(totalSteps >= 2
      ? [{ id: "phase2" as RiskPhaseId, label: "P2", tooltip: isVi ? "Phase 2 · Xác minh (Verification)" : "Phase 2 · Verification" }]
      : []),
    ...(totalSteps >= 3 || currentPhase === "phase3"
      ? [{ id: "phase3" as RiskPhaseId, label: "P3", tooltip: isVi ? "Phase 3 · Thử thách 3" : "Phase 3 · Challenge 3" }]
      : []),
    { id: "funded", label: "Funded", tooltip: isVi ? "Funded · Tài khoản thật (Live / Cấp vốn)" : "Funded · Live Account" },
  ];

  return (
    <LiquidGlass variant="card" className="flex flex-col gap-2 p-2.5 rounded-xl transition-all duration-200">
      {/* Header — clean title on left, status on right */}
      <div className="flex items-center justify-between text-[11px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <WalletIcon className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="tracking-wider whitespace-nowrap">{isVi ? "Tài Khoản" : "Account"}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center gap-1 text-[10px] font-mono text-emerald-400"
            title="MT5 WebSocket/Polling Active"
          >
            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-bold">LIVE</span>
          </div>
          <button
            type="button"
            onClick={toggleCollapse}
            className="p-0.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title={isCollapsed ? (isVi ? "Mở rộng" : "Expand") : (isVi ? "Thu gọn" : "Collapse")}
            aria-label={isCollapsed ? (isVi ? "Mở rộng khối tài khoản" : "Expand account block") : (isVi ? "Thu gọn khối tài khoản" : "Collapse account block")}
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
        <div className="flex items-center justify-between text-[10px]">
          <span className="uppercase font-semibold text-muted-foreground tracking-wider whitespace-nowrap">
            {isVi ? "Vốn thực (Equity)" : "Equity"}
          </span>
          <span
            className="font-mono text-muted-foreground/75 truncate max-w-[160px]"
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
              "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-mono font-bold tabular-nums border shrink-0 whitespace-nowrap",
              floating > 0
                ? "text-bull bg-bull/15 border-bull/30"
                : floating < 0
                  ? "text-bear bg-bear/15 border-bear/30"
                  : "text-muted-foreground bg-muted/20 border-border/30"
            )}
            title={isVi ? "Lãi / Lỗ tạm tính của các vị thế đang mở" : "Floating PnL of open positions"}
          >
            <span>
              {floating >= 0
                ? `+${fmtCurrency(floating)}`
                : `-${fmtCurrency(floating)}`}
            </span>
            <span className="text-[9.5px] opacity-80">
              ({floatingPct >= 0 ? `+${floatingPct.toFixed(1)}%` : `${floatingPct.toFixed(1)}%`})
            </span>
          </div>
        </div>
      </div>

      {/* Prop Firm Phase & Model Recognition Strip with Quick Switcher */}
      <div className="flex flex-col gap-1.5 p-2 rounded-lg bg-muted/20 border border-border/30">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-semibold text-foreground text-[10.5px] truncate" title={`${firmName} · ${modelDisplayName}`}>
              {firmName}
            </span>
            <span
              className={cn(
                "font-mono font-bold px-1.5 py-0.5 rounded text-[9.5px] border leading-none tracking-tight whitespace-nowrap shrink-0",
                phaseMeta.badgeClass
              )}
            >
              {phaseMeta.label}
            </span>
          </div>
          <span className="text-[9.5px] font-mono text-muted-foreground/90 shrink-0">
            {isFunded
              ? (isVi ? "Tài khoản Live" : "Live Account")
              : (isVi ? `Mục tiêu: ${risk?.profitTarget?.targetPercent ?? 8}%` : `Target: ${risk?.profitTarget?.targetPercent ?? 8}%`)}
          </span>
        </div>

        {/* Phase Quick Switch Buttons */}
        <div className="flex items-center justify-between gap-1 pt-1 border-t border-border/25">
          <span className="text-[9.5px] uppercase font-bold text-muted-foreground tracking-wider shrink-0">
            {isVi ? "Chuyển Phase:" : "Phase:"}
          </span>
          <div className="flex items-center gap-1">
            {availablePhases.map((p) => {
              const isActive = currentPhase === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSwitchPhase(p.id)}
                  title={p.tooltip}
                  className={cn(
                    "px-2 py-0.5 rounded text-[9.5px] font-mono font-bold border transition-all cursor-pointer whitespace-nowrap",
                    isActive
                      ? p.id === "phase1"
                        ? "bg-sky-500/20 text-sky-300 border-sky-500/50 shadow-xs"
                        : p.id === "phase2"
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-xs"
                        : p.id === "phase3"
                        ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/50 shadow-xs"
                        : "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-xs"
                      : "bg-muted/30 text-muted-foreground hover:text-foreground hover:bg-muted/60 border-border/30"
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {!isCollapsed && (
        <div className="flex flex-col gap-2 pt-1 border-t border-border/40 animate-in fade-in-50 duration-200">
          {/* Secondary Metrics: 2x2 Clean Grid */}
          <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
            <div className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[9.5px] whitespace-nowrap">{isVi ? "Số dư (Balance)" : "Balance"}</span>
              <span className="font-mono font-semibold tabular-nums text-[11px] text-foreground truncate">
                {fmtCurrency(balance)}
              </span>
            </div>

            <div className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[9.5px] whitespace-nowrap">{isVi ? "Ký quỹ đã dùng" : "Used Margin"}</span>
              <span className="font-mono font-semibold tabular-nums text-[11px] text-foreground truncate">
                {fmtCurrency(margin)}
              </span>
            </div>

            <div className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[9.5px] whitespace-nowrap">{isVi ? "Ký quỹ khả dụng" : "Free Margin"}</span>
              <span className="font-mono font-semibold tabular-nums text-[11px] text-foreground truncate">
                {fmtCurrency(freeMargin)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[9.5px] whitespace-nowrap">{isVi ? "Tỷ lệ ký quỹ" : "Margin Level"}</span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums text-[11px] truncate",
                  margin === 0
                    ? "text-bull"
                    : marginLevel > 300
                      ? "text-bull"
                      : marginLevel > 150
                        ? "text-warn"
                        : "text-bear"
                )}
              >
                {margin === 0 ? (isVi ? "100% An toàn" : "100% Safe") : `${marginLevel.toFixed(1)}%`}
              </span>
            </div>
          </div>

          {/* Micro-meter: Margin Utilization */}
          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-muted-foreground font-medium whitespace-nowrap">{isVi ? "Sử dụng ký quỹ:" : "Margin Utilization:"}</span>
              <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0 whitespace-nowrap">
                <span className="font-semibold text-foreground">
                  {marginUtilPct.toFixed(1)}%
                </span>
                <span
                  className={cn(
                    "text-[9.5px] font-medium",
                    marginUtilPct < 30
                      ? "text-bull"
                      : marginUtilPct < 70
                        ? "text-warn"
                        : "text-bear"
                  )}
                >
                  {marginUtilPct < 30
                    ? (isVi ? "· An toàn" : "· Safe")
                    : marginUtilPct < 70
                      ? (isVi ? "· Cảnh báo" : "· Warning")
                      : (isVi ? "· Nguy hiểm" : "· Danger")}
                </span>
              </div>
            </div>

            <div className="h-1.5 rounded-full bg-muted/60 overflow-hidden relative border border-border/20">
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
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("chat-lab:rail-card-session");
        if (saved !== null) return saved === "true" || saved === "1";
      } catch {
        /* ignore */
      }
    }
    return defaultCollapsed;
  });

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("chat-lab:rail-card-session", next ? "true" : "false");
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
    const timeStr = hours > 0
      ? (isVi ? `${hours}h${mins > 0 ? `${mins}p` : ""}` : `${hours}h${mins > 0 ? `${mins}m` : ""}`)
      : (isVi ? `${mins}p` : `${mins}m`);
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
      <div className="flex items-center justify-between text-[11px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <ClockIcon className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="tracking-wider whitespace-nowrap">{isVi ? "Phiên Giao Dịch" : "Forex Sessions"}</span>
        </div>
        <button
          type="button"
          onClick={toggleCollapse}
          className="p-0.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          title={isCollapsed ? (isVi ? "Mở rộng" : "Expand") : (isVi ? "Thu gọn" : "Collapse")}
          aria-label={isCollapsed ? (isVi ? "Mở rộng khối phiên giao dịch" : "Expand sessions block") : (isVi ? "Thu gọn khối phiên giao dịch" : "Collapse sessions block")}
        >
          {isCollapsed ? (
            <ChevronDownIcon className="w-3.5 h-3.5" />
          ) : (
            <ChevronUpIcon className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Synchronized Clock & Market State Row */}
      <div className="flex items-center justify-between text-[10.5px] font-mono px-0.5">
        <span className="text-muted-foreground/90 whitespace-nowrap tracking-tight">
          {clockPair}
        </span>
        {isClosed ? (
          <span className="text-warn font-semibold whitespace-nowrap">{isVi ? "ĐÃ ĐÓNG CỬA" : "MARKET CLOSED"}</span>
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
              <span>{closedReason || (isVi ? "Thị trường Forex tạm đóng cửa vào cuối tuần." : "Forex market is closed for the weekend.")}</span>
              <div className="mt-1 text-[10.5px] font-mono text-primary font-medium">
                {isVi ? "Mở lại: 05:00 sáng Thứ Hai (VN · UTC+7)" : "Reopens: 05:00 Monday (VN · UTC+7)"}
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
                          : "bg-muted/20 border-border/30 text-muted-foreground hover:bg-muted/30"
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
                              : "bg-muted-foreground/30"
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
                    <span className="font-mono font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded text-[10px] animate-pulse whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                      <ZapIcon className="size-2.5 text-amber-300 shrink-0" />
                      <span>{activeKillzones.map((k) => k.label).join(", ")}</span>
                    </span>
                  ) : nextKz ? (
                    <span
                      className="font-mono text-foreground font-medium truncate max-w-[140px] text-right"
                      title={isVi ? `Chờ ${nextKz.label} (${nextKz.vnTime} VN)` : `Waiting ${nextKz.label} (${nextKz.vnTime} VN)`}
                    >
                      {isVi ? `Chờ ${nextKz.label} (${nextKz.timeStr})` : `Waiting ${nextKz.label} (${nextKz.timeStr})`}
                    </span>
                  ) : (
                    <span className="font-mono text-muted-foreground whitespace-nowrap">
                      {isVi ? "Chờ mở phiên tiếp theo" : "Waiting for next open"}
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
                      <span>{isVi ? "Đang mở (Đỉnh vol)" : "Active (Peak vol)"}</span>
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
// 4. ECONOMIC NEWS & PROP FIRM LOCKOUT RADAR
// ─────────────────────────────────────────────────────────────────────────────

type NewsRadarCardProps = {
  events: DeskCalendarEvent[];
  highImpactCount?: number;
  now: Date;
  defaultCollapsed?: boolean;
  impacts?: ImpactLevel[];
};

function NewsRadarCard({
  events,
  highImpactCount,
  now,
  defaultCollapsed = true,
  impacts,
}: NewsRadarCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isOnlyHigh = Boolean(
    impacts && impacts.length === 1 && impacts[0] === "high"
  );
  const headerTitle = isOnlyHigh
    ? (isVi ? "Tin Tức Trọng Yếu" : "High Impact News")
    : (isVi ? "Lịch Tin Tức Hôm Nay" : "Today's Economic News");

  // Prop firm rule: Red news blackout (usually ±2 mins, alert 15 mins prior)
  const isHighImpactLockout = (ev: DeskCalendarEvent) => {
    if (ev.impact !== "high") return false;
    const diffMins = Math.round((new Date(ev.at).getTime() - now.getTime()) / 60000);
    return diffMins >= -2 && diffMins <= 15;
  };

  const hasActiveLockout = events.some(isHighImpactLockout);

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (hasActiveLockout) return false;
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("chat-lab:rail-card-news");
        if (saved !== null) return saved === "true" || saved === "1";
      } catch {
        /* ignore */
      }
    }
    return defaultCollapsed;
  });

  // Auto-expand if active blackout occurs
  useEffect(() => {
    if (hasActiveLockout) {
      setIsCollapsed(false);
    }
  }, [hasActiveLockout]);

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("chat-lab:rail-card-news", next ? "true" : "false");
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }, []);

  const getCountdownText = (evAt: string) => {
    const diffMins = Math.round((new Date(evAt).getTime() - now.getTime()) / 60000);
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

  const redCount = highImpactCount ?? events.filter((e) => e.impact === "high").length;

  return (
    <LiquidGlass variant="card" className="flex flex-col gap-2 p-2.5 rounded-xl transition-all duration-200">
      {/* Header — single line with title on left, red badge + chevron on right */}
      <div className="flex items-center justify-between text-[11px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarIcon className="w-3.5 h-3.5 text-warn shrink-0" />
          <span className="tracking-wider whitespace-nowrap">{headerTitle}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {redCount > 0 && (
            <span className="font-mono text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 whitespace-nowrap">
              {isVi ? `${redCount} ĐỎ` : `${redCount} RED`}
            </span>
          )}
          <button
            type="button"
            onClick={toggleCollapse}
            className="p-0.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title={isCollapsed ? (isVi ? "Mở rộng" : "Expand") : (isVi ? "Thu gọn" : "Collapse")}
            aria-label={isCollapsed ? (isVi ? "Mở rộng khối tin tức" : "Expand news block") : (isVi ? "Thu gọn khối tin tức" : "Collapse news block")}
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
        <div className="p-1.5 rounded-md bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-center gap-1.5 font-mono text-[10px] font-bold animate-pulse whitespace-nowrap">
          <AlertTriangleIcon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span>{isVi ? "KHÓA LỆNH: Cấm trade quanh tin đỏ (±2m)!" : "LOCKOUT: No trading around red news (±2m)!"}</span>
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
                      "flex flex-col gap-1 p-2 rounded-lg border transition-all",
                      isLockout
                        ? "bg-rose-500/10 border-rose-500/50"
                        : "bg-muted/15 border-border/30 hover:bg-muted/25"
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
                              : "bg-amber-500/15 text-amber-400 border border-amber-500/35"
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
                              {isVi ? `DB: ${ev.forecast || "--"}` : `Fcst: ${ev.forecast || "--"}`}
                            </span>
                          </span>
                        ) : (
                          <span>
                            {isVi ? `Dự báo: ${ev.forecast || "--"}` : `Forecast: ${ev.forecast || "--"}`}
                          </span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "tabular-nums shrink-0 font-medium whitespace-nowrap",
                          countdown === "đang ra tin" || countdown === "releasing now"
                            ? "text-rose-400 font-bold animate-pulse"
                            : countdown.includes("sau") || countdown.startsWith("in ")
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
            <span>{isVi ? "Xem lịch kinh tế đầy đủ →" : "View full economic calendar →"}</span>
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

export function ContextRail({ className, risk, symbol, timeframe, onCollapse }: ContextRailProps) {
  const currentSymbol = symbol || "XAUUSD";
  const currentTimeframe = timeframe || "m15";

  const { locale } = useI18n();
  const isVi = locale === "vi";
  // Live clock state updated every 10 seconds for real-time count down
  const [now, setNow] = useState<Date>(() => new Date());
  const [filterState, setFilterState] = useState<CalendarFilterState>(() =>
    loadCalendarFilterState()
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleFilterChanged = (e: Event) => {
      const customEvent = e as CustomEvent<CalendarFilterState>;
      if (customEvent.detail) {
        setFilterState(customEvent.detail);
      } else {
        setFilterState(loadCalendarFilterState());
      }
    };
    window.addEventListener(CALENDAR_FILTER_CHANGED_EVENT, handleFilterChanged);
    return () => {
      window.removeEventListener(CALENDAR_FILTER_CHANGED_EVENT, handleFilterChanged);
    };
  }, []);

  const currenciesParam = useMemo(() => {
    return filterState.currencies.length > 0
      ? filterState.currencies.join(",")
      : "USD,EUR,GBP,JPY";
  }, [filterState.currencies]);

  const minImpactParam = useMemo(() => {
    if (filterState.impacts.includes("low")) return "low";
    if (filterState.impacts.includes("medium")) return "medium";
    return "high";
  }, [filterState.impacts]);

  // Fetch today's economic events based on persistent calendar filter
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    `/api/desk/calendar?scope=today&currencies=${currenciesParam}&minImpact=${minImpactParam}&limit=10`
  );

  const ccySet = useMemo(
    () => new Set(filterState.currencies.map((c) => c.toUpperCase())),
    [filterState.currencies]
  );
  const impactSet = useMemo(
    () => new Set(filterState.impacts),
    [filterState.impacts]
  );

  const events = useMemo(() => {
    if (!calendarData?.events) return [];
    return calendarData.events
      .filter((ev) => {
        if (!ccySet.has(ev.currency.toUpperCase())) return false;
        const lvl = eventImpactLevel(ev.impact);
        return impactSet.has(lvl);
      })
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
      .slice(0, 5);
  }, [calendarData?.events, ccySet, impactSet]);
  const highImpactCount = useMemo(() => {
    return events.filter((e) => e.impact === "high").length;
  }, [events]);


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

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkScrollOverflow = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const hasMore = el.scrollHeight - el.scrollTop - el.clientHeight > 10;
    setHasMoreBelow(hasMore);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    checkScrollOverflow();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        checkScrollOverflow();
      });
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [checkScrollOverflow, account, risk, sessionData, events]);

  return (
    <div
      className={cn(
        "liquid-glass-panel relative flex flex-col w-full h-full max-h-full rounded-2xl overflow-hidden select-none z-20 shadow-[var(--glass-shadow-elevated)] border border-border/60",
        className
      )}
      aria-label="Tactical Trading Cockpit Sidebar"
    >
      {/* 1. Fixed Pinned Cockpit Header with Collapse Button */}
      <div className="flex items-center justify-between h-9 px-3 border-b border-border/40 shrink-0 bg-card/40 backdrop-blur-md">
        <div className="flex items-center gap-1.5 text-foreground font-mono font-bold text-[12px] uppercase tracking-wider">
          <ShieldCheckIcon className="size-3.5 text-primary shrink-0" />
          <span>{isVi ? "Thanh Ngữ Cảnh" : "Trading Cockpit"}</span>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            className="flex items-center justify-center size-6 rounded-md hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title={isVi ? "Thu gọn thanh bên (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
            aria-label={isVi ? "Thu gọn thanh bên" : "Collapse sidebar"}
          >
            <ChevronRightIcon className="size-4" />
          </button>
        )}
      </div>

      {/* 2. Scrollable Body with symmetric padding and clean bottom breathing room */}
      <div
        ref={scrollContainerRef}
        onScroll={checkScrollOverflow}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2 flex flex-col gap-2 pb-3 overscroll-contain touch-pan-y scrollbar-thin [scrollbar-color:color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-muted-foreground/35 hover:[&::-webkit-scrollbar-thumb]:bg-primary/80 active:[&::-webkit-scrollbar-thumb]:bg-primary [&::-webkit-scrollbar-thumb]:rounded-full"
      >
        {/* 1. Account & Capital Cockpit */}
        <AccountCockpitCard account={account} risk={risk ?? null} />

        {/* 2. Challenge & Drawdown Radar (Khiên Ngày & Khiên Tổng) */}
        <ChallengeMeters risk={risk ?? null} />

        {/* 3. Session & ICT Killzone Cockpit (4-Pill Matrix & Countdown) */}
        <SessionCockpitCard sessionData={sessionData} now={now} />

        {/* 5. Upcoming Economic News & Prop Firm Lockout Radar */}
        <NewsRadarCard
          events={events}
          highImpactCount={highImpactCount}
          now={now}
          impacts={filterState.impacts}
        />
      </div>

      {/* 3. Subtle bottom gradient glow indicating content below */}
      <div
        className={cn(
          "absolute bottom-0 inset-x-0 h-6 pointer-events-none bg-gradient-to-t from-card/90 via-card/40 to-transparent transition-opacity duration-200 z-10 flex items-end justify-center pb-1",
          hasMoreBelow ? "opacity-100" : "opacity-0"
        )}
        aria-hidden="true"
      >
        <span className="w-8 h-0.5 rounded-full bg-primary/40" />
      </div>
    </div>
  );
}
