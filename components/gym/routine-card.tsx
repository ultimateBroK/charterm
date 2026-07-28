"use client";

import { ClockIcon, DumbbellIcon, PlayIcon, Trash2Icon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { WorkoutRoutine } from "@/lib/gym/types";
import { useGymStore } from "@/lib/gym/store";

type RoutineCardProps = {
  routine: WorkoutRoutine;
  onStart: (routine: WorkoutRoutine) => void;
};

export function RoutineCard({ routine, onStart }: RoutineCardProps) {
  const { deleteRoutine } = useGymStore();
  const isPreset = routine.id.startsWith("preset-");

  return (
    <div className="rounded-[28px] border border-emerald-500/20 bg-gradient-to-b from-[#091512]/90 to-[#040b09]/95 p-6 shadow-[0_12px_36px_rgba(0,0,0,0.6)] backdrop-blur-2xl flex flex-col justify-between gap-5 transition-all duration-300 hover:border-emerald-500/50 hover:shadow-[0_16px_48px_rgba(16,185,129,0.25)] hover:-translate-y-1 group relative overflow-hidden">
      {/* Background Subtle Gradient Glow */}
      <div className="absolute top-0 right-0 size-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-emerald-500/20 transition-all duration-500" />

      <div className="flex flex-col gap-3 relative z-10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {routine.category}
            </span>
            {routine.isAiGenerated && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                <SparklesIcon className="size-3 text-amber-400" />
                AI Created
              </span>
            )}
          </div>

          {!isPreset && (
            <button
              type="button"
              onClick={() => deleteRoutine(routine.id)}
              className="text-muted-foreground/50 hover:text-rose-400 transition-colors p-1.5 rounded-full hover:bg-rose-500/10"
              title="Xóa bài tập"
            >
              <Trash2Icon className="size-4" />
            </button>
          )}
        </div>

        <h3 className="text-lg font-black text-white group-hover:text-emerald-300 transition-colors leading-snug">
          {routine.title}
        </h3>
        <p className="text-xs text-emerald-100/60 leading-relaxed line-clamp-2 font-normal">
          {routine.description}
        </p>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-emerald-500/15 relative z-10">
        <div className="flex items-center gap-3 text-xs text-emerald-100/70 font-bold">
          <span className="flex items-center gap-1.5">
            <ClockIcon className="size-3.5 text-emerald-400" />
            {routine.durationMinutes}m
          </span>
          <span className="flex items-center gap-1.5">
            <DumbbellIcon className="size-3.5 text-emerald-400" />
            {routine.exercises.length} Bài
          </span>
        </div>

        <Button
          size="sm"
          onClick={() => onStart(routine)}
          className="gap-2 text-xs font-black rounded-full px-5 bg-gradient-to-r from-emerald-500 to-teal-400 text-black hover:from-emerald-400 hover:to-teal-300 shadow-[0_0_15px_rgba(16,185,129,0.4)] transition-all duration-300 hover:scale-105"
        >
          <PlayIcon className="size-3.5 fill-current" />
          Bắt đầu
        </Button>
      </div>
    </div>
  );
}
