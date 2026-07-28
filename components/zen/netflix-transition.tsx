"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Flower2Icon, SparklesIcon } from "lucide-react";

type NetflixTransitionProps = {
  onComplete?: () => void;
};

export function NetflixTransition({ onComplete }: NetflixTransitionProps) {
  const [show, setShow] = useState(true);

  useEffect(() => {
    // Play Web Audio Zen Intro Chime safely on client
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(220, ctx.currentTime); // A3
        osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 1.2); // A4 harmonic

        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.5);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.6);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 1.6);
      }
    } catch {
      /* ignore audio error */
    }

    const timer = setTimeout(() => {
      setShow(false);
    }, 1800);

    return () => clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence
      onExitComplete={() => {
        if (onComplete) onComplete();
      }}
    >
      {show && (
        <motion.div
          key="netflix-overlay"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05, filter: "blur(10px)" }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/95 backdrop-blur-3xl overflow-hidden pointer-events-auto"
        >
          {/* Background Ambient Radial Glow */}
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: [0.8, 1.8, 1.2], opacity: [0.2, 0.6, 0.4] }}
            transition={{ duration: 1.8, ease: "easeInOut" }}
            className="absolute size-[500px] rounded-full bg-gradient-to-r from-emerald-600/40 via-teal-500/30 to-indigo-600/40 blur-[100px] pointer-events-none"
          />

          {/* Netflix-style Lens Flare Scanline */}
          <motion.div
            initial={{ x: "-100%", opacity: 0 }}
            animate={{ x: "100%", opacity: [0, 1, 0] }}
            transition={{ duration: 1.4, ease: "easeInOut", delay: 0.2 }}
            className="absolute top-1/2 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_20px_#10b981]"
          />

          {/* Main Cinematic Logo Zoom */}
          <div className="relative flex flex-col items-center gap-6 z-10">
            <motion.div
              initial={{ scale: 0.2, opacity: 0, rotate: -30 }}
              animate={{ scale: [0.2, 1.25, 1], opacity: 1, rotate: 0 }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative size-28 rounded-3xl bg-gradient-to-tr from-emerald-500/20 via-teal-400/20 to-emerald-600/30 border border-emerald-500/50 flex items-center justify-center shadow-[0_0_50px_rgba(16,185,129,0.4)] backdrop-blur-xl"
            >
              <Flower2Icon className="size-16 text-emerald-400 animate-spin-slow" />
              <motion.div
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="absolute inset-0 rounded-3xl border-2 border-emerald-400/60"
              />
            </motion.div>

            {/* Title Fade-in */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="flex flex-col items-center text-center gap-1.5"
            >
              <div className="flex items-center gap-2">
                <SparklesIcon className="size-4 text-emerald-400 animate-pulse" />
                <span className="font-mono text-xs tracking-[0.3em] uppercase text-emerald-400/90 font-bold">
                  WELCOME TO ZEN SANCTUARY
                </span>
                <SparklesIcon className="size-4 text-emerald-400 animate-pulse" />
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-emerald-100 to-emerald-400 bg-clip-text text-transparent drop-shadow-md">
                Không Gian Thư Giãn Trader
              </h1>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
