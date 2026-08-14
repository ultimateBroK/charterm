"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  SparklesIcon,
  Volume2Icon,
  RotateCcwIcon,
  PlayIcon,
  PauseIcon,
  SlidersIcon,
  CheckIcon,
  AwardIcon,
  Edit3Icon,
  CircleDotIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  mokugyoAudioEngine,
  MOKUGYO_TONES,
  type MokugyoTone,
} from "@/lib/wellness/mokugyo-audio";
import { cn } from "@/lib/utils";

interface FloatingMantra {
  id: number;
  text: string;
  x: number;
  y: number;
}

const MANTRA_PRESETS = [
  { id: "zen", shortLabel: "Bất Biến", slogan: "Tâm Bất Biến Giữa Dòng Đời Vạn Biến" },
  { id: "discipline", shortLabel: "Kỷ Luật", slogan: "Kỷ Luật Là Phẩm Hạnh Tối Cao" },
  { id: "risk", shortLabel: "Rủi Ro", slogan: "Chấp Nhận Rủi Ro Tuyệt Đối" },
  { id: "peace", shortLabel: "An Lạc", slogan: "Thân Tâm An Lạc, Vạn Sự Tùy Duyên" },
  { id: "merit", shortLabel: "Công Đức", slogan: "Công Đức +1, Phúc Điền Tăng Trưởng" },
  { id: "om", shortLabel: "Lục Tự", slogan: "Om Mani Padme Hum" },
  { id: "namo", shortLabel: "Niệm Phật", slogan: "Nam Mô A Di Đà Phật" },
];

const BEAD_GOALS = [
  { val: 21, label: "21 Hạt (Tiểu Tràng)" },
  { val: 54, label: "54 Hạt (Trung Tràng)" },
  { val: 108, label: "108 Hạt (Bồ Đề Viên Mãn)" },
  { val: 0, label: "Vô Lượng (Tự Do)" },
];

interface WoodenFishProps {
  onStrike?: () => void;
  compact?: boolean;
  className?: string;
}

