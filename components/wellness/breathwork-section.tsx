"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { PlayIcon, PauseIcon, RotateCcwIcon, HeartPulseIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BREATH_PATTERNS } from "@/lib/wellness/store";
import type { BreathPattern } from "@/lib/wellness/types";

export function BreathworkSection() {
  const [selectedPattern, setSelectedPattern] = useState<BreathPattern>(BREATH_PATTERNS[0]);
  const [isActive, setIsActive] = useState(false);
  const [phase, setPhase] = useState<"inhale" | "holdIn" | "exhale" | "holdOut">("inhale");
  const [phaseSecondsLeft, setPhaseSecondsLeft] = useState(selectedPattern.inhaleSec);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);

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
  }, [isActive, phase, selectedPattern]);

  const getPhaseInstruction = () => {
    switch (phase) {
      case "inhale":  return "Hít vào từ từ";
      case "holdIn":  return "Giữ nín thở";
      case "exhale":  return "Thở ra chậm rãi";
      case "holdOut": return "Nghỉ nín thở";
    }
  };

  const getPhaseEn = () => {
    switch (phase) {
      case "inhale":  return "Inhale";
      case "holdIn":  return "Hold";
      case "exhale":  return "Exhale";
      case "holdOut": return "Hold Out";
    }
  };

  const getOrbScale = () => {
    if (!isActive) return 1;
    switch (phase) {
      case "inhale":  return 1.28;
      case "holdIn":  return 1.28;
      case "exhale":  return 0.82;
      case "holdOut": return 0.82;
    }
  };

  const getOrbGradient = () => {
    if (isCompleted) return "from-emerald-400 via-teal-300 to-emerald-500";
    switch (phase) {
      case "inhale":  return "from-emerald-400 via-teal-400 to-cyan-500";
      case "holdIn":  return "from-amber-400 via-orange-400 to-yellow-500";
      case "exhale":  return "from-teal-400 via-emerald-500 to-blue-500";
      case "holdOut": return "from-indigo-400 via-purple-500 to-blue-600";
    }
  };

  const getOrbGlow = () => {
    if (isCompleted) return "shadow-[0_0_70px_rgba(16,185,129,0.7)]";
    switch (phase) {
      case "inhale":  return "shadow-[0_0_60px_rgba(16,185,129,0.6)]";
      case "holdIn":  return "shadow-[0_0_60px_rgba(245,158,11,0.6)]";
      case "exhale":  return "shadow-[0_0_60px_rgba(20,184,166,0.6)]";
      case "holdOut": return "shadow-[0_0_60px_rgba(99,102,241,0.6)]";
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
    <div className="flex flex-col h-full gap-2">

      {/* ── Pattern Selector Row ── */}
      <div className="shrink-0 rounded-xl border border-border/40 glass-surface p-2 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider shrink-0 pl-1 pr-2 border-r border-border/30">
          Bài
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
                  "flex items-center gap-1.5 shrink-0 rounded-lg border px-2.5 py-1.5 transition-all duration-200 cursor-pointer",
                  selected
                    ? "border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shadow-sm"
                    : "border-border/50 bg-card/60 text-muted-foreground hover:text-foreground hover:border-emerald-500/40 hover:bg-emerald-500/10"
                )}
              >
                <div className="flex flex-col gap-0">
                  <span className="text-[9px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 whitespace-nowrap leading-tight">
                    {p.category}
                  </span>
                  <span className="text-[11px] font-bold whitespace-nowrap leading-tight">{p.name}</span>
                </div>
                <span className={cn(
                  "px-1.5 py-0.5 rounded-md text-[9px] font-mono border whitespace-nowrap shrink-0 leading-tight",
                  selected
                    ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300"
                    : "bg-muted/60 border-border/40 text-muted-foreground"
                )}>
                  {p.inhaleSec}-{p.holdInSec}-{p.exhaleSec}-{p.holdOutSec}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Main Orb Panel ── flex-1 fill, 3-zone layout: top / center / bottom */}
      <div className="flex-1 min-h-0 rounded-2xl border border-emerald-500/25 bg-slate-50/90 dark:bg-gradient-to-b dark:from-[#091714] dark:to-[#030a08] shadow-xl backdrop-blur-3xl overflow-hidden flex flex-col">

        {/* Zone 1 — Status (top, shrink-0) */}
        <div className="flex flex-col items-center pt-5 pb-2 shrink-0 gap-1 px-4">
          <span
            className={cn(
              "px-3.5 py-1 rounded-full text-xs font-black tracking-wide flex items-center gap-1.5 border transition-all duration-300",
              isCompleted
                ? "bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.4)]"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-300"
            )}
          >
            <HeartPulseIcon className="size-3.5 text-rose-400 animate-pulse" />
            {isCompleted
              ? `🎉 Hoàn Thành ${selectedPattern.totalCycles}/${selectedPattern.totalCycles} Vòng!`
              : `Vòng Thở: ${Math.min(completedCycles, selectedPattern.totalCycles)} / ${selectedPattern.totalCycles}`}
          </span>

          <AnimatePresence mode="wait">
            <motion.div
              key={isCompleted ? "done" : phase}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.18 }}
              className="text-center"
            >
              {isCompleted ? (
                <p className="text-base font-black text-slate-900 dark:text-white">
                  Bài tập hoàn tất — Tâm trí đã thả lỏng ✨
                </p>
              ) : (
                <div className="flex flex-col items-center">
                  <p className="text-xl font-black text-slate-900 dark:text-white">{getPhaseInstruction()}</p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-widest">
                    {getPhaseEn()}
                  </p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Zone 2 — Orb (flex-1, centered) */}
        <div className="flex-1 min-h-0 flex items-center justify-center py-2">
          <div className="relative size-44 sm:size-52 flex items-center justify-center">
            {/* Outer rings */}
            <motion.div
              animate={{ scale: getOrbScale() * 1.22, opacity: [0.08, 0.32, 0.08] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="absolute inset-0 rounded-full border border-emerald-400/30 pointer-events-none"
            />
            <motion.div
              animate={{ scale: getOrbScale() * 1.08, opacity: [0.15, 0.5, 0.15] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              className="absolute inset-3 rounded-full border border-teal-400/40 pointer-events-none"
            />

            {/* Core Orb */}
            <motion.div
              animate={{ scale: getOrbScale() }}
              transition={{ duration: 1.2, ease: "easeInOut" }}
              className={cn(
                "relative size-40 sm:size-48 rounded-full bg-gradient-to-br border-2 border-white/20 flex flex-col items-center justify-center backdrop-blur-2xl transition-all duration-700",
                getOrbGradient(),
                getOrbGlow()
              )}
            >
              <span className="font-mono text-5xl font-black text-white drop-shadow-lg">
                {isCompleted ? "✓" : phaseSecondsLeft}
              </span>
              <span className="text-[10px] font-black text-white/80 uppercase tracking-widest mt-0.5">
                {isCompleted ? "HOÀN THÀNH" : "GIÂY"}
              </span>
            </motion.div>
          </div>
        </div>

        {/* Zone 3 — Controls (bottom, shrink-0) */}
        <div className="flex flex-col items-center gap-3 pb-5 pt-2 shrink-0">
          <div className="flex items-center gap-3">
            <Button
              size="default"
              onClick={handleToggleStart}
              className={cn(
                "gap-2 font-black text-sm rounded-full px-8 py-5 shadow-xl transition-all duration-300 hover:scale-105",
                isCompleted
                  ? "bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 text-black shadow-[0_0_25px_rgba(16,185,129,0.5)]"
                  : isActive
                  ? "bg-amber-500 hover:bg-amber-400 text-black shadow-[0_0_25px_rgba(245,158,11,0.4)]"
                  : "bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 text-black shadow-[0_0_25px_rgba(16,185,129,0.4)]"
              )}
            >
              {isCompleted ? (
                <><RotateCcwIcon className="size-4" />Thực hiện lại</>
              ) : isActive ? (
                <><PauseIcon className="size-4 fill-current" />Tạm dừng</>
              ) : (
                <><PlayIcon className="size-4 fill-current" />Bắt đầu Hít Thở</>
              )}
            </Button>

            <Button
              size="icon"
              variant="outline"
              onClick={handleReset}
              className="rounded-full size-11 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15 bg-transparent"
            >
              <RotateCcwIcon className="size-4" />
            </Button>
          </div>

          {/* Pattern desc */}
          <p className="text-[10px] text-slate-400 dark:text-emerald-100/30 text-center max-w-xs px-4">
            {selectedPattern.description}
          </p>
        </div>
      </div>
    </div>
  );
}
