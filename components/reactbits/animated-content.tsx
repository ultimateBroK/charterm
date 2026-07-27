"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";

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
}

/**
 * Ultra-Optimized Reactbits AnimatedContent Component.
 * Hardware-accelerated (will-change + transform-gpu) 120fps page entrance transition.
 * Hydration-safe: renders clean static container during SSR/hydration.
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
}: AnimatedContentProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      key={pathname}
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
