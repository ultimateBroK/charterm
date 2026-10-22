import { useReducedMotion, type Transition, type Variants } from "motion/react";

/**
 * Institutional Trading UI Motion Tokens & Spring Physics
 * Standardized across modals, tabs, command palette, and micro-interactions.
 */

// 1. Spring Physics Presets
export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 450,
  damping: 32,
  mass: 0.8,
};

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 28,
  mass: 1,
};

export const SPRING_BOUNCY: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 20,
  mass: 0.9,
};

export const EASE_APPLE = [0.16, 1, 0.3, 1] as const;

export const TRANSITION_SMOOTH: Transition = {
  duration: 0.24,
  ease: EASE_APPLE,
};

// 2. Animation Variants
export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.2, ease: "easeOut" },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.15, ease: "easeIn" },
  },
};

export const modalWindowVariants: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.94,
    y: 14,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRING_GENTLE,
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 8,
    transition: { duration: 0.15, ease: "easeIn" },
  },
};

export type DrawerSide = "right" | "left" | "top" | "bottom";

export function drawerVariants(side: DrawerSide = "right"): Variants {
  switch (side) {
    case "right":
      return {
        hidden: { x: "100%", opacity: 0.4 },
        visible: { x: 0, opacity: 1, transition: SPRING_GENTLE },
        exit: { x: "100%", opacity: 0, transition: { duration: 0.2, ease: "easeIn" } },
      };
    case "left":
      return {
        hidden: { x: "-100%", opacity: 0.4 },
        visible: { x: 0, opacity: 1, transition: SPRING_GENTLE },
        exit: { x: "-100%", opacity: 0, transition: { duration: 0.2, ease: "easeIn" } },
      };
    case "top":
      return {
        hidden: { y: "-100%", opacity: 0.4 },
        visible: { y: 0, opacity: 1, transition: SPRING_GENTLE },
        exit: { y: "-100%", opacity: 0, transition: { duration: 0.2, ease: "easeIn" } },
      };
    case "bottom":
      return {
        hidden: { y: "100%", opacity: 0.4 },
        visible: { y: 0, opacity: 1, transition: SPRING_GENTLE },
        exit: { y: "100%", opacity: 0, transition: { duration: 0.2, ease: "easeIn" } },
      };
  }
}

export const floatingHubVariants: Variants = {
  closed: {
    opacity: 0,
    scale: 0.88,
    y: 20,
    originX: 1,
    originY: 1,
    transition: { duration: 0.18, ease: "easeIn" },
  },
  open: {
    opacity: 1,
    scale: 1,
    y: 0,
    originX: 1,
    originY: 1,
    transition: SPRING_BOUNCY,
  },
};

export const staggerListVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.025,
      delayChildren: 0.01,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: SPRING_SNAPPY,
  },
};

/**
 * Hook to adapt animations when prefers-reduced-motion is active.
 * Switches movement/scale transforms to simple opacity fades.
 */
export function useMotionSafe() {
  const shouldReduceMotion = useReducedMotion();

  const getSafeVariants = (standardVariants: Variants, fadeOnlyFallback?: Variants): Variants => {
    if (!shouldReduceMotion) return standardVariants;
    return (
      fadeOnlyFallback ?? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: 0.15 } },
        exit: { opacity: 0, transition: { duration: 0.1 } },
      }
    );
  };

  return {
    shouldReduceMotion,
    getSafeVariants,
    springSnappy: shouldReduceMotion ? { duration: 0.1 } : SPRING_SNAPPY,
    springGentle: shouldReduceMotion ? { duration: 0.15 } : SPRING_GENTLE,
    springBouncy: shouldReduceMotion ? { duration: 0.15 } : SPRING_BOUNCY,
  };
}
