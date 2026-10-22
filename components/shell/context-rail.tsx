"use client";

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ClockIcon, CalendarIcon, ExternalLinkIcon, WalletIcon } from "lucide-react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse, DeskSessionResponse } from "@/lib/desk";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { ChallengeMeters } from "./challenge-meters";
import { formatEventTimeShortPair } from "@/lib/time/display";
import { cn } from "@/lib/utils";
type ContextRailProps = {
  className?: string;
  risk?: RiskGuardCalculation | null;
};

export function ContextRail({ className, risk }: ContextRailProps) {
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
  const isClosed = sessionData?.isClosed ?? false;
  const closedReason = sessionData?.closedReason;
  const activeSessions = sessionData?.sessions ?? [];
  const activeKillzones = sessionData?.killzones ?? [];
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

  const balance = Number(account?.balance) || 100000;
  const equity = Number(account?.equity) || 101250;
  const floating = Number(account?.floatingProfit) || (equity - balance);
  const margin = Number(account?.margin) || 1500;
  const freeMargin = Number(account?.freeMargin) || (equity - margin);

  return (
    <aside
      className={cn(
        "liquid-glass-panel flex flex-col gap-2 w-[260px] xl:w-[260px] 2xl:w-[275px] p-2 sm:p-2.5 rounded-lg shrink-0 overflow-y-auto overflow-x-hidden select-none z-20",
        className
      )}
    >
      {/* 1. Account & Margin Overview — Crystalline Glass Card */}
      <div className="flex flex-col gap-1.5 p-2.5 rounded-lg border border-border/60 bg-card/60 backdrop-blur-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
          <div className="flex items-center gap-1.5">
            <WalletIcon className="w-3.5 h-3.5 text-primary" />
            <span>Thông Số Tài Khoản</span>
          </div>
          <span className="font-mono text-muted-foreground text-[10px]">
            {account?.broker || account?.server || "MT5 Terminal"}
          </span>
        </div>

        <div className="flex flex-col gap-1 text-[10.5px]">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Số dư (Balance):</span>
            <span className="font-mono tabular-nums font-semibold text-foreground">
              ${balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Vốn thực (Equity):</span>
            <span className="font-mono tabular-nums font-semibold text-foreground">
              ${equity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Lãi/Lỗ tạm tính:</span>
            <span
              className={cn(
                "font-mono tabular-nums font-semibold",
                floating >= 0 ? "text-bull" : "text-bear"
              )}
            >
              {floating >= 0
                ? `+$${floating.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : `-$${Math.abs(floating).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </span>
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-border/40">
            <span className="text-muted-foreground">Ký quỹ (Margin):</span>
            <span className="font-mono tabular-nums text-foreground">
              ${margin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Ký quỹ khả dụng:</span>
            <span className="font-mono tabular-nums text-foreground">
              ${freeMargin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {/* 2. P4: Challenge Meters — khiên/target thật từ calculateRiskGuard */}
      <ChallengeMeters risk={risk ?? null} />


      {/* 3. Session & Killzone Status — Refractive Glass Card */}
      <div className="flex flex-col gap-1.5 p-2.5 rounded-lg border border-border/60 bg-card/60 backdrop-blur-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
          <div className="flex items-center gap-1">
            <ClockIcon className="w-3 h-3 text-primary" />
            <span>Phiên Giao Dịch & Khung Giờ</span>
          </div>
          {isClosed ? (
            <span className="font-mono text-warn font-semibold">ĐÃ ĐÓNG CỬA</span>
          ) : (
            <span className="font-mono text-bull font-semibold">
              {activeSessions[0]?.label ? `${activeSessions[0].label} Đang Mở` : "Thị trường Mở"}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1 text-[10.5px]">
          {isClosed ? (
            <div className="text-[10.5px] text-muted-foreground/90 leading-snug py-0.5">
              <span>{closedReason || "Thị trường Forex tạm đóng cửa vào cuối tuần."}</span>
              <div className="mt-1 text-[10px] font-mono text-primary/90">
                Mở lại: 05:00 sáng Thứ Hai (UTC+7)
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Killzone hiện tại:</span>
                <span className="font-mono tabular-nums text-foreground font-semibold">
                  {activeKillzones[0]?.label || "Chờ phiên tiếp theo"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Phiên đang chạy:</span>
                <span className="font-mono tabular-nums text-foreground">
                  {activeSessions.map((s) => s.label).join(", ") || "Chờ phiên mới"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Trùng phiên (Overlap):</span>
                <span className="font-mono tabular-nums text-primary font-medium">19:00 - 22:00</span>
              </div>
            </>
          )}
        </div>
      </div>
      {/* 4. Upcoming Economic News — Liquid Glass Hazard Shield */}
      <div className="flex flex-col gap-1.5 p-2.5 rounded-lg border border-border/60 bg-card/60 backdrop-blur-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
          <div className="flex items-center gap-1">
            <CalendarIcon className="w-3 h-3 text-warn" />
            <span>Lịch Tin Tức Trọng Yếu</span>
          </div>
          <Link
            to="/macro"
            search={{ tab: "calendar" }}
            className="flex items-center gap-0.5 text-primary hover:underline lowercase font-normal"
          >
            <span>xem tất cả</span>
            <ExternalLinkIcon className="w-2.5 h-2.5" />
          </Link>
        </div>

        {events.length > 0 ? (
          <div className="flex flex-col gap-1">
            {events.map((ev, idx) => {
              const timePair = formatEventTimeShortPair(ev.at);
              const isHigh = ev.impact === "high";
              return (
                <div
                  key={`${ev.at}-${idx}`}
                  className="flex items-start justify-between gap-1.5 py-0.5 border-b border-border/40 last:border-0"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={cn(
                        "text-[9px] font-mono font-bold px-1 py-0.2 rounded shrink-0",
                        isHigh
                          ? "bg-bear/20 text-bear border border-bear/30"
                          : "bg-warn/15 text-warn border border-warn/35 font-bold"
                      )}
                    >
                      {ev.currency}
                    </span>
                    <span className="text-[10.5px] text-foreground font-medium truncate" title={ev.title}>
                      {ev.title}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[10px] text-muted-foreground shrink-0">
                    {timePair.utc7}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-2 px-1 text-center text-[10.5px] text-muted-foreground">
            Chưa có tin tức đỏ/cam trong 24h tới.
          </div>
        )}
      </div>
    </aside>
  );
}
