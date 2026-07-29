"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { PlayIcon, PauseIcon, RotateCcwIcon, HeartPulseIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
      case "inhale": return "Hít vào từ từ (Inhale)";
      case "holdIn": return "Giữ nín thở (Hold)";
      case "exhale": return "Thở ra chậm rãi (Exhale)";
      case "holdOut": return "Nghỉ nín thở (Hold)";
    }
  };

  const getOrbScale = () => {
    if (!isActive) return 1;
    switch (phase) {
      case "inhale": return 1.35;
      case "holdIn": return 1.35;
      case "exhale": return 0.85;
      case "holdOut": return 0.85;
    }
  };

  const getOrbColor = () => {
    if (isCompleted) return "from-emerald-400 via-teal-300 to-emerald-500 shadow-[0_0_90px_rgba(16,185,129,0.7)]";
    switch (phase) {
      case "inhale": return "from-emerald-400 via-teal-400 to-cyan-500 shadow-[0_0_80px_rgba(16,185,129,0.6)]";
      case "holdIn": return "from-amber-400 via-orange-400 to-yellow-500 shadow-[0_0_80px_rgba(245,158,11,0.6)]";
      case "exhale": return "from-teal-400 via-emerald-500 to-blue-500 shadow-[0_0_80px_rgba(20,184,166,0.6)]";
      case "holdOut": return "from-indigo-400 via-purple-500 to-blue-600 shadow-[0_0_80px_rgba(99,102,241,0.6)]";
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
    <div className="flex flex-col gap-8 max-w-4xl mx-auto w-full">
      {/* Pattern Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {BREATH_PATTERNS.map((p) => {
          const selected = selectedPattern.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPattern(p)}
              className={cn(
                "rounded-[26px] border p-5 text-left transition-all duration-300 cursor-pointer flex flex-col gap-2.5 relative overflow-hidden",
                selected
                  ? "border-emerald-500 bg-emerald-500/15 shadow-[0_0_30px_rgba(16,185,129,0.25)] ring-1 ring-emerald-500/50"
                  : "border-emerald-500/20 bg-slate-100/80 dark:bg-black/40 hover:bg-emerald-500/10 hover:border-emerald-500/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                  {p.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-200/80 dark:bg-black/60 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                  {p.inhaleSec}-{p.holdInSec}-{p.exhaleSec}-{p.holdOutSec}
                </span>
              </div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">{p.name}</h4>
              <p className="text-xs text-slate-600 dark:text-emerald-100/60 leading-relaxed font-normal line-clamp-2">
                {p.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* 3D Organic Breathing Sanctuary Orb Visualizer */}
      <div className="rounded-[40px] border border-emerald-500/25 bg-slate-100/90 dark:bg-gradient-to-b dark:from-[#091714]/90 dark:to-[#040c0a]/95 p-6 sm:p-10 pt-8 sm:pt-10 shadow-xl backdrop-blur-3xl flex flex-col items-center justify-center gap-8 relative overflow-hidden">
        <div className="flex flex-col items-center text-center gap-2.5 z-10 pt-2 sm:pt-4">
          <span
            className={cn(
              "px-4 py-1.5 rounded-full text-xs font-black tracking-wide flex items-center gap-2 shadow-xs border transition-all duration-300",
              isCompleted
                ? "bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.4)]"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
            )}
          >
            <HeartPulseIcon className="size-4 text-rose-500 dark:text-rose-400 animate-pulse" />
            {isCompleted
              ? `🎉 Hoàn Thành ${selectedPattern.totalCycles} / ${selectedPattern.totalCycles} Vòng Thở!`
              : `Vòng Thở: ${Math.min(completedCycles, selectedPattern.totalCycles)} / ${selectedPattern.totalCycles}`}
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1 tracking-tight">
            {isCompleted ? "Bài tập hoàn tất — Tâm trí đã thả lỏng ✨" : getPhaseInstruction()}
          </h3>
        </div>

        {/* Dynamic Concentric Breathing Orb */}
        <div className="relative size-64 sm:size-80 flex items-center justify-center my-2 sm:my-4">
          {/* Concentric Wave Rings */}
          <motion.div
            animate={{ scale: getOrbScale() * 1.25, opacity: [0.1, 0.4, 0.1] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 rounded-full border border-emerald-400/30 pointer-events-none"
          />
          <motion.div
            animate={{ scale: getOrbScale() * 1.1, opacity: [0.2, 0.6, 0.2] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-4 rounded-full border border-teal-400/40 pointer-events-none"
          />

          {/* Core Animated Bio-Orb */}
          <motion.div
            animate={{ scale: getOrbScale() }}
            transition={{ duration: 1.2, ease: "easeInOut" }}
            className={cn(
              "relative size-56 sm:size-64 rounded-full bg-gradient-to-br border-2 border-white/20 flex flex-col items-center justify-center backdrop-blur-2xl transition-all duration-700",
              getOrbColor()
            )}
          >
            <span className="font-mono text-6xl font-black text-white drop-shadow-lg">
              {isCompleted ? "✓" : phaseSecondsLeft}
            </span>
            <span className="text-xs font-black text-white/80 uppercase tracking-widest mt-1">
              {isCompleted ? "HOÀN THÀNH" : "GIÂY"}
            </span>
          </motion.div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-4 z-10 pb-2">
          <Button
            size="lg"
            onClick={handleToggleStart}
            className={cn(
              "gap-2.5 font-black text-sm rounded-full px-9 py-6 shadow-xl transition-all duration-300 hover:scale-105",
              isCompleted
                ? "bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 text-black shadow-[0_0_30px_rgba(16,185,129,0.5)]"
                : isActive
                ? "bg-amber-500 hover:bg-amber-400 text-black shadow-[0_0_30px_rgba(245,158,11,0.4)]"
                : "bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 text-black shadow-[0_0_30px_rgba(16,185,129,0.4)]"
            )}
          >
            {isCompleted ? (
              <>
                <RotateCcwIcon className="size-5 fill-current" />
                Thực hiện lại
              </>
            ) : isActive ? (
              <>
                <PauseIcon className="size-5 fill-current" />
                Tạm dừng
              </>
            ) : (
              <>
                <PlayIcon className="size-5 fill-current text-black" />
                Bắt đầu Hít Thở
              </>
            )}
          </Button>

          <Button
            size="lg"
            variant="outline"
            onClick={handleReset}
            className="rounded-full size-12 p-0 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
          >
            <RotateCcwIcon className="size-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
