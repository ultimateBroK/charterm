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

// 1b. Arc motion tokens (kuratlielia/arc-library — "calm motion")
// Motion should explain cause and effect; springs never overshoot (bounce 0).
export const ARC_EASE = {
  enter: [0.16, 1, 0.3, 1],
  exit: [0.7, 0, 0.84, 0],
  standard: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

export const ARC_DURATION = {
  instant: 0.12,
  fast: 0.16,
  exit: 0.18,
  standard: 0.24,
  considered: 0.48,
} as const;

export const ARC_SPRING = {
  /** Toolbar chrome and quick layout responses */
  responsive: { type: "spring", stiffness: 520, damping: 44, mass: 1 } satisfies Transition,
  /** Larger surface shifts that still feel light */
  gentle: { type: "spring", stiffness: 340, damping: 34, mass: 1 } satisfies Transition,
  /** Presses, toggles, thumbs, small indicators */
  snappy: { type: "spring", visualDuration: 0.26, bounce: 0 } satisfies Transition,
  /** Panels, height changes, layout shifts — critically damped */
  smooth: { type: "spring", visualDuration: 0.4, bounce: 0 } satisfies Transition,
  /** Shape morphs and shared-layout highlights (gliding selection pill) */
  morph: { type: "spring", visualDuration: 0.42, bounce: 0 } satisfies Transition,
} satisfies Record<string, Transition>;

export const ARC_STAGGER = {
  char: 0.016,
  word: 0.04,
  line: 0.08,
  item: 0.035,
} as const;

/** Keep blur small and brief (px radii) */
export const ARC_BLUR = {
  subtle: 2,
  soft: 4,
  text: 8,
} as const;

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
    arcSnappy: shouldReduceMotion ? { duration: 0.1 } : ARC_SPRING.snappy,
    arcSmooth: shouldReduceMotion ? { duration: 0.15 } : ARC_SPRING.smooth,
    arcMorph: shouldReduceMotion ? { duration: 0 } : ARC_SPRING.morph,
  };
}