export function WoodenFishModal({ onStrike, compact = false, className }: WoodenFishProps) {
  const [strikeCount, setStrikeCount] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    try {
      return parseInt(localStorage.getItem("mokugyo_strike_count") || "0", 10) || 0;
    } catch {
      return 0;
    }
  });

  const [sessionCount, setSessionCount] = useState<number>(0);
  const [targetGoal, setTargetGoal] = useState<number>(108);
  const [showGoalCelebration, setShowGoalCelebration] = useState(false);

  const [isStriking, setIsStriking] = useState(false);
  const [floatingMantras, setFloatingMantras] = useState<FloatingMantra[]>([]);
  const [activeMantra, setActiveMantra] = useState<string>("Tâm Bất Biến Giữa Dòng Đời Vạn Biến");
  const [customMantraInput, setCustomMantraInput] = useState<string>("");
  const [isEditingMantra, setIsEditingMantra] = useState(false);

  const [selectedTone, setSelectedTone] = useState<MokugyoTone>("zen");
  const [volume, setVolume] = useState(0.85);
  const [isAutoChanting, setIsAutoChanting] = useState(false);
  const [autoInterval, setAutoInterval] = useState<number>(1200);
  const [showSettings, setShowSettings] = useState(false);

  const mantraIdRef = useRef(1);

  // References to eliminate any stale closures in auto/manual strikes
  const activeMantraRef = useRef(activeMantra);
  useEffect(() => {
    activeMantraRef.current = activeMantra;
  }, [activeMantra]);

  const targetGoalRef = useRef(targetGoal);
  useEffect(() => {
    targetGoalRef.current = targetGoal;
  }, [targetGoal]);

  const compactRef = useRef(compact);
  useEffect(() => {
    compactRef.current = compact;
  }, [compact]);

  const onStrikeRef = useRef(onStrike);
  useEffect(() => {
    onStrikeRef.current = onStrike;
  }, [onStrike]);

  const selectedToneRef = useRef(selectedTone);
  useEffect(() => {
    selectedToneRef.current = selectedTone;
  }, [selectedTone]);

  // Auto-dismiss celebration toast after 3.6 seconds
  useEffect(() => {
    if (showGoalCelebration) {
      const timer = setTimeout(() => {
        setShowGoalCelebration(false);
      }, 3600);
      return () => clearTimeout(timer);
    }
  }, [showGoalCelebration]);

  // Sync count with localStorage
  useEffect(() => {
    try {
      localStorage.setItem("mokugyo_strike_count", strikeCount.toString());
    } catch {
      // ignore
    }
  }, [strikeCount]);

  useEffect(() => {
    mokugyoAudioEngine.setTone(selectedTone);
  }, [selectedTone]);

  useEffect(() => {
    mokugyoAudioEngine.setVolume(volume);
  }, [volume]);

  // Trigger visual UI reaction (always reads latest ref values)
  const triggerUIStrike = useCallback(() => {
    setIsStriking(true);
    setTimeout(() => setIsStriking(false), 140);

    setStrikeCount((prev) => prev + 1);
    setSessionCount((prev) => {
      const next = prev + 1;
      const currentGoal = targetGoalRef.current;
      if (currentGoal > 0 && next % currentGoal === 0) {
        mokugyoAudioEngine.playCelebrationBell();
        setShowGoalCelebration(true);
      }
      return next;
    });

    const newMantra: FloatingMantra = {
      id: mantraIdRef.current++,
      text: activeMantraRef.current,
      x: (Math.random() - 0.5) * (compactRef.current ? 35 : 50),
      y: (Math.random() - 0.5) * 20,
    };
    setFloatingMantras((prev) => [...prev.slice(-8), newMantra]);

    if (typeof navigator !== "undefined" && navigator.vibrate) {
      try {
        navigator.vibrate(18);
      } catch {
        /* ignore */
      }
    }

    if (onStrikeRef.current) onStrikeRef.current();
  }, []);

  // Manual single strike
  const handleStrike = useCallback(() => {
    mokugyoAudioEngine.strike(selectedToneRef.current);
    triggerUIStrike();
  }, [triggerUIStrike]);

  // Keyboard Spacebar listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        handleStrike();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleStrike]);

  const startChantWithInterval = useCallback((intervalMs: number) => {
    mokugyoAudioEngine.startAutoChant(intervalMs, () => {
      triggerUIStrike();
    });
  }, [triggerUIStrike]);

  // Auto Chant Handler
  const toggleAutoChant = () => {
    if (isAutoChanting) {
      mokugyoAudioEngine.stopAutoChant();
      setIsAutoChanting(false);
    } else {
      setIsAutoChanting(true);
      startChantWithInterval(autoInterval);
    }
  };

  useEffect(() => {
    return () => {
      mokugyoAudioEngine.stopAutoChant();
    };
  }, []);

  const resetCount = () => {
    setStrikeCount(0);
    setSessionCount(0);
    try {
      localStorage.setItem("mokugyo_strike_count", "0");
    } catch {
      // ignore
    }
  };

  const handleSaveCustomMantra = (e: React.FormEvent) => {
    e.preventDefault();
    if (customMantraInput.trim()) {
      const text = customMantraInput.trim();
      setActiveMantra(text);
      activeMantraRef.current = text;
      setIsEditingMantra(false);
    }
  };

  // Mala Bead Loop Calculations
  const completedRounds = targetGoal > 0 ? Math.floor(sessionCount / targetGoal) : 0;
  const currentBeadInRound =
    targetGoal > 0
      ? sessionCount === 0
        ? 0
        : sessionCount % targetGoal === 0
        ? targetGoal
        : sessionCount % targetGoal
      : sessionCount;

  const currentRoundNumber =
    targetGoal > 0
      ? sessionCount === 0
        ? 1
        : sessionCount % targetGoal === 0
        ? completedRounds
        : completedRounds + 1
      : 1;

  const progressPercent =
    targetGoal > 0
      ? Math.min(100, Math.round((currentBeadInRound / targetGoal) * 100))
      : 100;

  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-3xl bg-background/92 dark:bg-black/85 border border-amber-500/30 backdrop-blur-2xl shadow-2xl select-none transition-all duration-300",
        compact ? "p-3 gap-2 w-full" : "p-4 sm:p-5 gap-3 w-full max-w-sm",
        className
      )}
    >
      {/* 1. Header Bar */}
      <div className="flex items-center justify-between w-full">
        {!compact ? (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[11px] font-bold">
            <SparklesIcon className="size-3.5" />
            <span>Mõ Gỗ Thiền Tông</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 text-[11px] font-bold text-amber-500">
            <SparklesIcon className="size-3" />
            <span>Mõ Gỗ</span>
          </div>
        )}

        {/* Counter Display & Controls */}
        <div className="flex items-center gap-1.5">
          <div
            className="flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full bg-background/80 dark:bg-zinc-900/90 border border-border/50 shadow-xs"
            title="Số lần gõ mõ tích lũy công đức"
          >
            <span className="text-[10px] font-medium text-muted-foreground leading-none">Công Đức:</span>
            <span className="text-amber-500 font-extrabold text-xs font-mono leading-none">{strikeCount.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={resetCount}
            className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
            title="Đặt lại bộ đếm"
          >
            <RotateCcwIcon className="size-3" />
          </button>
        </div>
      </div>

      {/* 2. Mala Beads Target Progress Bar */}
      {targetGoal > 0 ? (
        <div className="w-full flex flex-col gap-1 px-0.5">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground font-medium">
            <div className="flex items-center gap-1">
              <CircleDotIcon className="size-2.5 text-amber-500" />
              <span>
                {compact ? (
                  <strong className="text-foreground font-mono">{currentBeadInRound}/{targetGoal}</strong>
                ) : (
                  <>Tràng hạt: <strong className="text-foreground font-mono">{currentBeadInRound}</strong> / {targetGoal}</>
                )}
              </span>
              {completedRounds > 0 && (
                <span className="px-1 py-0.1 rounded bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[9px] font-bold">
                  V{currentRoundNumber}
                </span>
              )}
            </div>
            <span className="font-bold text-amber-500 font-mono text-[10px]">{progressPercent}%</span>
          </div>
          <div className="w-full h-1 bg-muted/60 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.15 }}
            />
          </div>
        </div>
      ) : null}

      {/* 3. Floating Mantra Banner (Full view only) */}
      {!compact && (
        <div className="w-full flex items-center justify-between gap-1.5 px-3 py-1.5 rounded-2xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/20 text-center text-xs text-amber-700 dark:text-amber-300 font-medium">
          <span className="line-clamp-1 italic text-[11px] flex-1">
            &ldquo;{activeMantra}&rdquo;
          </span>
          <button
            type="button"
            onClick={() => setIsEditingMantra(true)}
            className="p-1 rounded-md hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 transition-colors cursor-pointer shrink-0"
            title="Đổi lời nguyện / tâm ngôn"
          >
            <Edit3Icon className="size-3" />
          </button>
        </div>
      )}

      {/* 4. Main Traditional Temple Mokugyo */}
      <div className="relative flex flex-col items-center justify-center my-0.5 w-full">
        {/* Floating Mantras Animation */}
        <div className="absolute -top-7 inset-x-0 h-16 pointer-events-none flex items-center justify-center overflow-visible z-30">
          <AnimatePresence>
            {floatingMantras.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 1, y: 10, scale: 0.8, x: m.x }}
                animate={{ opacity: 0, y: -42, scale: 1.05 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.0, ease: "easeOut" }}
                className={cn(
                  "absolute text-amber-500 dark:text-amber-400 font-extrabold drop-shadow-lg whitespace-nowrap pointer-events-none",
                  compact ? "text-[11px]" : "text-xs sm:text-sm"
                )}
              >
                {m.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Resonance Glow */}
        <div
          className={cn(
            "absolute inset-0 rounded-full blur-2xl transition-all duration-300 pointer-events-none",
            isStriking
              ? "bg-amber-400/45 dark:bg-amber-500/40 scale-120 opacity-100"
              : isAutoChanting
              ? "bg-amber-500/20 scale-105 opacity-80 animate-pulse"
              : "bg-transparent opacity-0"
          )}
        />

        {/* Animated Authentic Temple Mallet (Dùi Gõ Mõ Chùa Cổ Truyền) */}
        <motion.div
          className={cn(
            "absolute z-20 pointer-events-none origin-bottom-right",
            compact ? "right-1 -top-6" : "right-2 -top-8"
          )}
          animate={
            isStriking
              ? { rotate: [-18, 16, -18], scale: [1, 1.06, 1], y: [0, 10, 0], x: [0, -6, 0] }
              : { rotate: -18, y: 0, x: 0 }
          }
          transition={{ duration: 0.14, ease: "easeInOut" }}
        >
          <svg
            width={compact ? "54" : "72"}
            height={compact ? "74" : "98"}
            viewBox="0 0 80 110"
            fill="none"
            className="drop-shadow-2xl overflow-visible"
          >
            <defs>
              {/* Turned Hardwood Handle Gradient */}
              <linearGradient id="malletWoodShaft" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#451a03" />
                <stop offset="25%" stopColor="#78350f" />
                <stop offset="50%" stopColor="#b45309" />
                <stop offset="75%" stopColor="#78350f" />
                <stop offset="100%" stopColor="#270c02" />
              </linearGradient>

              {/* Brass/Gold Ring Collar */}
              <linearGradient id="malletBrassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ca8a04" />
                <stop offset="50%" stopColor="#fef08a" />
                <stop offset="100%" stopColor="#a16207" />
              </linearGradient>

              {/* Crimson Imperial Brocade Silk Head */}
              <radialGradient id="malletSilkHead" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fca5a5" />
                <stop offset="15%" stopColor="#f87171" />
                <stop offset="45%" stopColor="#dc2626" />
                <stop offset="75%" stopColor="#991b1b" />
                <stop offset="95%" stopColor="#7f1d1d" />
                <stop offset="100%" stopColor="#450a0a" />
              </radialGradient>

              {/* Soft Drop Shadow for Head Depth */}
              <filter id="malletHeadShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="1" dy="2" stdDeviation="2" floodColor="#000" floodOpacity="0.4" />
              </filter>
            </defs>

            {/* 1. Turned Hardwood Shaft & Grip */}
            <g id="mallet-shaft">
              {/* Main Handle Shaft */}
              <path
                d="M 28 36 L 68 98 C 70 101, 74 100, 75 97 L 76 95 C 77 92, 75 88, 72 85 L 34 28 Z"
                fill="url(#malletWoodShaft)"
                stroke="#290c01"
                strokeWidth="1.2"
              />

              {/* Specular Highlight Streak on Shaft */}
              <path
                d="M 31 34 L 70 94"
                stroke="rgba(254, 240, 138, 0.45)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />

              {/* Pommel Knob at the bottom end */}
              <circle cx="73" cy="97" r="4.5" fill="url(#malletBrassGrad)" stroke="#713f12" strokeWidth="1" />
              <circle cx="73" cy="97" r="2.2" fill="#78350f" />

              {/* Turned Decorative Brass Rings near bottom */}
              <path d="M 64 86 L 69 94" stroke="url(#malletBrassGrad)" strokeWidth="2.2" strokeLinecap="round" />

              {/* Brass Ferrule Collar at the head joint */}
              <path
                d="M 26 31 L 34 43"
                stroke="url(#malletBrassGrad)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </g>

            {/* 2. Authentic Padded Brocade Striker Head (Đầu dùi bọc lụa thêu chỉ vàng) */}
            <g id="mallet-head" filter="url(#malletHeadShadow)">
              {/* Main Egg/Pear-Shaped Brocade Padded Head */}
              <ellipse
                cx="21"
                cy="23"
                rx="15.5"
                ry="14.5"
                transform="rotate(-32 21 23)"
                fill="url(#malletSilkHead)"
                stroke="#5c0d0d"
                strokeWidth="1.4"
              />

              {/* Silk Texture & Crease Highlights */}
              <path
                d="M 12 18 Q 20 10 28 17"
                fill="none"
                stroke="rgba(254, 202, 202, 0.55)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />

              {/* Auspicious Golden Thread Equator Wrap (Dây chỉ vàng thắt đai đầu dùi) */}
              <path
                d="M 10 24 Q 21 33 32 22"
                fill="none"
                stroke="url(#malletBrassGrad)"
                strokeWidth="1.8"
                strokeDasharray="2.5 1.5"
              />
              <path
                d="M 13 16 Q 24 25 31 15"
                fill="none"
                stroke="url(#malletBrassGrad)"
                strokeWidth="1.4"
                strokeDasharray="2 1.5"
                opacity="0.85"
              />

              {/* Center Golden Tie Knot / Jewel */}
              <circle cx="21" cy="27" r="2.2" fill="#fde047" stroke="#854d0e" strokeWidth="0.8" />
            </g>
          </svg>
        </motion.div>

        {/* Authentic Wooden Fish Button */}
        <motion.button
          type="button"
          onClick={handleStrike}
          animate={isStriking ? { scale: 0.93, y: 3 } : { scale: 1, y: 0 }}
          transition={{ duration: 0.1, type: "spring", stiffness: 450, damping: 25 }}
          className={cn(
            "group relative flex items-center justify-center cursor-pointer touch-manipulation outline-none hover:scale-103",
            compact ? "w-44 sm:w-48 h-38 sm:h-42" : "w-54 sm:w-58 h-46 sm:h-50"
          )}
          title="Nhấp chuột hoặc nhấn Space để gõ mõ"
        >
          <svg
            viewBox="0 0 220 190"
            className="w-full h-full drop-shadow-2xl overflow-visible"
          >
            <defs>
              <radialGradient id="pureWoodGrad" cx="48%" cy="38%" r="64%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="18%" stopColor="#f59e0b" />
                <stop offset="45%" stopColor="#d97706" />
                <stop offset="72%" stopColor="#92400e" />
                <stop offset="90%" stopColor="#78350f" />
                <stop offset="100%" stopColor="#451a03" />
              </radialGradient>

              <linearGradient id="silkCushionGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e11d48" />
                <stop offset="40%" stopColor="#be123c" />
                <stop offset="85%" stopColor="#881337" />
                <stop offset="100%" stopColor="#4c0519" />
              </linearGradient>

              <linearGradient id="goldThreadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#a16207" />
              </linearGradient>

              <linearGradient id="slitDarkness" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1c0a02" />
                <stop offset="100%" stopColor="#050200" />
              </linearGradient>
            </defs>

            {/* 1. Embroidered Octagonal Lotus Brocade Cushion */}
            <g id="silk-cushion" transform="translate(0, 36)">
              <ellipse cx="110" cy="128" rx="96" ry="18" fill="rgba(0, 0, 0, 0.45)" />

              <path
                d="M 28 114 Q 110 144 192 114 Q 212 128 192 138 Q 110 156 28 138 Q 8 128 28 114 Z"
                fill="url(#silkCushionGrad)"
                stroke="#9f1239"
                strokeWidth="1.8"
              />

              <path
                d="M 32 122 Q 110 146 188 122"
                fill="none"
                stroke="url(#goldThreadGrad)"
                strokeWidth="2.5"
                strokeDasharray="4 2"
              />

              <circle cx="28" cy="126" r="4" fill="#facc15" />
              <path d="M 28 128 L 22 144 M 28 128 L 28 146 M 28 128 L 34 144" stroke="#facc15" strokeWidth="1.4" />

              <circle cx="192" cy="126" r="4" fill="#facc15" />
              <path d="M 192 128 L 186 144 M 192 128 L 192 146 M 192 128 L 198 144" stroke="#facc15" strokeWidth="1.4" />
            </g>

            {/* 2. Classical Carved Wooden Temple Block */}
            <g id="pure-mokugyo-instrument">
              <path
                d="M 110 14 C 162 14, 194 48, 194 95 C 194 135, 160 152, 110 152 C 60 152, 26 135, 26 95 C 26 48, 58 14, 110 14 Z"
                fill="url(#pureWoodGrad)"
                stroke="#78350f"
                strokeWidth="2.2"
              />

              <ellipse
                cx="96"
                cy="46"
                rx="44"
                ry="20"
                fill="rgba(254, 240, 138, 0.32)"
                transform="rotate(-15 96 46)"
              />

              <path
                d="M 90 14 C 96 2, 124 2, 130 14 C 124 28, 96 28, 90 14 Z"
                fill="#92400e"
                stroke="#78350f"
                strokeWidth="1.8"
              />
              <circle cx="110" cy="10" r="5" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.2" />

              <g stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.45">
                <path d="M 52 58 Q 78 44 104 58" />
                <path d="M 116 58 Q 142 44 168 58" />
                <path d="M 46 76 Q 78 60 110 76" />
                <path d="M 110 76 Q 142 60 174 76" />
                <path d="M 44 94 Q 78 80 112 94" />
                <path d="M 108 94 Q 142 80 176 94" />
              </g>

              <circle cx="110" cy="80" r="12" fill="none" stroke="url(#goldThreadGrad)" strokeWidth="1.8" opacity="0.85" />
              <path
                d="M 110 68 Q 118 80 110 80 Q 102 80 110 92"
                fill="none"
                stroke="url(#goldThreadGrad)"
                strokeWidth="1.8"
                opacity="0.85"
              />

              <path
                d="M 46 118 Q 110 144 174 118 Q 148 132 110 132 Q 72 132 46 118 Z"
                fill="url(#slitDarkness)"
                stroke="#290c01"
                strokeWidth="2.5"
              />

              {isStriking && (
                <g stroke="#facc15" strokeWidth="2" fill="none" opacity="0.95">
                  <path d="M 68 140 Q 110 158 152 140" />
                  <path d="M 56 148 Q 110 170 164 148" strokeWidth="1.4" opacity="0.7" />
                </g>
              )}
            </g>
          </svg>
        </motion.button>

        {/* Keyboard hint */}
        {!compact && (
          <span className="text-[10px] text-muted-foreground mt-1 font-medium tracking-tight">
            Chạm hoặc nhấn <kbd className="px-1.5 py-0.5 rounded bg-muted text-[9px] font-mono border border-border/50 text-foreground">Space</kbd> để gõ
          </span>
        )}
      </div>

      {/* 5. Control Actions: Auto Chant & Sound Settings */}
      <div className="flex items-center gap-1.5 w-full pt-0.5">
        <Button
          type="button"
          onClick={toggleAutoChant}
          variant={isAutoChanting ? "default" : "outline"}
          size="sm"
          className={cn(
            "flex-1 rounded-full text-xs font-bold gap-1 transition-all cursor-pointer shadow-xs",
            compact ? "h-7 text-[11px]" : "h-8",
            isAutoChanting
              ? "bg-amber-500 hover:bg-amber-600 text-black border-amber-400"
              : "border-border/40 hover:bg-muted/50 text-foreground"
          )}
        >
          {isAutoChanting ? (
            <>
              <PauseIcon className="size-3 fill-current" />
              <span>{compact ? "Dừng" : "Dừng Tự Động"}</span>
            </>
          ) : (
            <>
              <PlayIcon className="size-3 fill-current" />
              <span>{compact ? "Tự Động" : "Gõ Tự Động"}</span>
            </>
          )}
        </Button>

        <Button
          type="button"
          onClick={() => setShowSettings(!showSettings)}
          variant="outline"
          size="sm"
          className={cn(
            "rounded-full px-2.5 text-xs font-semibold gap-1 border-border/40 hover:bg-muted/50 cursor-pointer",
            compact ? "h-7 text-[11px]" : "h-8",
            showSettings && "bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-300"
          )}
          title="Tùy chỉnh nhịp & âm sắc"
        >
          <SlidersIcon className="size-3" />
          {!compact && <span>Tùy Chỉnh</span>}
        </Button>
      </div>

      {/* 6. Settings Drawer (Mantra presets, Tempo, Tones, Volume) */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="w-full flex flex-col gap-2.5 pt-2 border-t border-border/30 overflow-hidden text-left"
          >
            {/* Mantra Selection Presets — All 7 options displayed concisely */}
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Tâm Ngôn (Lời Nguyện):
              </span>
              <div className="flex flex-wrap gap-1">
                {MANTRA_PRESETS.map((p) => {
                  const active = activeMantra === p.slogan;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setActiveMantra(p.slogan);
                        activeMantraRef.current = p.slogan;
                      }}
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[9px] font-semibold border transition-all cursor-pointer",
                        active
                          ? "bg-amber-500 text-black border-amber-400 font-extrabold shadow-2xs"
                          : "bg-background/40 border-border/30 text-muted-foreground hover:text-foreground hover:bg-muted/40"
                      )}
                      title={p.slogan}
                    >
                      {p.shortLabel}
                    </button>
                  );
                })}
              </div>
              {/* Slogan Preview Line */}
              <div className="text-[10px] text-amber-600 dark:text-amber-300 italic line-clamp-1 bg-amber-500/10 rounded-md px-2 py-0.5 mt-0.5 border border-amber-500/20">
                &ldquo;{activeMantra}&rdquo;
              </div>
            </div>

            {/* Bead Goal (Target Mala) */}
            {!compact && (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Mục Tiêu Tràng Hạt:
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {BEAD_GOALS.map((g) => {
                    const active = targetGoal === g.val;
                    return (
                      <button
                        key={g.val}
                        type="button"
                        onClick={() => {
                          setTargetGoal(g.val);
                          targetGoalRef.current = g.val;
                          setSessionCount(0);
                        }}
                        className={cn(
                          "px-2 py-1 rounded-lg text-[10px] font-semibold border text-left transition-all cursor-pointer flex items-center justify-between",
                          active
                            ? "bg-amber-500/20 border-amber-500/40 text-amber-900 dark:text-amber-200 font-bold"
                            : "bg-background/40 border-border/30 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <span>{g.label}</span>
                        {active && <CheckIcon className="size-3 text-amber-500" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tone Selector */}
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Âm Sắc:
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(Object.keys(MOKUGYO_TONES) as MokugyoTone[]).map((key) => {
                  const item = MOKUGYO_TONES[key];
                  const active = selectedTone === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedTone(key);
                        selectedToneRef.current = key;
                        mokugyoAudioEngine.strike(key);
                      }}
                      className={cn(
                        "flex items-center justify-between p-1.5 rounded-lg border text-left transition-all cursor-pointer text-[10px] font-semibold",
                        active
                          ? "bg-amber-500/15 border-amber-500/40 text-amber-900 dark:text-amber-200 font-bold"
                          : "bg-background/40 border-border/30 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span>{item.name.split(" (")[0]}</span>
                      {active && <CheckIcon className="size-3 text-amber-500" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Auto Rhythm Pace */}
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[10px] font-bold text-muted-foreground">Nhịp:</span>
              <div className="flex items-center gap-1">
                {[
                  { label: "0.8s", val: 800 },
                  { label: "1.2s", val: 1200 },
                  { label: "2s", val: 2000 },
                  { label: "4s", val: 4000 },
                ].map((s) => (
                  <button
                    key={s.val}
                    type="button"
                    onClick={() => {
                      setAutoInterval(s.val);
                      if (isAutoChanting) {
                        startChantWithInterval(s.val);
                      }
                    }}
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer",
                      autoInterval === s.val
                        ? "bg-amber-500 text-black border-amber-400 font-extrabold"
                        : "bg-background/50 border-border/30 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-2 pt-0.5">
              <Volume2Icon className="size-3 text-muted-foreground shrink-0" />
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-full h-1 bg-muted rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
              <span className="text-[9px] font-mono text-muted-foreground w-6 text-right">
                {Math.round(volume * 100)}%
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 7. Edit Custom Mantra Dialog Modal */}
      <AnimatePresence>
        {isEditingMantra && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 z-50 p-4 rounded-3xl bg-background/95 dark:bg-black/95 backdrop-blur-xl flex flex-col justify-between border border-amber-500/30"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-foreground">Nhập Lời Nguyện Riêng</h4>
              <button
                type="button"
                onClick={() => setIsEditingMantra(false)}
                className="p-1 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <XIcon className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomMantra} className="flex flex-col gap-3 my-auto">
              <p className="text-[11px] text-muted-foreground">
                Mỗi khi gõ mõ, câu tâm ngôn này sẽ hiện lên giúp định tâm:
              </p>
              <input
                type="text"
                value={customMantraInput}
                onChange={(e) => setCustomMantraInput(e.target.value)}
                placeholder="VD: Tâm An Vạn Sự An..."
                maxLength={60}
                className="w-full px-3 py-2 text-xs rounded-xl bg-muted/60 border border-border/50 text-foreground focus:outline-none focus:border-amber-500"
                autoFocus
              />
              <div className="flex gap-2">
                <Button
                  type="submit"
                  size="sm"
                  className="flex-1 rounded-full bg-amber-500 hover:bg-amber-600 text-black font-bold h-7 text-xs cursor-pointer"
                >
                  Lưu
                </Button>
                <Button
                  type="button"
                  onClick={() => setIsEditingMantra(false)}
                  variant="outline"
                  size="sm"
                  className="rounded-full h-7 text-xs cursor-pointer"
                >
                  Hủy
                </Button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 8. Goal Reached Serene Celebration Toast (Non-blocking Top Placement) */}
      <AnimatePresence>
        {showGoalCelebration && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.92 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="absolute top-2 inset-x-2 z-50 p-2.5 rounded-2xl bg-gradient-to-r from-amber-500/95 via-yellow-400/95 to-amber-500/95 text-black shadow-2xl flex items-center justify-between gap-2 border border-amber-300/40 backdrop-blur-md"
          >
            <div className="flex items-center gap-2">
              <AwardIcon className="size-5 text-black shrink-0 animate-bounce" />
              <div className="flex flex-col">
                <span className="text-[11px] font-black leading-tight">
                  {completedRounds > 1 ? `Viên Mãn Vòng ${completedRounds} (${sessionCount} Hạt)!` : `Viên Mãn ${targetGoal} Hạt Bồ Đề!`}
                </span>
                <span className="text-[9px] font-semibold opacity-85 leading-tight">Tâm trí tĩnh lặng • Phúc điền viên mãn</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGoalCelebration(false)}
              className="p-1 rounded-full hover:bg-black/10 cursor-pointer text-black"
            >
              <XIcon className="size-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
