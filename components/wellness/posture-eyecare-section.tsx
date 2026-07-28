"use client";

import { useEffect, useState } from "react";
import { EyeIcon, CheckSquareIcon, SquareIcon, PlayIcon, PauseIcon, RotateCcwIcon, SparklesIcon, ShieldCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useWellnessStore, POSTURE_STRETCHES } from "@/lib/wellness/store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function PostureEyecareSection() {
  const { completedStretches, toggleStretch, resetStretches } = useWellnessStore();

  const [eyeTimerSeconds, setEyeTimerSeconds] = useState(20 * 60); // 20 minutes
  const [isTimerRunning, setIsTimerRunning] = useState(true);
  const [isEyeBreak, setIsEyeBreak] = useState(false);
  const [breakSecondsLeft, setBreakSecondsLeft] = useState(20); // 20 seconds rest

  // 20-20-20 Rule Timer Loop
  useEffect(() => {
    if (!isTimerRunning) return;

    const interval = setInterval(() => {
      if (!isEyeBreak) {
        setEyeTimerSeconds((prev) => {
          if (prev > 1) return prev - 1;
          // Trigger Eye Break!
          setIsEyeBreak(true);
          setBreakSecondsLeft(20);
          toast.info("👀 HẾT 20 PHÚT! Hãy nhắm mắt hoặc nhìn xa 6 mét trong 20 giây!");
          return 20 * 60;
        });
      } else {
        setBreakSecondsLeft((prev) => {
          if (prev > 1) return prev - 1;
          // Eye Break complete!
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

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      {/* 20-20-20 Rule Banner */}
      <Card className="glass-surface p-6 sm:p-8 border border-border/60 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl relative overflow-hidden">
        <div className="flex items-center gap-4">
          <div className="size-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-500 shrink-0">
            <EyeIcon className="size-8 animate-pulse" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-cyan-500/30 text-cyan-500 bg-cyan-500/10 text-xs font-bold">
                QUY TẮC 20-20-20 BẢO VỆ MẮT
              </Badge>
            </div>
            <h3 className="text-xl font-bold text-foreground">Đồng hồ Nhắc Nhở Nhìn Xa & Thư Giãn Mắt</h3>
            <p className="text-xs text-muted-foreground">
              Mỗi 20 phút làm việc trước màn hình, hãy nhìn xa 20 feet (6 mét) trong 20 giây để giảm mỏi mắt và cận thị.
            </p>
          </div>
        </div>

        {/* Timer Box */}
        <div className="flex flex-col items-center gap-2 shrink-0 bg-card/60 p-4 rounded-2xl border border-border/60">
          {!isEyeBreak ? (
            <div className="flex flex-col items-center">
              <span className="font-mono text-3xl font-extrabold text-foreground">
                {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
              </span>
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mt-0.5">
                Cho tới lượt nghỉ tiếp
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <span className="font-mono text-3xl font-extrabold text-cyan-500 animate-pulse">
                {breakSecondsLeft}s
              </span>
              <span className="text-[10px] text-cyan-500 font-bold uppercase tracking-wider mt-0.5">
                ĐANG NGHỈ MẮT (LOOK 20FT AWAY)
              </span>
            </div>
          )}

          <div className="flex items-center gap-1 mt-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsTimerRunning(!isTimerRunning)}
              className="h-8 text-xs gap-1"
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
        </div>
      </Card>

      {/* Ergonomic Posture Checklist */}
      <Card className="glass-surface p-6 border border-border/60 rounded-3xl flex flex-col gap-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheckIcon className="size-6 text-emerald-500" />
            <div className="flex flex-col">
              <h3 className="text-lg font-bold text-foreground">Checklist 1 Phút Chỉnh Tư Thế Ngồi Trader</h3>
              <p className="text-xs text-muted-foreground">Tích chọn các bước giãn cơ để giải xả ngay mỏi vai và lưng.</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={resetStretches} className="text-xs text-muted-foreground">
            Làm mới Checklist
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {POSTURE_STRETCHES.map((item) => {
            const completed = completedStretches.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleStretch(item.id)}
                className={cn(
                  "flex items-start gap-3 p-4 rounded-2xl border text-left transition-all cursor-pointer",
                  completed
                    ? "border-emerald-500/40 bg-emerald-500/10 text-foreground"
                    : "border-border/60 bg-card/40 hover:bg-card/60 text-muted-foreground"
                )}
              >
                {completed ? (
                  <CheckSquareIcon className="size-5 text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <SquareIcon className="size-5 text-muted-foreground/40 shrink-0 mt-0.5" />
                )}
                <div className="flex flex-col gap-0.5">
                  <span className={cn("text-sm font-bold", completed && "text-foreground line-through opacity-80")}>
                    {item.title}
                  </span>
                  <span className="text-xs text-muted-foreground/80 leading-relaxed">
                    {item.description}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
