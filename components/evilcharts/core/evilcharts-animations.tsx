"use client";

import React from "react";
import { motion } from "motion/react";

export const REVEAL_DURATION = 0.55;
export const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export type RevealAnimationType =
  | "from-left"
  | "from-right"
  | "from-center"
  | "left-to-right"
  | "right-to-left"
  | "center-out"
  | "edges-in";

export const SINGLE_REVEAL_ORIGIN: Record<
  Exclude<RevealAnimationType, "edges-in">,
  number
> = {
  "from-left": 0,
  "left-to-right": 0,
  "from-right": 1,
  "right-to-left": 1,
  "from-center": 0.5,
  "center-out": 0.5,
};

/**
 * Wipe mask driven by motion.dev, played once when a <Line /> mounts. The same
 * mask is applied to the line's stroke and its resting dots so both reveal in
 * lockstep, replacing Recharts' built-in animation.
 */
export const RevealMask: React.FC<{
  id: string;
  type: RevealAnimationType;
}> = ({ id, type }) => {
  const reveal = {
    initial: { scaleX: 0 },
    animate: { scaleX: 1 },
    transition: { duration: REVEAL_DURATION, ease: REVEAL_EASE },
  };

  return (
    <mask
      id={`${id}-reveal-mask`}
      maskUnits="userSpaceOnUse"
      maskContentUnits="userSpaceOnUse"
      x="0"
      y="0"
      width="100%"
      height="100%"
    >
      {type === "edges-in" ? (
        <>
          {/* left half wipes inward from the left edge toward the centre */}
          <motion.rect
            {...reveal}
            x="0"
            y="0"
            width="50%"
            height="100%"
            fill="white"
            style={{ originX: 0 }}
          />
          {/* right half wipes inward from the right edge toward the centre */}
          <motion.rect
            {...reveal}
            x="50%"
            y="0"
            width="50%"
            height="100%"
            fill="white"
            style={{ originX: 1 }}
          />
        </>
      ) : (
        <motion.rect
          {...reveal}
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="white"
          style={{ originX: SINGLE_REVEAL_ORIGIN[type] }}
        />
      )}
    </mask>
  );
};

/**
 * Animated dashed-stroke effect, rendered as a child of the Recharts Line
 */
export const AnimatedDashedStroke: React.FC = () => {
  return (
    <>
      <animate
        attributeName="stroke-dasharray"
        values="5 5; 0 5; 5 5"
        dur="1s"
        repeatCount="indefinite"
        keyTimes="0;0.5;1"
      />
      <animate
        attributeName="stroke-dashoffset"
        values="0; -10"
        dur="1s"
        repeatCount="indefinite"
        keyTimes="0;1"
      />
    </>
  );
};
