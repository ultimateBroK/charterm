"use client";

import { useEffect, useState } from "react";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlayIcon,
  PauseIcon,
  RotateCcwIcon,
  TrophyIcon,
  ClockIcon,
  DumbbellIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useGymStore } from "@/lib/gym/store";
import { toast } from "sonner";

export function ActiveWorkoutRunner() {
  const {
    activeSession,
    completeSet,
    updateSetLog,
    nextExercise,
    prevExercise,
    tickRestTimer,
    skipRestTimer,
    finishSession,
    cancelSession,
  } = useGymStore();

  const [notes, setNotes] = useState("");
  const [rating, setRating] = useState(5);
  const [showFinishModal, setShowFinishModal] = useState(false);

  // Interval for Rest Timer
  useEffect(() => {
    if (!activeSession?.isResting) return;
    const interval = setInterval(() => {
      tickRestTimer();
    }, 1000);
    return () => clearInterval(interval);
  }, [activeSession?.isResting, tickRestTimer]);

  if (!activeSession || !activeSession.routine) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center glass-surface rounded-2xl border border-dashed border-border/60">
        <DumbbellIcon className="size-12 text-muted-foreground/40 mb-3" />
        <h3 className="text-lg font-semibold">Chưa có phiên tập nào đang diễn ra</h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-md">
          Hãy chọn một bài tập từ danh sách hoặc dùng AI Builder để tạo lịch tập mới và bấm &quot;Bắt đầu tập&quot;.
        </p>
      </div>
    );
  }

  const { routine, exerciseIndex, loggedExercises, restTimerSeconds, isResting } = activeSession;
  const currentEx = routine.exercises[exerciseIndex];
  const currentLogged = loggedExercises[exerciseIndex];
  const isLastExercise = exerciseIndex === routine.exercises.length - 1;

  const handleSetToggle = (setIdx: number) => {
    if (!currentLogged) return;
    const currentSet = currentLogged.sets[setIdx];
    if (currentSet.completed) {
      updateSetLog(exerciseIndex, setIdx, currentSet.weightKg, currentSet.reps, false);
    } else {
      completeSet(exerciseIndex, setIdx);
      toast.success(`Đã hoàn thành Set ${setIdx + 1}! Bắt đầu đếm ngược nghỉ ${currentEx.restSeconds}s.`);
    }
  };

  const handleFinish = () => {
    const log = finishSession(notes, rating);
    if (log) {
      toast.success(`Chúc mừng! Bạn đã hoàn thành bài tập "${log.routineTitle}"! 🎉`);
    }
    setShowFinishModal(false);
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl mx-auto">
      {/* Top Session Bar */}
      <Card className="glass-surface p-4 border border-border/60 rounded-2xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <DumbbellIcon className="size-5" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">Đang tập luyện</span>
            <h2 className="text-base font-bold truncate text-foreground">{routine.title}</h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={cancelSession}
            className="text-xs text-muted-foreground hover:text-destructive"
          >
            Hủy tập
          </Button>
          <Button
            size="sm"
            onClick={() => setShowFinishModal(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs gap-1 shadow-sm rounded-xl"
          >
            <TrophyIcon className="size-3.5" />
            Hoàn thành
          </Button>
        </div>
      </Card>

      {/* Rest Timer Banner */}
      {isResting && (
        <Card className="bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-emerald-500/20 border border-emerald-500/40 p-4 rounded-2xl flex items-center justify-between shadow-lg animate-in fade-in-0 duration-300">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-mono font-bold text-base animate-pulse">
              {restTimerSeconds}s
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Thời gian nghỉ giữa các set</span>
              <span className="text-xs text-muted-foreground">Hít thở sâu và uống nước để chuẩn bị cho set tiếp theo.</span>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={skipRestTimer} className="text-xs border-emerald-500/40">
            Bỏ qua nghỉ
          </Button>
        </Card>
      )}

      {/* Current Exercise Runner */}
      {currentEx && (
        <Card className="glass-surface p-6 border border-border/60 rounded-2xl flex flex-col gap-6 shadow-xl">
          {/* Exercise Header */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize text-xs">
                  {currentEx.category}
                </Badge>
                <Badge variant="outline" className="text-xs text-muted-foreground">
                  Bài {exerciseIndex + 1} / {routine.exercises.length}
                </Badge>
              </div>
              <h3 className="text-2xl font-extrabold tracking-tight text-foreground mt-1">
                {currentEx.name}
              </h3>
              <p className="text-xs text-muted-foreground">
                Cơ mục tiêu: <span className="font-semibold text-foreground">{currentEx.targetMuscles.join(", ")}</span> • Thiết bị: <span className="font-semibold text-foreground">{currentEx.equipment}</span>
              </p>
            </div>
          </div>

          {currentEx.tips && (
            <div className="p-3 rounded-xl bg-muted/40 border border-border/40 text-xs text-muted-foreground leading-relaxed flex items-start gap-2">
              <SparklesIcon className="size-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{currentEx.tips}</span>
            </div>
          )}

          {/* Sets Table / Interactive Tracker */}
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-12 gap-2 text-xs font-bold text-muted-foreground px-3 py-1">
              <span className="col-span-2 text-center">SET</span>
              <span className="col-span-4 text-center">SỐ KG</span>
              <span className="col-span-4 text-center">SỐ REPS</span>
              <span className="col-span-2 text-center">XONG</span>
            </div>

            {currentLogged?.sets.map((s, idx) => (
              <div
                key={idx}
                className={cn(
                  "grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl border transition-colors",
                  s.completed
                    ? "border-emerald-500/40 bg-emerald-500/10 text-foreground"
                    : "border-border/60 bg-card/40"
                )}
              >
                <span className="col-span-2 text-center font-mono font-bold text-sm">
                  #{s.setNumber}
                </span>

                <div className="col-span-4 flex items-center justify-center">
                  <Input
                    type="number"
                    value={s.weightKg}
                    onChange={(e) =>
                      updateSetLog(exerciseIndex, idx, parseFloat(e.target.value) || 0, s.reps, s.completed)
                    }
                    className="h-9 w-20 text-center font-mono text-sm bg-card"
                  />
                  <span className="text-xs text-muted-foreground ml-1">kg</span>
                </div>

                <div className="col-span-4 flex items-center justify-center">
                  <Input
                    type="number"
                    value={s.reps}
                    onChange={(e) =>
                      updateSetLog(exerciseIndex, idx, s.weightKg, parseInt(e.target.value) || 0, s.completed)
                    }
                    className="h-9 w-20 text-center font-mono text-sm bg-card"
                  />
                  <span className="text-xs text-muted-foreground ml-1">reps</span>
                </div>

                <div className="col-span-2 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => handleSetToggle(idx)}
                    className={cn(
                      "size-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer",
                      s.completed
                        ? "bg-emerald-600 border-emerald-500 text-white shadow-sm"
                        : "border-border/80 hover:bg-muted text-muted-foreground"
                    )}
                  >
                    <CheckIcon className="size-4 stroke-[3]" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Exercise Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-border/40">
            <Button
              variant="outline"
              onClick={prevExercise}
              disabled={exerciseIndex === 0}
              className="gap-1 text-xs"
            >
              <ChevronLeftIcon className="size-4" />
              Bài trước
            </Button>

            {!isLastExercise ? (
              <Button onClick={nextExercise} className="gap-1 text-xs font-semibold">
                Bài tiếp theo
                <ChevronRightIcon className="size-4" />
              </Button>
            ) : (
              <Button onClick={() => setShowFinishModal(true)} className="gap-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white">
                <TrophyIcon className="size-4" />
                Hoàn thành buổi tập
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Finish Session Confirmation Modal */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="glass-surface max-w-md w-full p-6 border border-border/60 rounded-2xl flex flex-col gap-5 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrophyIcon className="size-6 text-amber-400" />
                <h3 className="text-lg font-bold">Tổng kết buổi tập</h3>
              </div>
              <button type="button" onClick={() => setShowFinishModal(false)} className="text-muted-foreground hover:text-foreground">
                <XIcon className="size-5" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-muted-foreground">Cảm nhận sau buổi tập (1-5 sao)</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className={cn(
                        "text-xl transition-transform hover:scale-110",
                        star <= rating ? "text-amber-400" : "text-muted-foreground/30"
                      )}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-muted-foreground">Ghi chú cá nhân</label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ghi lại cảm giác tạ, năng lượng hôm nay..."
                  className="h-10 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setShowFinishModal(false)}>
                Quay lại tập tiếp
              </Button>
              <Button size="sm" onClick={handleFinish} className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">
                Lưu & Hoàn Thành
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
