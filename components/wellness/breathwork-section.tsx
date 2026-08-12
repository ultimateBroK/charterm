"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { PlayIcon, PauseIcon, RotateCcwIcon, HeartPulseIcon, SparklesIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BREATH_PATTERNS } from "@/lib/wellness/store";
import { ambientAudioEngine } from "@/lib/wellness/ambient-audio";
import type { BreathPattern } from "@/lib/wellness/types";

export function BreathworkSection() {
  const [selectedPattern, setSelectedPattern] = useState<BreathPattern>(BREATH_PATTERNS[0]);
  const [isActive, setIsActive] = useState(false);
  const [phase, setPhase] = useState<"inhale" | "holdIn" | "exhale" | "holdOut">("inhale");
  const [phaseSecondsLeft, setPhaseSecondsLeft] = useState(selectedPattern.inhaleSec);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [soundChimeEnabled, setSoundChimeEnabled] = useState(true);

  useEffect(() => {
    setIsActive(false);
    setPhase("inhale");
    setPhaseSecondsLeft(selectedPattern.inhaleSec);
    setCompletedCycles(0);
    setIsCompleted(false);
  }, [selectedPattern]);

  useEffect(() => {
    if (!isActive) return;

    const timer = setInterval(() => {
      setPhaseSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        if (soundChimeEnabled) {
          ambientAudioEngine.playPhaseChime();
        }

        if (phase === "inhale") {
          if (selectedPattern.holdInSec > 0) {
            setPhase("holdIn");
            return selectedPattern.holdInSec;
          }
          setPhase("exhale");
          return selectedPattern.exhaleSec;
        }

        if (phase === "holdIn") {
          setPhase("exhale");
          return selectedPattern.exhaleSec;
        }

        if (phase === "exhale") {
          if (selectedPattern.holdOutSec > 0) {
            setPhase("holdOut");
            return selectedPattern.holdOutSec;
          }
          setCompletedCycles((c) => {
            const next = c + 1;
            if (next >= selectedPattern.totalCycles) {
              setIsActive(false);
              setIsCompleted(true);
              return selectedPattern.totalCycles;
            }
            return next;
          });
          setPhase("inhale");
          return selectedPattern.inhaleSec;
        }

        if (phase === "holdOut") {
          setCompletedCycles((c) => {
            const next = c + 1;
            if (next >= selectedPattern.totalCycles) {
              setIsActive(false);
              setIsCompleted(true);
              return selectedPattern.totalCycles;
            }
            return next;
          });
          setPhase("inhale");
          return selectedPattern.inhaleSec;
        }

        return selectedPattern.inhaleSec;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isActive, phase, selectedPattern, soundChimeEnabled]);

  const getPhaseInstruction = () => {
    switch (phase) {
      case "inhale":  return "Hít vào nhẹ nhàng...";
      case "holdIn":  return "Giữ nín thở tự nhiên";
      case "exhale":  return "Thở ra chậm rãi...";
      case "holdOut": return "Nghỉ ngơi thả lỏng";
    }
  };

  const getPhaseEn = () => {
    switch (phase) {
      case "inhale":  return "Inhale Slowly";
      case "holdIn":  return "Hold Gently";
      case "exhale":  return "Exhale Smoothly";
      case "holdOut": return "Rest Comfortably";
    }
  };

  const getOrbScale = () => {
    if (!isActive) return 1;
    switch (phase) {
      case "inhale":  return 1.22;
      case "holdIn":  return 1.22;
      case "exhale":  return 0.88;
      case "holdOut": return 0.88;
    }
  };

  const getOrbGradient = () => {
    if (isCompleted) return "from-emerald-400/90 via-teal-300/80 to-cyan-400/90";
    switch (phase) {
      case "inhale":  return "from-emerald-400/90 via-teal-300/80 to-cyan-400/90";
      case "holdIn":  return "from-amber-300/90 via-teal-400/80 to-emerald-400/90";
      case "exhale":  return "from-teal-400/90 via-cyan-400/80 to-emerald-500/90";
      case "holdOut": return "from-emerald-500/80 via-teal-500/80 to-sky-400/80";
    }
  };

  const handleToggleStart = () => {
    if (isCompleted) {
      setIsCompleted(false);
      setCompletedCycles(0);
      setPhase("inhale");
      setPhaseSecondsLeft(selectedPattern.inhaleSec);
      setIsActive(true);
    } else {
      setIsActive(!isActive);
    }
  };

  const handleReset = () => {
    setIsActive(false);
    setIsCompleted(false);
    setPhase("inhale");
    setPhaseSecondsLeft(selectedPattern.inhaleSec);
    setCompletedCycles(0);
  };

  return (
    <div className="flex flex-col h-full gap-2 sm:gap-3">
      {/* Pattern Selector Chips */}
      <div className="shrink-0 rounded-xl sm:rounded-2xl border border-border/40 glass-surface p-2 sm:p-2.5 flex items-center gap-2 overflow-x-auto scrollbar-none backdrop-blur-2xl">
        <span className="text-[10px] sm:text-[11px] text-muted-foreground font-medium uppercase tracking-wider shrink-0 pl-0.5 pr-1.5 border-r border-border/30 flex items-center gap-1">
          <SparklesIcon className="size-3 text-emerald-500" />
          <span className="hidden sm:inline">Bài thở</span>
        </span>
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1">
          {BREATH_PATTERNS.map((p) => {
            const selected = selectedPattern.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPattern(p)}
                className={cn(
                  "flex items-center gap-1.5 shrink-0 rounded-lg sm:rounded-xl border px-2.5 py-1 sm:px-3 sm:py-2 transition-all duration-300 cursor-pointer touch-manipulation",
                  selected
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-xs"
                    : "border-border/40 bg-background/40 text-muted-foreground hover:text-foreground hover:bg-muted/40"
                )}
              >
                <div className="flex flex-col text-left">
                  <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap leading-tight">{p.name}</span>
                  <span className="text-[8px] sm:text-[9px] text-muted-foreground/80 font-mono whitespace-nowrap leading-tight mt-0.5">
                    {p.inhaleSec}s - {p.holdInSec}s - {p.exhaleSec}s - {p.holdOutSec}s
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Soft Chime Toggle Button */}
        <button
          type="button"
          onClick={() => setSoundChimeEnabled(!soundChimeEnabled)}
          className={cn(
            "p-1.5 sm:p-2 rounded-lg sm:rounded-xl border transition-all duration-200 shrink-0 cursor-pointer",
            soundChimeEnabled
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-background/40 border-border/30 text-muted-foreground"
          )}
          title={soundChimeEnabled ? "Đang bật chuông báo nhịp thở" : "Đang tắt chuông báo nhịp thở"}
        >
          {soundChimeEnabled ? <Volume2Icon className="size-3.5 sm:size-4" /> : <VolumeXIcon className="size-3.5 sm:size-4" />}
        </button>
      </div>

      {/* Main Organic Breathing Visual Panel */}
      <div className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-emerald-500/15 bg-gradient-to-b from-background/80 via-emerald-500/[0.02] to-background/90 shadow-sm backdrop-blur-3xl overflow-hidden flex flex-col justify-between p-3 sm:p-6">
        
        {/* Top Status & Instruction Header */}
        <div className="flex flex-col items-center shrink-0 gap-1 text-center">
          <span
            className={cn(
              "px-3 py-1 sm:px-4 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-semibold tracking-wide flex items-center gap-1.5 border transition-all duration-500",
              isCompleted
                ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300 shadow-sm"
                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
            )}
          >
            <HeartPulseIcon className="size-3 text-rose-400 animate-pulse" />
            {isCompleted
              ? `✨ Hoàn thành ${selectedPattern.totalCycles}/${selectedPattern.totalCycles} vòng thở`
              : `Vòng Thở: ${Math.min(completedCycles, selectedPattern.totalCycles)} / ${selectedPattern.totalCycles}`}
          </span>

          <AnimatePresence mode="wait">
            <motion.div
              key={isCompleted ? "done" : phase}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-center mt-1"
            >
              {isCompleted ? (
                <p className="text-sm sm:text-lg font-bold text-foreground">
                  Bài tập hoàn tất — Cơ thể & tâm trí đã thả lỏng 🌱
                </p>
              ) : (
                <>
                  <h3 className="text-xl sm:text-3xl font-bold text-foreground tracking-wide">
                    {getPhaseInstruction()}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-emerald-600 dark:text-emerald-400/90 font-medium uppercase tracking-widest mt-0.5">
                    {getPhaseEn()}
                  </p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Center Fluid Organic Breathing Orb */}
        <div className="flex-1 min-h-0 flex items-center justify-center py-2 sm:py-4 relative">
          <div className="relative size-36 sm:size-56 flex items-center justify-center">
            
            {/* Outer Blurred Soft Ambient Aura */}
            <motion.div
              animate={{ scale: getOrbScale() * 1.25, opacity: [0.15, 0.35, 0.15] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className={cn("absolute inset-0 rounded-full blur-xl sm:blur-2xl bg-gradient-to-tr transition-all duration-1000 pointer-events-none", getOrbGradient())}
            />

            {/* Middle Soft Fluid Breathing Layer */}
            <motion.div
              animate={{ scale: getOrbScale() * 1.1 }}
              transition={{ duration: phase === "inhale" ? selectedPattern.inhaleSec : phase === "exhale" ? selectedPattern.exhaleSec : 0.8, ease: "easeInOut" }}
              className={cn("absolute inset-1.5 sm:inset-2 rounded-full border border-emerald-400/30 bg-gradient-to-br opacity-40 transition-all duration-700 pointer-events-none", getOrbGradient())}
            />

            {/* Inner Core Breathing Orb */}
            <motion.div
              animate={{ scale: getOrbScale() }}
              transition={{ duration: phase === "inhale" ? selectedPattern.inhaleSec : phase === "exhale" ? selectedPattern.exhaleSec : 0.8, ease: "easeInOut" }}
              className={cn("relative size-28 sm:size-44 rounded-full bg-gradient-to-tr shadow-lg flex flex-col items-center justify-center text-white transition-all duration-700 border border-white/30 backdrop-blur-md", getOrbGradient())}
            >
              <div className="flex flex-col items-center justify-center drop-shadow-md">
                <span className="font-bold text-3xl sm:text-5xl font-mono tracking-tight">
                  {phaseSecondsLeft}
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase font-bold tracking-widest opacity-90 mt-0.5">
                  GIÂY
                </span>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Bottom Action Controls & Helpful Tip */}
        <div className="flex flex-col items-center shrink-0 gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Button
              onClick={handleToggleStart}
              size="sm"
              className={cn(
                "rounded-xl sm:rounded-2xl px-5 sm:px-6 py-2 font-bold text-xs sm:text-sm shadow-md transition-all duration-300 gap-1.5 cursor-pointer h-9 sm:h-10",
                isActive
                  ? "bg-amber-500 hover:bg-amber-600 text-white"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white hover:scale-[1.02]"
              )}
            >
              {isActive ? (
                <>
                  <PauseIcon className="size-3.5 sm:size-4" />
                  <span>Tạm Dừng</span>
                </>
              ) : (
                <>
                  <PlayIcon className="size-3.5 sm:size-4" />
                  <span>{isCompleted ? "Bắt Đầu Lại" : "Bắt Đầu Hít Thở"}</span>
                </>
              )}
            </Button>

            <Button
              onClick={handleReset}
              variant="outline"
              size="icon"
              className="size-9 sm:size-10 rounded-xl sm:rounded-2xl border-border/50 hover:bg-muted/60 text-muted-foreground hover:text-foreground cursor-pointer"
              title="Đặt lại nhịp thở"
            >
              <RotateCcwIcon className="size-3.5 sm:size-4" />
            </Button>
          </div>

          <p className="text-[10px] sm:text-[11px] text-muted-foreground/80 italic text-center line-clamp-1">
            {selectedPattern.description}
          </p>
        </div>

      </div>
    </div>
  );
}
