"use client";

import { useEffect, useState } from "react";
import {
  EyeIcon, CheckSquareIcon, SquareIcon,
  PlayIcon, PauseIcon, RotateCcwIcon, ShieldCheckIcon, SparklesIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWellnessStore, POSTURE_STRETCHES } from "@/lib/wellness/store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function PostureEyecareSection() {
  const { completedStretches, toggleStretch, resetStretches } = useWellnessStore();

  const [eyeTimerSeconds, setEyeTimerSeconds] = useState(20 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(true);
  const [isEyeBreak, setIsEyeBreak] = useState(false);
  const [breakSecondsLeft, setBreakSecondsLeft] = useState(20);

  // 20-20-20 Rule Timer Loop
  useEffect(() => {
    if (!isTimerRunning) return;

    const interval = setInterval(() => {
      if (!isEyeBreak) {
        setEyeTimerSeconds((prev) => {
          if (prev > 1) return prev - 1;
          setIsEyeBreak(true);
          setBreakSecondsLeft(20);
          toast.info("👀 Hết 20 phút làm việc! Hãy dành 20 giây nhìn xa 6 mét để thả lỏng cơ mắt nhé!");
          return 20 * 60;
        });
      } else {
        setBreakSecondsLeft((prev) => {
          if (prev > 1) return prev - 1;
          setIsEyeBreak(false);
          toast.success("✅ Tuyệt vời! Bạn đã hoàn thành nghỉ mắt 20 giây.");
          return 20;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isTimerRunning, isEyeBreak]);

  const mins = Math.floor(eyeTimerSeconds / 60);
  const secs = eyeTimerSeconds % 60;
  const completedCount = completedStretches.length;
  const totalCount = POSTURE_STRETCHES.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 h-full min-h-[420px] overflow-y-auto scrollbar-none">
      {/* LEFT — Eye Care 20-20-20 Timer */}
      <div className="glass-surface border border-cyan-500/15 rounded-2xl sm:rounded-3xl flex flex-col overflow-hidden shadow-xs backdrop-blur-3xl p-4 sm:p-5 justify-between min-h-[300px]">
        {/* Header */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="size-9 sm:size-10 rounded-xl sm:rounded-2xl bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 shadow-inner">
            <EyeIcon className="size-4 sm:size-5 animate-pulse" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold tracking-wider text-cyan-600 dark:text-cyan-400 uppercase">
              QUY TẮC 20 - 20 - 20
            </span>
            <h3 className="text-xs sm:text-sm font-bold text-foreground leading-tight">Đồng Hồ Nghỉ Mắt & Thả Lỏng</h3>
          </div>
        </div>

        {/* Timer Core Visual */}
        <div className="flex-1 flex flex-col items-center justify-center gap-3 py-3">
          <div className={cn(
            "relative size-36 sm:size-44 rounded-full flex flex-col items-center justify-center border-4 transition-all duration-700 shadow-md backdrop-blur-md",
            isEyeBreak
              ? "border-cyan-400 bg-cyan-500/15 shadow-[0_0_40px_rgba(6,182,212,0.3)]"
              : "border-emerald-500/30 bg-emerald-500/5 shadow-[0_0_20px_rgba(16,185,129,0.1)]"
          )}>
            {!isEyeBreak ? (
              <>
                <span className={cn(
                  "font-mono text-3xl sm:text-4xl font-bold tracking-tight",
                  isTimerRunning ? "text-foreground" : "text-muted-foreground"
                )}>
                  {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                </span>
                <span className="text-[9px] sm:text-[10px] text-muted-foreground uppercase font-bold tracking-widest mt-1">
                  ĐẾN LƯỢT NGHỈ MẮT
                </span>
              </>
            ) : (
              <>
                <span className="font-mono text-3xl sm:text-5xl font-bold text-cyan-500 dark:text-cyan-300 animate-pulse">
                  {breakSecondsLeft}s
                </span>
                <span className="text-[9px] sm:text-[10px] text-cyan-600 dark:text-cyan-300 font-bold uppercase tracking-widest mt-1">
                  NHÌN XA 6 MÉT 🌿
                </span>
              </>
            )}
          </div>

          <p className="text-[11px] sm:text-xs text-muted-foreground text-center max-w-xs leading-relaxed italic">
            {isEyeBreak
              ? "Phóng tầm mắt ra xa khung cửa sổ hoặc nhìn một chậu cây xanh trong 20 giây..."
              : "Sau mỗi 20 phút làm việc, hãy dành 20 giây nhìn xa 6 mét."}
          </p>
        </div>

        {/* Bottom Timer Controls */}
        <div className="flex items-center justify-center gap-2 shrink-0 pt-2 border-t border-border/30">
          <Button
            onClick={() => setIsTimerRunning(!isTimerRunning)}
            variant="outline"
            size="sm"
            className="rounded-xl sm:rounded-2xl gap-1.5 text-xs font-semibold px-3 sm:px-4 py-1.5 border-border/50 hover:bg-muted/50 cursor-pointer"
          >
            {isTimerRunning ? <PauseIcon className="size-3.5" /> : <PlayIcon className="size-3.5" />}
            <span>{isTimerRunning ? "Tạm Dừng" : "Tiếp Tục"}</span>
          </Button>

          <Button
            onClick={() => {
              setEyeTimerSeconds(20 * 60);
              setIsEyeBreak(false);
              setBreakSecondsLeft(20);
            }}
            variant="outline"
            size="sm"
            className="rounded-xl sm:rounded-2xl gap-1.5 text-xs font-semibold px-3 sm:px-4 py-1.5 border-border/50 hover:bg-muted/50 cursor-pointer text-muted-foreground"
          >
            <RotateCcwIcon className="size-3.5" />
            <span>Đặt Lại (20m)</span>
          </Button>
        </div>
      </div>

      {/* RIGHT — Posture Stretch Checklist */}
      <div className="glass-surface border border-emerald-500/15 rounded-2xl sm:rounded-3xl flex flex-col overflow-hidden shadow-xs backdrop-blur-3xl p-4 sm:p-5 justify-between min-h-[300px]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/30 pb-3 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="size-9 sm:size-10 rounded-xl sm:rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 shadow-inner">
              <ShieldCheckIcon className="size-4 sm:size-5" />
            </div>
            <div className="flex flex-col gap-0.5">
              <h3 className="text-xs sm:text-sm font-bold text-foreground">Giãn Cơ & Cột Sống</h3>
              <span className="text-[10px] sm:text-[11px] text-muted-foreground">
                Hoàn thành: {completedCount}/{totalCount} động tác
              </span>
            </div>
          </div>

          <Button
            onClick={resetStretches}
            variant="ghost"
            size="sm"
            className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground hover:text-foreground rounded-xl h-8 px-2 cursor-pointer"
          >
            Làm Mới
          </Button>
        </div>

        {/* Stretch Items Checklist */}
        <div className="flex-1 overflow-y-auto py-2.5 space-y-2">
          {POSTURE_STRETCHES.map((item) => {
            const isDone = completedStretches.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleStretch(item.id)}
                className={cn(
                  "w-full flex items-start gap-2.5 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border text-left transition-all duration-300 cursor-pointer touch-manipulation",
                  isDone
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
                    : "bg-background/40 border-border/40 hover:bg-background/80 hover:border-emerald-500/25"
                )}
              >
                <div className="mt-0.5 shrink-0">
                  {isDone ? (
                    <CheckSquareIcon className="size-4 sm:size-5 text-emerald-500" />
                  ) : (
                    <SquareIcon className="size-4 sm:size-5 text-muted-foreground/60" />
                  )}
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className={cn("text-xs font-bold leading-tight", isDone && "line-through opacity-80")}>
                    {item.title}
                  </span>
                  <span className="text-[10px] sm:text-[11px] text-muted-foreground leading-relaxed mt-0.5">
                    {item.description}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Encourage Quote */}
        <div className="pt-2 border-t border-border/30 flex items-center gap-2 text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
          <SparklesIcon className="size-3.5 text-amber-400 shrink-0" />
          <span>Tư thế ngồi chuẩn giúp tăng tuần hoàn máu não.</span>
        </div>
      </div>
    </div>
  );
}
