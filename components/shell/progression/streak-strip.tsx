"use client";

import type { Progression } from "@/lib/progression/derive";
import { cn } from "@/lib/utils";

type StreakStripProps = {
  progression: Progression | null;
  /** Số ô hiển thị (mặc định 14 ngày theo plan §3.1). */
  days?: number;
  className?: string;
};

/**
 * Chuỗi 14 ngày kỷ luật. Ô teal = on-plan, ô xám = off-plan/đứt chuỗi.
 * KHÔNG báo động đỏ khi đứt — hiển thị xám, không hoảng loạn.
 */
export function StreakStrip({ progression, days = 14, className }: StreakStripProps) {
  const streakDays = (progression?.days ?? []).slice(-days);
  const current = progression?.currentStreak ?? 0;
  const empty = days - streakDays.length;

  return (
    <div
      className={cn(
        "flex flex-col gap-2 p-2.5 rounded-lg border border-border/50 bg-muted/20",
        className
      )}
    >
      <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
        <span>Chuỗi Kỷ Luật</span>
        <span className="font-mono text-primary font-bold">
          🔥 {current} ngày
        </span>
      </div>

      <div className="flex items-center gap-1" role="img" aria-label={`Chuỗi kỷ luật ${current} ngày`}>
        {Array.from({ length: empty }).map((_, i) => (
          <span
            key={`empty-${i}`}
            className="h-3.5 flex-1 rounded-sm bg-muted/60 border border-border/30"
            aria-hidden
          />
        ))}
        {streakDays.map((d) => (
          <span
            key={d.date}
            title={`${d.date} — ${d.onPlan ? "on-plan" : "off-plan"} · ${d.xp} XP`}
            className={cn(
              "h-3.5 flex-1 rounded-sm border",
              d.onPlan
                ? "bg-teal-500/60 border-teal-400/40"
                : "bg-muted/60 border-border/30",
            )}
            aria-hidden
          />
        ))}
      </div>
    </div>
  );
}
