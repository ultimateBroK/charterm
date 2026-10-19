"use client";

import { useEffect, useState } from "react";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import type { Progression } from "@/lib/progression/derive";
import { cn } from "@/lib/utils";

type StatusBarProps = {
  riskPerTrade?: string;
  maxDailyRisk?: string;
  spreadPip?: number | string;
  sessionName?: string;
  /** P4: tóm tắt XP/streak từ DeskShell. */
  progression?: Progression | null;
  className?: string;
};

export function StatusBar({
  riskPerTrade = "0,5% / lệnh",
  maxDailyRisk = "Max 2,0R",
  spreadPip,
  sessionName = "London",
  progression,
  className,
}: StatusBarProps) {
  const { isConnected, pingMs } = useMt5Connection();
  const [timeStr, setTimeStr] = useState<string>("");

  useEffect(() => {
    function updateClock() {
      const now = new Date();
      const utc = now.toISOString().slice(11, 19);
      const h7 = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(11, 19);
      setTimeStr(`UTC ${utc} · VN ${h7}`);
    }
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <footer
      className={cn(
        "flex items-center gap-2 sm:gap-4 h-7 px-3 rounded-lg border border-border/80 bg-card/95 shrink-0 select-none text-[10.5px] text-muted-foreground z-20 whitespace-nowrap overflow-hidden",
        className
      )}
    >
      {/* MT5 Status */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div
          className={cn(
            "w-2 h-2 rounded-full",
            isConnected ? "bg-bull" : "bg-bear"
          )}
        />
        <span className="font-medium text-foreground">
          {isConnected ? "MT5 Đã Kết Nối" : "MT5 Chưa Kết Nối"}
        </span>
        {isConnected && pingMs !== undefined && (
          <span className="font-mono tabular-nums text-muted-foreground hidden sm:inline">
            {pingMs}ms
          </span>
        )}
      </div>

      <span className="w-px h-3 bg-border/50 shrink-0" />

      {/* Account Risk */}
      <div className="flex items-center gap-1 shrink-0">
        <span>Rủi ro:</span>
        <span className="font-mono tabular-nums font-semibold text-bull">{riskPerTrade}</span>
        <span className="text-muted-foreground hidden sm:inline">({maxDailyRisk})</span>
      </div>

      <span className="w-px h-3 bg-border/50 hidden md:inline shrink-0" />

      {/* Market execution details */}
      <div className="hidden md:flex items-center gap-2">
        <span>Spread:</span>
        <span className="font-mono tabular-nums font-semibold text-foreground">
          {spreadPip !== undefined ? `${spreadPip} pip` : "--"}
        </span>
        <span className="text-border/80">·</span>
        <span>Phiên:</span>
        <span className="text-foreground font-medium">{sessionName}</span>
      </div>

      {/* P4: tóm tắt Hành trình — XP + streak từ progression engine */}
      {progression && (
        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          <span className="text-primary font-semibold">
            {progression.rank.id} {progression.rank.nameVi}
          </span>
          <span className="font-mono tabular-nums text-foreground/80">
            {Math.round(progression.totalXp)} XP
          </span>
          <span className="font-mono tabular-nums text-primary">
            🔥 {progression.currentStreak}
          </span>
        </div>
      )}

      {/* Right side stats: Server clock & Version */}
      <div className="ml-auto flex items-center gap-3">
        {timeStr && (
          <span
            className="font-mono tabular-nums text-foreground/80 hidden sm:inline"
            aria-live="off"
          >
            {timeStr}
          </span>
        )}
        <span className="w-px h-3 bg-border/50 hidden sm:inline" />
        <span className="font-mono text-muted-foreground/80">Terminal v2.4</span>
      </div>
    </footer>
  );
}
