"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { NewspaperIcon, SparklesIcon, BookOpenIcon } from "lucide-react";
import { welcomeSoundEngine } from "@/lib/audio/welcome-sounds";

type BlogNetflixTransitionProps = {
  onComplete?: () => void;
};

export function BlogNetflixTransition({ onComplete }: BlogNetflixTransitionProps) {
  const [show, setShow] = useState(true);
  const soundPlayedRef = useRef(false);

  useEffect(() => {
    // Play the distinctive Editorial & Intellectual welcome sound
    if (!soundPlayedRef.current) {
      soundPlayedRef.current = true;
      welcomeSoundEngine.playBlogWelcomeSound();
    }

    // Fallback: If browser autoplay policy suspended the AudioContext, unlock on first gesture
    const handleFirstGesture = () => {
      welcomeSoundEngine.playBlogWelcomeSound();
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
          key="blog-netflix-overlay"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black overflow-hidden pointer-events-auto transform-gpu"
        >
          {/* Background Ambient Radial Glow - Red & Gold Warm Tones */}
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: [0.8, 1.4, 1.1], opacity: [0.2, 0.5, 0.3] }}
            transition={{ duration: 1.1, ease: "easeOut" }}
            className="absolute size-[400px] sm:size-[580px] rounded-full bg-[radial-gradient(circle,rgba(244,63,94,0.35)_0%,rgba(245,158,11,0.2)_40%,transparent_70%)] pointer-events-none transform-gpu will-change-[transform,opacity]"
          />

          {/* Netflix-style Lens Flare Scanline */}
          <motion.div
            initial={{ x: "-100%", opacity: 0 }}
            animate={{ x: "100%", opacity: [0, 1, 0] }}
            transition={{ duration: 0.9, ease: "easeInOut", delay: 0.15 }}
            className="absolute top-1/2 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-rose-500 to-transparent shadow-[0_0_18px_#f43f5e] transform-gpu will-change-transform"
          />

          {/* Main Cinematic Logo Zoom */}
          <div className="relative flex flex-col items-center gap-5 z-10 transform-gpu">
            <motion.div
              initial={{ scale: 0.3, opacity: 0, rotate: -15 }}
              animate={{ scale: [0.3, 1.15, 1], opacity: 1, rotate: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="relative size-24 sm:size-28 rounded-3xl bg-gradient-to-tr from-rose-500/20 via-amber-500/20 to-rose-600/30 border border-rose-500/50 flex items-center justify-center shadow-[0_0_40px_rgba(244,63,94,0.4)] backdrop-blur-md transform-gpu will-change-transform"
            >
              <NewspaperIcon className="size-12 sm:size-16 text-rose-400 animate-pulse" />
              <motion.div
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity }}
                className="absolute inset-0 rounded-3xl border-2 border-rose-400/60"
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
                <SparklesIcon className="size-3.5 sm:size-4 text-amber-400 animate-pulse" />
                <span className="font-mono text-[11px] sm:text-xs tracking-[0.25em] uppercase text-rose-400/90 font-bold">
                  WELCOME TO BLOG SPACE
                </span>
                <SparklesIcon className="size-3.5 sm:size-4 text-amber-400 animate-pulse" />
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-rose-100 to-amber-300 bg-clip-text text-transparent drop-shadow-md">
                Không Gian Bài Viết & Bàn Luận
              </h1>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
