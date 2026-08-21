"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CandlestickChartIcon, SparklesIcon } from "lucide-react";
import { welcomeSoundEngine } from "@/lib/audio/welcome-sounds";

type ChartLabNetflixTransitionProps = {
  onComplete?: () => void;
};

export function ChartLabNetflixTransition({ onComplete }: ChartLabNetflixTransitionProps) {
  const [show, setShow] = useState(true);
  const soundPlayedRef = useRef(false);

  useEffect(() => {
    // Play the distinctive Cyberpunk Fintech Terminal welcome sound
    if (!soundPlayedRef.current) {
      soundPlayedRef.current = true;
      welcomeSoundEngine.playChartLabWelcomeSound();
    }

    // Fallback: If browser autoplay policy suspended the AudioContext, unlock on first gesture
    const handleFirstGesture = () => {
      welcomeSoundEngine.playChartLabWelcomeSound();
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
    };

    window.addEventListener("pointerdown", handleFirstGesture, { once: true });
    window.addEventListener("keydown", handleFirstGesture, { once: true });

    const timer = setTimeout(() => {
      setShow(false);
    }, 1800);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
    };
  }, []);

  return (
    <AnimatePresence
      onExitComplete={() => {
        if (onComplete) onComplete();
      }}
    >
      {show && (
        <motion.div
          key="chart-lab-netflix-overlay"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black overflow-hidden pointer-events-auto transform-gpu"
        >
          {/* Background Ambient Radial Glow - GPU Optimized */}
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: [0.8, 1.4, 1.1], opacity: [0.2, 0.5, 0.3] }}
            transition={{ duration: 1.1, ease: "easeOut" }}
            className="absolute size-[400px] sm:size-[550px] rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.35)_0%,rgba(16,185,129,0.2)_40%,transparent_70%)] pointer-events-none transform-gpu will-change-[transform,opacity]"
          />

          {/* Netflix-style Lens Flare Scanline */}
          <motion.div
            initial={{ x: "-100%", opacity: 0 }}
            animate={{ x: "100%", opacity: [0, 1, 0] }}
            transition={{ duration: 0.9, ease: "easeInOut", delay: 0.15 }}
            className="absolute top-1/2 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_15px_#06b6d4] transform-gpu will-change-transform"
          />

          {/* Main Cinematic Logo Zoom */}
          <div className="relative flex flex-col items-center gap-5 z-10 transform-gpu">
            <motion.div
              initial={{ scale: 0.3, opacity: 0, rotate: -20 }}
              animate={{ scale: [0.3, 1.15, 1], opacity: 1, rotate: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="relative size-24 sm:size-28 rounded-3xl bg-gradient-to-tr from-emerald-500/20 via-cyan-400/20 to-blue-600/30 border border-cyan-500/50 flex items-center justify-center shadow-[0_0_35px_rgba(6,182,212,0.35)] backdrop-blur-md transform-gpu will-change-transform"
            >
              <CandlestickChartIcon className="size-12 sm:size-16 text-cyan-400" />
              <motion.div
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity }}
                className="absolute inset-0 rounded-3xl border-2 border-cyan-400/60"
              />
            </motion.div>

            {/* Title Fade-in */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.25 }}
              className="flex flex-col items-center text-center gap-1.5 px-4"
            >
              <div className="flex items-center gap-2">
                <SparklesIcon className="size-3.5 sm:size-4 text-cyan-400 animate-pulse" />
                <span className="font-mono text-[11px] sm:text-xs tracking-[0.25em] uppercase text-cyan-400/90 font-bold">
                  WELCOME TO CHART LAB
                </span>
                <SparklesIcon className="size-3.5 sm:size-4 text-cyan-400 animate-pulse" />
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-100 to-emerald-400 bg-clip-text text-transparent drop-shadow-md">
                Hệ Thống Phân Tích & Giao Dịch
              </h1>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
