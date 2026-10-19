"use client";

import { type ReactNode } from "react";
import { motion } from "motion/react";
import { useLocation } from "@tanstack/react-router";

interface AnimatedContentProps {
  children: ReactNode;
  distance?: number;
  direction?: "vertical" | "horizontal";
  reverse?: boolean;
  initialOpacity?: number;
  animateOpacity?: boolean;
  scale?: number;
  delay?: number;
  duration?: number;
  className?: string;
  /** Override the remount key (defaults to pathname). Pass a stable value to
   * keep children mounted across shallow URL changes (e.g. /chat ↔ /chat/[id]). */
  transitionKey?: string;
}

/**
 * Ultra-Optimized Reactbits AnimatedContent Component.
 * Hardware-accelerated (will-change + transform-gpu) 120fps page entrance transition.
 * motion.div is hydration-safe — no mounted guard needed.
 */
export function AnimatedContent({
  children,
  distance = 8,
  direction = "vertical",
  reverse = false,
  initialOpacity = 0,
  animateOpacity = true,
  scale = 1,
  delay = 0,
  duration = 0.18,
  className = "",
  transitionKey,
}: AnimatedContentProps) {
  const location = useLocation();
  const pathname = location.pathname;
  const searchParams = new URLSearchParams(location.searchStr);
  const tab = searchParams.get("tab") || "";

  // Combine pathname and active sub-tab so switching tabs inside Desk also triggers entrance animation
  const activeKey = transitionKey ?? (tab ? `${pathname}?tab=${tab}` : pathname);

  return (
    <motion.div
      key={activeKey}
      initial={{
        opacity: animateOpacity ? initialOpacity : 1,
        y: direction === "vertical" ? (reverse ? -distance : distance) : 0,
        x: direction === "horizontal" ? (reverse ? -distance : distance) : 0,
        scale,
      }}
      animate={{
        opacity: 1,
        y: 0,
        x: 0,
        scale: 1,
      }}
      transition={{
        duration,
        ease: [0.16, 1, 0.3, 1], // Ultra-fast Apple spring-like ease-out
        delay: delay / 1000,
      }}
      style={{
        willChange: "transform, opacity",
      }}
      className={`transform-gpu ${className}`}
    >
      {children}
    </motion.div>
  );
}
