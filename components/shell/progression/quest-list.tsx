"use client";

import type { Progression } from "@/lib/progression/derive";
import { cn } from "@/lib/utils";

type QuestListProps = {
  progression: Progression | null;
  className?: string;
};

/**
 * 3 nhiệm vụ ngày dạng tick box + tiến độ XP rõ ràng.
 * Quest xoay vòng tất định theo ngày (dailyQuests) — không random runtime.
 */
export function QuestList({ progression, className }: QuestListProps) {
  const quests = progression?.todayQuests ?? [];

  return (
    <div
      className={cn(
        "flex flex-col gap-2 p-2.5 rounded-lg border border-border/50 bg-muted/20",
        className
      )}
    >
      <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold">
        <span>Nhiệm Vụ Hôm Nay</span>
        <span className="font-mono">
          {quests.reduce((a, q) => a + q.xp, 0)} XP
        </span>
      </div>

      {quests.length === 0 ? (
        <div className="py-1.5 text-center text-[11px] text-muted-foreground">
          Chưa có nhiệm vụ.
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {quests.map((q) => (
            <div
              key={q.id}
              className="flex items-start justify-between gap-2 py-1 border-b border-border/30 last:border-0"
              title={q.hintVi}
            >
              <div className="flex items-start gap-1.5 min-w-0">
                <span
                  className={cn(
                    "mt-0.5 size-3.5 rounded border shrink-0 border-bull/40 bg-bull/10",
                  )}
                  aria-hidden
                />
                <span className="text-[11px] text-foreground/90 leading-snug">
                  {q.labelVi}
                </span>
              </div>
              <span className="text-[10px] font-mono text-primary font-semibold shrink-0">
                {q.xp} XP
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
