"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  PlayIcon,
  PauseIcon,
  RotateCcwIcon,
  HeartPulseIcon,
  SparklesIcon,
  Volume2Icon,
  VolumeXIcon,
  CheckCircle2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BREATH_PATTERNS } from "@/lib/wellness/store";
import { ambientAudioEngine } from "@/lib/wellness/ambient-audio";
import type { BreathPattern } from "@/lib/wellness/types";

type PhaseType = "inhale" | "holdIn" | "exhale" | "holdOut";

const PHASE_CONFIG: Record<
  PhaseType,
  {
    labelVi: string;
    labelEn: string;
    actionText: string;
    subtext: string;
    icon: string;
    color: string;
    strokeColor: string;
    bgGradient: string;
    auraGradient: string;
    glowHex: string;
  }
> = {
  inhale: {
    labelVi: "Hít vào nhẹ nhàng...",
    labelEn: "INHALE",
    actionText: "HÍT VÀO",
    subtext: "Lồng ngực mở rộng • Nạp đầy oxy tươi mới",
    icon: "🌬️",
    color: "text-emerald-500 dark:text-emerald-400",
    strokeColor: "#10b981",
    bgGradient: "from-emerald-400 via-teal-300 to-cyan-400",
    auraGradient: "from-emerald-500/25 via-teal-400/15 to-cyan-400/25",
    glowHex: "rgba(16, 185, 129, 0.4)",
  },
  holdIn: {
    labelVi: "Nín giữ hơi thở...",
    labelEn: "HOLD",
    actionText: "NÍN GIỮ",
    subtext: "Giữ tâm trí tĩnh lặng • Cảm nhận năng lượng lắng đọng",
    icon: "⏸️",
    color: "text-amber-500 dark:text-amber-400",
    strokeColor: "#f59e0b",
    bgGradient: "from-amber-300 via-amber-400 to-emerald-400",
    auraGradient: "from-amber-500/25 via-orange-400/15 to-amber-400/25",
    glowHex: "rgba(245, 158, 11, 0.4)",
  },
  exhale: {
    labelVi: "Thở ra chậm rãi...",
    labelEn: "EXHALE",
    actionText: "THỞ RA",
    subtext: "Thả lỏng toàn thân • Buông bỏ mọi áp lực & thán khí",
    icon: "💨",
    color: "text-cyan-500 dark:text-cyan-400",
    strokeColor: "#06b6d4",
    bgGradient: "from-cyan-400 via-teal-400 to-blue-500",
    auraGradient: "from-cyan-500/25 via-sky-400/15 to-blue-500/25",
    glowHex: "rgba(6, 182, 212, 0.4)",
  },
  holdOut: {
    labelVi: "Tĩnh lặng nghỉ ngơi...",
    labelEn: "REST",
    actionText: "TĨNH LẶNG",
    subtext: "Thả lỏng trong khoảng không • Đón nhận bình yên",
    icon: "🧘",
    color: "text-purple-500 dark:text-purple-400",
    strokeColor: "#8b5cf6",
    bgGradient: "from-purple-400 via-indigo-400 to-teal-400",
    auraGradient: "from-purple-500/25 via-indigo-400/15 to-teal-400/25",
    glowHex: "rgba(139, 92, 246, 0.4)",
  },
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function BreathworkSection() {
  const [selectedPattern, setSelectedPattern] = useState<BreathPattern>(BREATH_PATTERNS[0]);
  const [isActive, setIsActive] = useState(false);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [soundChimeEnabled, setSoundChimeEnabled] = useState(true);

  // High-precision clock state
  const [elapsedCycleMs, setElapsedCycleMs] = useState(0);

  const lastPhaseRef = useRef<PhaseType | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Auto scroll to selected pattern chip when changed
  useEffect(() => {
    const el = chipRefs.current[selectedPattern.id];
    if (el) {
      el.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [selectedPattern.id]);

  // Total cycle duration in ms
  const totalCycleMs = useMemo(() => {
    return (
      (selectedPattern.inhaleSec +
        selectedPattern.holdInSec +
        selectedPattern.exhaleSec +
        selectedPattern.holdOutSec) *
      1000
    );
  }, [selectedPattern]);

  // Phase Boundaries in ms
  const phaseThresholds = useMemo(() => {
    const inhaleEnd = selectedPattern.inhaleSec * 1000;
    const holdInEnd = inhaleEnd + selectedPattern.holdInSec * 1000;
    const exhaleEnd = holdInEnd + selectedPattern.exhaleSec * 1000;
    const holdOutEnd = exhaleEnd + selectedPattern.holdOutSec * 1000;

    return {
      inhaleEnd,
      holdInEnd,
      exhaleEnd,
      holdOutEnd,
    };
  }, [selectedPattern]);

  // Active phases sequence for current pattern
  const activePhases = useMemo(() => {
    const list: { key: PhaseType; name: string; sec: number; icon: string; pct: number }[] = [];
    const totalSec = totalCycleMs / 1000;
    if (selectedPattern.inhaleSec > 0)
      list.push({ key: "inhale", name: "Hít Vào", sec: selectedPattern.inhaleSec, icon: "🌬️", pct: selectedPattern.inhaleSec / totalSec });
    if (selectedPattern.holdInSec > 0)
      list.push({ key: "holdIn", name: "Nín Giữ", sec: selectedPattern.holdInSec, icon: "⏸️", pct: selectedPattern.holdInSec / totalSec });
    if (selectedPattern.exhaleSec > 0)
      list.push({ key: "exhale", name: "Thở Ra", sec: selectedPattern.exhaleSec, icon: "💨", pct: selectedPattern.exhaleSec / totalSec });
    if (selectedPattern.holdOutSec > 0)
      list.push({ key: "holdOut", name: "Tĩnh Lặng", sec: selectedPattern.holdOutSec, icon: "🧘", pct: selectedPattern.holdOutSec / totalSec });
    return list;
  }, [selectedPattern, totalCycleMs]);

  // Compute current Phase, Progress, and Seconds Left seamlessly
  const { currentPhase, secondsLeft, orbScale } = useMemo(() => {
    const { inhaleEnd, holdInEnd, exhaleEnd, holdOutEnd } = phaseThresholds;
    const ms = Math.min(elapsedCycleMs, totalCycleMs);

    let phase: PhaseType = "inhale";
    let progress = 0;
    let secLeft = 1;
    let scale = 1;

    if (ms < inhaleEnd) {
      phase = "inhale";
      const dur = inhaleEnd;
      progress = dur > 0 ? ms / dur : 0;
      secLeft = Math.max(1, Math.ceil((dur - ms) / 1000));
      // Inhale: smoothly inflate from 0.72 to 1.30
      scale = 0.72 + 0.58 * easeInOutCubic(progress);
    } else if (ms < holdInEnd) {
      phase = "holdIn";
      const start = inhaleEnd;
      const dur = holdInEnd - start;
      progress = dur > 0 ? (ms - start) / dur : 0;
      secLeft = Math.max(1, Math.ceil((holdInEnd - ms) / 1000));
      // Hold In: maintain peak fullness with gentle soothing heartbeat shimmer
      scale = 1.30 + 0.015 * Math.sin(progress * Math.PI * 4);
    } else if (ms < exhaleEnd) {
      phase = "exhale";
      const start = holdInEnd;
      const dur = exhaleEnd - start;
      progress = dur > 0 ? (ms - start) / dur : 0;
      secLeft = Math.max(1, Math.ceil((exhaleEnd - ms) / 1000));
      // Exhale: smoothly deflate from 1.30 down to 0.72
      scale = 1.30 - 0.58 * easeInOutCubic(progress);
    } else {
      phase = "holdOut";
      const start = exhaleEnd;
      const dur = holdOutEnd - start;
      progress = dur > 0 ? (ms - start) / dur : 0;
      secLeft = Math.max(1, Math.ceil((holdOutEnd - ms) / 1000));
      // Hold Out: rest in calm compact stillness
      scale = 0.72;
    }

    return {
      currentPhase: phase,
      phaseProgress: Math.min(1, Math.max(0, progress)),
      secondsLeft: secLeft,
      orbScale: scale,
    };
  }, [elapsedCycleMs, phaseThresholds, totalCycleMs]);

  // Handle phase audio chime
  useEffect(() => {
    if (!isActive) return;
    if (lastPhaseRef.current !== currentPhase) {
      lastPhaseRef.current = currentPhase;
      if (soundChimeEnabled) {
        ambientAudioEngine.playPhaseChime();
      }
    }
  }, [currentPhase, isActive, soundChimeEnabled]);

  // 60FPS High-Precision Animation Loop
  const loop = useCallback(
    (now: number) => {
      if (!lastTimeRef.current) {
        lastTimeRef.current = now;
      }
      const delta = now - lastTimeRef.current;
      lastTimeRef.current = now;

      setElapsedCycleMs((prev) => {
        const next = prev + delta;
        if (next >= totalCycleMs) {
          // Completed 1 full cycle
          setCompletedCycles((c) => {
            const nextCycle = c + 1;
            if (nextCycle >= selectedPattern.totalCycles) {
              setIsActive(false);
              setIsCompleted(true);
              return selectedPattern.totalCycles;
            }
            return nextCycle;
          });
          return next % totalCycleMs;
        }
        return next;
      });

      if (isActive && !isCompleted) {
        animFrameRef.current = requestAnimationFrame(loop);
      }
    },
    [isActive, isCompleted, selectedPattern.totalCycles, totalCycleMs]
  );

  useEffect(() => {
    if (isActive && !isCompleted) {
      lastTimeRef.current = performance.now();
      animFrameRef.current = requestAnimationFrame(loop);
    } else {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      lastTimeRef.current = null;
    }

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isActive, isCompleted, loop]);

  // Reset when pattern changes
  useEffect(() => {
    setIsActive(false);
    setIsCompleted(false);
    setCompletedCycles(0);
    setElapsedCycleMs(0);
    lastPhaseRef.current = null;
  }, [selectedPattern]);

  const handleToggleStart = () => {
    if (isCompleted) {
      setIsCompleted(false);
      setCompletedCycles(0);
      setElapsedCycleMs(0);
      lastPhaseRef.current = null;
      setIsActive(true);
    } else {
      setIsActive(!isActive);
    }
  };

  const handleReset = () => {
    setIsActive(false);
    setIsCompleted(false);
    setCompletedCycles(0);
    setElapsedCycleMs(0);
    lastPhaseRef.current = null;
  };

  const currentCfg = PHASE_CONFIG[currentPhase];

  // Circle Geometry
  const radius = 100;
  const circumference = 2 * Math.PI * radius;
  const cycleFraction = totalCycleMs > 0 ? elapsedCycleMs / totalCycleMs : 0;
  const cycleAngleDeg = cycleFraction * 360;

  // Position of glowing pointer on 360° circle (starts at top 12 o'clock = -90deg)
  const pointerRad = ((cycleAngleDeg - 90) * Math.PI) / 180;
  const pointerX = 140 + radius * Math.cos(pointerRad);
  const pointerY = 140 + radius * Math.sin(pointerRad);

  return (
    <div className="flex flex-col h-full gap-2 sm:gap-2.5 select-none overflow-hidden">
      {/* Pattern Selector Chips Header */}
      <div className="shrink-0 rounded-2xl sm:rounded-full border border-border/40 glass-surface p-1.5 sm:p-2 px-2 sm:px-3 flex items-center justify-between gap-2 backdrop-blur-2xl shadow-2xs">
        
        {/* FIXED Left Tag "Bài Thở" — Never scrolls away */}
        <div className="shrink-0 flex items-center gap-1.5 pl-1.5 pr-2.5 sm:pr-3 py-1 border-r border-border/40 text-foreground font-bold text-[10px] sm:text-xs uppercase tracking-wider select-none">
          <SparklesIcon className="size-3.5 text-emerald-500 animate-pulse" />
          <span>Bài Thở</span>
        </div>

        {/* Scrollable Chips Container — Automatically scrolls to selected item */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none flex-1 py-0.5 scroll-smooth min-w-0">
          {BREATH_PATTERNS.map((p) => {
            const selected = selectedPattern.id === p.id;
            return (
              <button
                key={p.id}
                ref={(el) => {
                  chipRefs.current[p.id] = el;
                }}
                type="button"
                onClick={() => {
                  setSelectedPattern(p);
                }}
                className={cn(
                  "flex items-center gap-1.5 shrink-0 rounded-xl sm:rounded-full border px-2.5 py-1 sm:px-3.5 sm:py-1.5 transition-all duration-300 cursor-pointer touch-manipulation",
                  selected
                    ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shadow-xs font-bold ring-1 ring-emerald-500/40"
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
            "p-1.5 sm:p-2 rounded-full border transition-all duration-200 shrink-0 cursor-pointer",
            soundChimeEnabled
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-background/40 border-border/30 text-muted-foreground"
          )}
          title={soundChimeEnabled ? "Đang bật chuông báo nhịp thở" : "Đang tắt chuông báo nhịp thở"}
        >
          {soundChimeEnabled ? <Volume2Icon className="size-3.5 sm:size-4" /> : <VolumeXIcon className="size-3.5 sm:size-4" />}
        </button>
      </div>

      {/* Main Breathing Stage Card */}
      <div className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-emerald-500/20 glass-surface bg-card/25 shadow-xs backdrop-blur-xl flex flex-col justify-between p-3 sm:p-5 relative overflow-hidden">
        
        {/* Top Status & Phase Step Timeline */}
        <div className="flex flex-col items-center shrink-0 gap-2 text-center w-full z-10">
          
          {/* Cycle Counter Badge */}
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "px-3.5 py-1 rounded-full text-[10px] sm:text-xs font-semibold tracking-wide flex items-center gap-1.5 border transition-all duration-500",
                isCompleted
                  ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300 shadow-sm"
                  : "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-mono"
              )}
            >
              <HeartPulseIcon className="size-3 text-rose-500 animate-pulse" />
              {isCompleted
                ? `✨ Hoàn thành ${selectedPattern.totalCycles}/${selectedPattern.totalCycles} vòng thở`
                : `Vòng Thở: ${Math.min(completedCycles + 1, selectedPattern.totalCycles)} / ${selectedPattern.totalCycles}`}
            </span>
          </div>

          {/* Continuous Phase Flow Bar */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap max-w-full">
            {activePhases.map((p, idx) => {
              const isCurrent = currentPhase === p.key && isActive && !isCompleted;
              const isPassed = !isCompleted && isActive && activePhases.findIndex((x) => x.key === currentPhase) > idx;

              return (
                <div
                  key={p.key}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-mono transition-all duration-300 border",
                    isCurrent
                      ? "border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 font-bold shadow-xs ring-1 ring-emerald-500/40 scale-105"
                      : isPassed
                      ? "border-border/30 bg-muted/40 text-muted-foreground opacity-60"
                      : "border-border/30 bg-background/30 text-muted-foreground"
                  )}
                >
                  <span className="text-xs">{p.icon}</span>
                  <span className="font-sans font-medium">{p.name}</span>
                  <span className="font-bold opacity-80">({p.sec}s)</span>
                </div>
              );
            })}
          </div>

          {/* Main Phase Instruction Banner */}
          <AnimatePresence mode="wait">
            <motion.div
              key={isCompleted ? "done" : currentPhase}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-center mt-0.5"
            >
              {isCompleted ? (
                <div className="space-y-1">
                  <h3 className="text-lg sm:text-2xl font-bold text-foreground flex items-center justify-center gap-2">
                    <CheckCircle2Icon className="size-5 text-emerald-500" />
                    Bài tập hoàn tất — Cơ thể & tâm trí đã thả lỏng 🌱
                  </h3>
                  <p className="text-xs text-muted-foreground">Nhấn "Bắt đầu lại" nếu bạn muốn duy trì thêm trạng thái định tâm.</p>
                </div>
              ) : (
                <>
                  <h3 className="text-xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2">
                    <span>{currentCfg.icon}</span>
                    <span>{currentCfg.labelVi}</span>
                  </h3>
                  <p className="text-[10px] sm:text-xs text-muted-foreground font-medium tracking-wide mt-0.5">
                    {currentCfg.subtext}
                  </p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Center Visual 360° Circular Breathing Arena */}
        <div className="flex-1 min-h-0 flex items-center justify-center py-2 sm:py-4 relative overflow-visible">
          
          <div className="relative size-64 sm:size-80 flex items-center justify-center overflow-visible">
            
            {/* Generous ViewBox SVG Track (280x280 centered at 140,140 with radius 100) — Absolutely NO clipping */}
            <svg
              className="absolute -inset-4 sm:-inset-6 size-[calc(100%+2rem)] sm:size-[calc(100%+3rem)] pointer-events-none overflow-visible"
              viewBox="0 0 280 280"
            >
              <defs>
                {/* Generous 300% filter box prevents any bounding box clipping */}
                <filter id="softGlowFilter" x="-100%" y="-100%" width="300%" height="300%">
                  <feGaussianBlur stdDeviation="5" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Background Circular Track — Soft, subtle and non-intrusive */}
              <circle
                cx="140"
                cy="140"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                className="text-foreground/15 dark:text-white/10"
              />

              {/* 4-Sector Phase Arc Divider Ticks */}
              {(() => {
                let accumulatedPct = 0;
                return activePhases.map((p) => {
                  const startPct = accumulatedPct;
                  accumulatedPct += p.pct;
                  const phaseAngleStart = startPct * 360 - 90;
                  const rad = (phaseAngleStart * Math.PI) / 180;
                  const tickX1 = 140 + (radius - 7) * Math.cos(rad);
                  const tickY1 = 140 + (radius - 7) * Math.sin(rad);
                  const tickX2 = 140 + (radius + 7) * Math.cos(rad);
                  const tickY2 = 140 + (radius + 7) * Math.sin(rad);

                  return (
                    <g key={p.key}>
                      <line
                        x1={tickX1}
                        y1={tickY1}
                        x2={tickX2}
                        y2={tickY2}
                        stroke="currentColor"
                        strokeWidth="2"
                        className="text-foreground/40 dark:text-white/30"
                      />
                    </g>
                  );
                });
              })()}

              {/* Seamless Continuous 360° Progress Arc with unclipped soft glow */}
              {isActive && !isCompleted && (
                <circle
                  cx="140"
                  cy="140"
                  r={radius}
                  fill="none"
                  stroke={currentCfg.strokeColor}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - cycleFraction)}
                  transform="rotate(-90 140 140)"
                  filter="url(#softGlowFilter)"
                  className="transition-colors duration-300 opacity-95"
                />
              )}

              {/* Glowing Pointer Cursor Head traveling 360° continuously */}
              {isActive && !isCompleted && (
                <g>
                  {/* Outer luminous halo */}
                  <circle
                    cx={pointerX}
                    cy={pointerY}
                    r="13"
                    fill={currentCfg.strokeColor}
                    opacity="0.25"
                  />
                  {/* Main cursor dot */}
                  <circle
                    cx={pointerX}
                    cy={pointerY}
                    r="6.5"
                    fill={currentCfg.strokeColor}
                  />
                  {/* Inner white bright center */}
                  <circle
                    cx={pointerX}
                    cy={pointerY}
                    r="2.5"
                    fill="#ffffff"
                  />
                </g>
              )}
            </svg>

            {/* Expanding Multi-Layer Ambient Wave Aura — Pure soft gradient without hard borders */}
            <div
              style={{
                transform: `scale(${isActive ? orbScale * 1.26 : 1})`,
                transition: "transform 100ms linear",
              }}
              className={cn(
                "absolute size-44 sm:size-52 rounded-full blur-2xl transition-colors duration-700 pointer-events-none bg-gradient-to-tr",
                currentCfg.auraGradient
              )}
            />

            {/* Core Organic Breathing Orb — Pure borderless gradient with smooth natural glow */}
            <div
              style={{
                transform: `scale(${isActive ? orbScale : 1})`,
                boxShadow: isActive ? `0 0 35px ${currentCfg.glowHex}` : undefined,
                transition: "transform 80ms linear, box-shadow 500ms ease",
              }}
              onClick={handleToggleStart}
              className={cn(
                "relative size-32 sm:size-40 rounded-full bg-gradient-to-tr shadow-xl flex flex-col items-center justify-center text-white transition-colors duration-700 cursor-pointer select-none touch-manipulation",
                currentCfg.bgGradient
              )}
            >
              <div className="flex flex-col items-center justify-center drop-shadow-md text-center">
                {/* Second Countdown Number */}
                <span className="font-black text-4xl sm:text-5xl font-mono tracking-tight text-white drop-shadow-lg leading-none">
                  {secondsLeft}
                </span>

                <span className="text-[9px] sm:text-[10px] uppercase font-black tracking-widest text-white/90 font-mono mt-1">
                  GIÂY
                </span>
                
                <span className="text-[8px] sm:text-[9px] font-mono tracking-wider text-white/90 uppercase mt-0.5 font-extrabold bg-black/25 px-2.5 py-0.5 rounded-full">
                  {currentCfg.actionText}
                </span>
              </div>
            </div>

          </div>
        </div>

        {/* Bottom Action Controls & Instructions */}
        <div className="flex flex-col items-center shrink-0 gap-2 sm:gap-2.5 z-10">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Button
              onClick={handleToggleStart}
              size="sm"
              className={cn(
                "rounded-full px-6 sm:px-8 py-2 font-bold text-xs sm:text-sm shadow-md transition-all duration-300 gap-1.5 cursor-pointer h-9 sm:h-10",
                isActive
                  ? "bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/25"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white hover:scale-[1.02] shadow-emerald-600/25"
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
              className="size-9 sm:size-10 rounded-full border-border/50 hover:bg-muted/60 text-muted-foreground hover:text-foreground cursor-pointer"
              title="Đặt lại nhịp thở"
            >
              <RotateCcwIcon className="size-3.5 sm:size-4" />
            </Button>
          </div>

          <p className="text-[10px] sm:text-[11px] text-muted-foreground/80 italic text-center line-clamp-1 max-w-md">
            {selectedPattern.description}
          </p>
        </div>

      </div>
    </div>
  );
}
