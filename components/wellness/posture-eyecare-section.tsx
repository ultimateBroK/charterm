"use client";

import { useEffect, useState } from "react";
import {
  EyeIcon, CheckSquareIcon, SquareIcon,
  PlayIcon, PauseIcon, RotateCcwIcon, ShieldCheckIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
          toast.info("👀 HẾT 20 PHÚT! Hãy nhìn xa 6 mét trong 20 giây!");
          return 20 * 60;
        });
      } else {
        setBreakSecondsLeft((prev) => {
          if (prev > 1) return prev - 1;
          setIsEyeBreak(false);
          toast.success("✅ Đã hoàn thành nghỉ mắt! Tiếp tục làm việc.");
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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 h-full">
      {/* LEFT — Eye Care Timer */}
      <div className="glass-surface border border-border/40 rounded-2xl flex flex-col overflow-hidden">
        {/* Card Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border/30 shrink-0">
          <div className="size-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-500 shrink-0">
            <EyeIcon className="size-5 animate-pulse" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <Badge variant="outline" className="border-cyan-500/30 text-cyan-500 bg-cyan-500/10 text-[10px] font-bold w-fit">
              QUY TẮC 20-20-20
            </Badge>
            <h3 className="text-sm font-bold text-foreground leading-tight">Đồng hồ Bảo vệ Mắt</h3>
          </div>
        </div>

        {/* Timer Main Display */}
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-4">
          {/* Big Timer Circle */}
          <div className={cn(
            "relative size-36 rounded-full flex flex-col items-center justify-center border-4 transition-all duration-500",
            isEyeBreak
              ? "border-cyan-400 bg-cyan-500/10 shadow-[0_0_40px_rgba(6,182,212,0.4)]"
              : "border-emerald-500/40 bg-emerald-500/5 shadow-[0_0_20px_rgba(16,185,129,0.15)]"
          )}>
            {!isEyeBreak ? (
              <>
                <span className={cn(
                  "font-mono text-3xl font-extrabold",
                  isTimerRunning ? "text-foreground" : "text-muted-foreground"
                )}>
                  {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                </span>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mt-0.5">
                  tới lượt nghỉ
                </span>
              </>
            ) : (
              <>
                <span className="font-mono text-4xl font-extrabold text-cyan-400 animate-pulse">
                  {breakSecondsLeft}s
                </span>
                <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider mt-0.5">
                  NGHỈ MẮT
                </span>
              </>
            )}
          </div>

          {/* Break CTA */}
          {isEyeBreak && (
            <div className="text-center px-4 py-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 max-w-xs">
              <p className="text-sm font-bold text-cyan-600 dark:text-cyan-400">👀 Nhìn xa 6 mét (20 feet)</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Nhắm mắt hoặc nhìn ra cửa sổ trong {breakSecondsLeft} giây
              </p>
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsTimerRunning(!isTimerRunning)}
              className="gap-1.5 h-8 text-xs"
            >
              {isTimerRunning ? <PauseIcon className="size-3.5" /> : <PlayIcon className="size-3.5" />}
              {isTimerRunning ? "Tạm dừng" : "Tiếp tục"}
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEyeTimerSeconds(20 * 60);
                setIsEyeBreak(false);
              }}
              className="h-8 text-xs"
            >
              <RotateCcwIcon className="size-3.5" />
            </Button>
          </div>

          {/* Rule explanation */}
          <p className="text-[10px] text-muted-foreground text-center max-w-[220px] leading-relaxed">
            Mỗi <strong className="text-foreground">20 phút</strong> làm việc → nhìn xa{" "}
            <strong className="text-foreground">6m</strong> trong{" "}
            <strong className="text-foreground">20 giây</strong> để giảm mỏi mắt
          </p>
        </div>
      </div>

      {/* RIGHT — Posture Checklist */}
      <div className="glass-surface border border-border/40 rounded-2xl flex flex-col overflow-hidden">
        {/* Card Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheckIcon className="size-5 text-emerald-500 shrink-0" />
            <div className="flex flex-col gap-0.5">
              <h3 className="text-sm font-bold text-foreground leading-tight">Checklist Tư Thế Trader</h3>
              <p className="text-[10px] text-muted-foreground">
                Giãn cơ 1 phút — {completedCount}/{totalCount} bước
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={resetStretches} className="text-[10px] text-muted-foreground h-7 px-2">
            Làm mới
          </Button>
        </div>

        {/* Progress bar */}
        <div className="h-1 bg-muted/40 shrink-0">
          <div
            className="h-full bg-emerald-500 transition-all duration-500 rounded-r-full"
            style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }}
          />
        </div>

        {/* Checklist — scrollable within card */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 scrollbar-thin">
          <div className="grid grid-cols-1 gap-1.5">
            {POSTURE_STRETCHES.map((item) => {
              const completed = completedStretches.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleStretch(item.id)}
                  className={cn(
                    "flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer",
                    completed
                      ? "border-emerald-500/40 bg-emerald-500/8 text-foreground"
                      : "border-border/40 bg-card/30 hover:bg-card/50 text-muted-foreground"
                  )}
                >
                  {completed ? (
                    <CheckSquareIcon className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <SquareIcon className="size-4 text-muted-foreground/40 shrink-0 mt-0.5" />
                  )}
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className={cn("text-xs font-bold", completed && "text-foreground line-through opacity-70")}>
                      {item.title}
                    </span>
                    <span className="text-[10px] text-muted-foreground/80 leading-relaxed">
                      {item.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
