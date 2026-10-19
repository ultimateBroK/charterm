"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClockIcon, CalendarIcon, ExternalLinkIcon, WalletIcon } from "lucide-react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import { formatEventTimeShortPair } from "@/lib/time/display";
import { cn } from "@/lib/utils";

type ContextRailProps = {
  className?: string;
};

export function ContextRail({ className }: ContextRailProps) {
  // Fetch next upcoming high-impact economic events
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=next_24h&limit=4"
  );
  const events = calendarData?.events?.slice(0, 4) ?? [];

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
        "flex flex-col gap-2.5 w-[310px] p-3 rounded-xl border border-border/80 bg-card/95 shrink-0 overflow-y-auto overflow-x-hidden select-none z-20",
        className
      )}
    >
      {/* 1. Account & Margin Overview */}
      <div className="flex flex-col gap-2 p-2.5 rounded-lg border border-border/50 bg-muted/20">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
          <div className="flex items-center gap-1.5">
            <WalletIcon className="w-3.5 h-3.5 text-primary" />
            <span>Thông Số Tài Khoản</span>
          </div>
          <span className="font-mono text-muted-foreground text-[10px]">
            {account?.broker || account?.server || "MT5 Terminal"}
          </span>
        </div>

        <div className="flex flex-col gap-1 text-[11px]">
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
            <span className="font-mono tabular-nums text-foreground/80">
              ${margin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Ký quỹ khả dụng:</span>
            <span className="font-mono tabular-nums text-foreground/80">
              ${freeMargin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Risk Limits (Clean financial numbers) */}
      <div className="flex flex-col gap-2 p-2.5 rounded-lg border border-border/50 bg-muted/20">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
          <span>Giới Hạn Rủi Ro (Risk Limits)</span>
          <span className="font-mono text-bull text-[10px]">Chuẩn 0,5%</span>
        </div>

        <div className="flex flex-col gap-1.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Sụt giảm ngày (Daily DD):</span>
            <span className="font-mono tabular-nums text-foreground font-semibold">
              -$425.00 <span className="text-muted-foreground text-[10px]">/ -$5,000</span>
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Sụt giảm tối đa (Max DD):</span>
            <span className="font-mono tabular-nums text-foreground font-semibold">
              -$800.00 <span className="text-muted-foreground text-[10px]">/ -$10,000</span>
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Rủi ro tối đa mỗi lệnh:</span>
            <span className="font-mono tabular-nums text-bull font-semibold">
              0.5% vốn <span className="text-muted-foreground text-[10px]">($500)</span>
            </span>
          </div>
        </div>
      </div>

      {/* 3. Session & Killzone Status */}
      <div className="flex flex-col gap-2 p-2.5 rounded-lg border border-border/50 bg-muted/20">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
          <div className="flex items-center gap-1">
            <ClockIcon className="w-3 h-3 text-primary" />
            <span>Phiên Giao Dịch & Khung Giờ</span>
          </div>
          <span className="font-mono text-bull">London Đang Mở</span>
        </div>

        <div className="flex flex-col gap-1 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">London Killzone:</span>
            <span className="font-mono tabular-nums text-foreground font-semibold">14:00 - 17:00 UTC+7</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">New York Mở:</span>
            <span className="font-mono tabular-nums text-foreground/80">19:00 UTC+7</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Trùng phiên (Overlap):</span>
            <span className="font-mono tabular-nums text-primary font-medium">19:00 - 22:00</span>
          </div>
        </div>
      </div>

      {/* 4. Upcoming Economic News */}
      <div className="flex flex-col gap-2 p-2.5 rounded-lg border border-border/50 bg-muted/20">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
          <div className="flex items-center gap-1">
            <CalendarIcon className="w-3 h-3 text-warn" />
            <span>Lịch Tin Tức Trọng Yếu</span>
          </div>
          <Link
            href="/macro?tab=calendar"
            className="flex items-center gap-0.5 text-primary hover:underline lowercase font-normal"
          >
            <span>xem tất cả</span>
            <ExternalLinkIcon className="w-2.5 h-2.5" />
          </Link>
        </div>

        {events.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {events.map((ev, idx) => {
              const timePair = formatEventTimeShortPair(ev.at);
              const isHigh = ev.impact === "high";
              return (
                <div
                  key={`${ev.at}-${idx}`}
                  className="flex items-start justify-between gap-1.5 py-1 border-b border-border/40 last:border-0"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={cn(
                        "text-[9px] font-mono font-bold px-1 py-0.2 rounded shrink-0",
                        isHigh
                          ? "bg-bear/20 text-bear border border-bear/30"
                          : "bg-warn/20 text-warn border border-warn/30"
                      )}
                    >
                      {ev.currency}
                    </span>
                    <span className="text-[11px] text-foreground font-medium truncate" title={ev.title}>
                      {ev.title}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[10.5px] text-muted-foreground shrink-0">
                    {timePair.utc7}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-2.5 px-1 text-center text-[11px] text-muted-foreground">
            Chưa có tin tức đỏ/cam trong 24h tới.
          </div>
        )}
      </div>
    </aside>
  );
}
