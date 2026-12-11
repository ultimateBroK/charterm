"use client";

import React from "react";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { Card } from "@/components/panelui/card";
import { cn } from "@/lib/utils";

export interface SessionListCardProps {
  sessions: TradingOverviewData["sessions"];
  isVi: boolean;
}

function compactSessionHours(raw: string | undefined, isVi: boolean): string {
  if (!raw || raw.toLowerCase().includes("khác") || raw.toLowerCase().includes("other")) {
    return isVi ? "Ngoài giờ" : "Off-hours";
  }
  const match = raw.match(/(\d{2}):\d{2}\s*[-–—]\s*(\d{2}):\d{2}/);
  if (match) return `${match[1]}–${match[2]}h`;
  return raw.replace(/\s*\(UTC[^)]*\)/gi, "").trim();
}

/**
 * Compact 4-row market session breakdown in the right rail.
 * Collapses sessions with 0 trades into a single muted summary line per spec §6.6.
 */
export function SessionListCard({ sessions, isVi }: SessionListCardProps) {
  const allSessions = [
    sessions.london,
    sessions.newYork,
    sessions.asia,
    sessions.outside,
  ];

  const activeSessions = allSessions.filter((s) => s.trades > 0);
  const emptySessions = allSessions.filter((s) => s.trades === 0);

  return (
    <Card as="section" className="overflow-hidden min-w-0">
      <header className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-border/75">
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
          {isVi ? "Phiên · UTC+7" : "Sessions · UTC+7"}
        </h4>
        <span className="text-[11px] text-muted-foreground/80 shrink-0">
          {isVi ? "tích luỹ" : "cumulative"}
        </span>
      </header>

      <div className="divide-y divide-border/65">
        {activeSessions.map((sess) => {
          const isProfit = sess.type === "PROFIT";
          const isLoss = sess.type === "LOSS";

          return (
            <div
              key={sess.name}
              className="grid grid-cols-[minmax(0,1fr)_auto_56px_74px] items-center gap-3 px-3.5 py-2 text-[11px]"
            >
              <span className="font-semibold text-foreground truncate">{sess.name}</span>
              <span className="font-mono text-muted-foreground/80 text-right tabular-nums whitespace-nowrap">
                {compactSessionHours(sess.timeRangeUtc7, isVi)}
              </span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums text-right",
                  isProfit ? "text-bull" : isLoss ? "text-bear" : "text-muted-foreground"
                )}
              >
                {sess.profitPercent > 0 ? "+" : ""}
                {sess.profitPercent.toFixed(2)}%
              </span>
              <span className="font-mono text-muted-foreground text-right tabular-nums whitespace-nowrap">
                {sess.trades}tr · {sess.winRate.toFixed(0)}%
              </span>
            </div>
          );
        })}

        {emptySessions.length > 0 && (
          <div className="px-3 py-2 text-[11px] text-muted-foreground">
            {isVi
              ? `Chưa có lệnh ở ${emptySessions.map((s) => s.name).join(" / ")} tuần này`
              : `No trades in ${emptySessions.map((s) => s.name).join(" / ")} this week`}
          </div>
        )}
      </div>
    </Card>
  );
}
