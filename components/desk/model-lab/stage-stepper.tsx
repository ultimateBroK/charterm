"use client";

import { useMemo } from "react";
import { motion } from "motion/react";
import {
  DatabaseIcon,
  ActivityIcon,
  FilterIcon,
  TrendingUpIcon,
  ScaleIcon,
  ZapIcon,
  ShieldAlertIcon,
  CheckCircle2Icon,
} from "lucide-react";
import type { QuantStageId, QuantStageResult } from "@/lib/quant";
import { QUANT_STAGES } from "@/lib/quant";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const STAGE_ICONS: Record<number, React.ElementType> = {
  1: DatabaseIcon,
  2: ActivityIcon,
  3: FilterIcon,
  4: TrendingUpIcon,
  5: ScaleIcon,
  6: ZapIcon,
  7: ShieldAlertIcon,
  8: CheckCircle2Icon,
};

interface StageStepperProps {
  stages?: QuantStageResult[];
  activeStage: QuantStageId | "all";
  onSelectStage: (stage: QuantStageId | "all") => void;
  className?: string;
}

export function StageStepper({
  stages,
  activeStage,
  onSelectStage,
  className,
}: StageStepperProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const stageStatusMap = useMemo(() => {
    const map = new Map<number, { status: "pass" | "warn" | "fail"; score: number }>();
    if (stages) {
      for (const s of stages) {
        map.set(s.stageId, { status: s.status, score: s.score });
      }
    }
    return map;
  }, [stages]);

  return (
    <div className={cn("w-full overflow-x-auto pb-1 scrollbar-none", className)}>
      <div className="flex items-center gap-1.5 min-w-max p-1 bg-black/40 backdrop-blur-md rounded-xl border border-white/5">
        <button
          type="button"
          onClick={() => onSelectStage("all")}
          className={cn(
            "relative px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer",
            activeStage === "all"
              ? "text-foreground font-semibold bg-white/10 shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-white/5"
          )}
        >
          {isVi ? "Tất Cả (8 Tầng)" : "All (8 Stages)"}
        </button>

        <span className="w-px h-4 bg-white/10" />

        {QUANT_STAGES.map((stg) => {
          const Icon = STAGE_ICONS[stg.id] || ActivityIcon;
          const live = stageStatusMap.get(stg.id);
          const status = live?.status ?? "pass";
          const isActive = activeStage === stg.id;

          const statusColor =
            status === "fail"
              ? "text-rose-400 border-rose-500/30 bg-rose-500/10"
              : status === "warn"
              ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
              : "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";

          return (
            <button
              key={stg.id}
              type="button"
              onClick={() => onSelectStage(stg.id)}
              className={cn(
                "group relative flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-all duration-200 cursor-pointer border",
                isActive
                  ? "bg-primary/15 border-primary/40 text-foreground font-semibold shadow-xs"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-white/5"
              )}
            >
              <div
                className={cn(
                  "flex items-center justify-center w-5 h-5 rounded-md border text-[10px] font-mono font-bold shrink-0",
                  statusColor
                )}
              >
                {stg.id}
              </div>

              <Icon className="w-3.5 h-3.5 shrink-0 opacity-80 group-hover:opacity-100" />

              <span className="truncate max-w-[110px] text-left leading-tight">
                {isVi ? stg.titleVi : stg.title}
              </span>

              {live && (
                <span
                  className={cn(
                    "text-[10px] font-mono px-1 rounded-sm border shrink-0",
                    statusColor
                  )}
                >
                  {live.score}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
