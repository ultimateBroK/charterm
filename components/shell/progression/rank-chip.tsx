"use client";

import { useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Progression } from "@/lib/progression/derive";
import { cn } from "@/lib/utils";

type RankChipProps = {
  progression: Progression | null;
  className?: string;
};

/**
 * L3 · Kỷ Luật — emblem gold + thanh XP 4px. Bấm mở popover chi tiết
 * XP tới bậc kế tiếp. Chỉ chrome, không che chart.
 */
export function RankChip({ progression, className }: RankChipProps) {
  const [open, setOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  if (!progression) {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 py-1 px-2 rounded-lg border border-border/60 bg-muted/30 text-[11px] text-muted-foreground",
          className
        )}
      >
        <span className="font-mono">— · —</span>
      </div>
    );
  }

  const { rank, totalXp, nextRank, xpToNextRank } = progression;
  const nextMin = nextRank?.minXp ?? rank.minXp;
  const bandStart = rank.minXp;
  const pct =
    nextRank && nextMin > bandStart
      ? Math.min(100, Math.max(2, ((totalXp - bandStart) / (nextMin - bandStart)) * 100))
      : 100;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1.5 py-1 px-2 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer",
            className
          )}
          title={`${rank.id} · ${rank.nameVi} — ${Math.round(totalXp)} XP`}
        >
          <span className="size-2.5 rounded-full bg-primary shrink-0" aria-hidden />
          <span className="font-mono font-bold text-[11px] text-primary">
            {rank.id}
          </span>
          <span className="text-[11px] font-semibold text-primary hidden sm:inline">
            {rank.nameVi}
          </span>
          <span className="relative w-10 h-1 rounded-full bg-muted overflow-hidden hidden md:inline-block">
            <span
              className={cn(
                "absolute inset-y-0 left-0 rounded-full bg-primary",
                !reducedMotion && "transition-[width] duration-300"
              )}
              style={{ width: `${pct}%` }}
            />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-3 rounded-xl border border-border/70 bg-card/95 shadow-xl backdrop-blur-xl">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">
              {rank.id} · {rank.nameVi}
            </span>
            <span className="font-mono text-xs text-primary font-bold">
              {Math.round(totalXp)} XP
            </span>
          </div>
          <p className="text-[10.5px] text-muted-foreground leading-relaxed">
            {rank.meaningVi}
          </p>
          {nextRank ? (
            <div className="flex items-center justify-between pt-1.5 border-t border-border/50 text-[11px]">
              <span className="text-muted-foreground">
                Tới {nextRank.id} · {nextRank.nameVi}:
              </span>
              <span className="font-mono tabular-nums font-semibold text-foreground">
                {xpToNextRank} XP
              </span>
            </div>
          ) : (
            <p className="pt-1.5 border-t border-border/50 text-[11px] text-primary font-semibold">
              Đã đạt bậc cao nhất — Huyền Thoại.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
