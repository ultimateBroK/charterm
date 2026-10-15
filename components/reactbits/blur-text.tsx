"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";

interface BlurTextProps {
  text: string;
  delay?: number;
  duration?: number;
  className?: string;
  animateBy?: "words" | "letters";
  direction?: "top" | "bottom";
}

/**
 * Reactbits BlurText Component.
 * Animates text word-by-word or letter-by-letter with blur to sharp motion.
 * Hydration-safe: renders plain text during SSR/hydration.
 */
export function BlurText({
  text,
  delay = 40,
  duration = 0.35,
  className = "",
  animateBy = "words",
  direction = "top",
}: BlurTextProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <span className={className}>{text}</span>;
  }

  const elements = animateBy === "words" ? text.split(" ") : text.split("");

  return (
    <span key={text} className={`inline-flex flex-wrap gap-x-[0.25em] ${className}`}>
      {elements.map((word, i) => (
        <motion.span
          key={`${text}-${i}`}
          initial={{
            filter: "blur(10px)",
            opacity: 0,
            y: direction === "top" ? -10 : 10,
          }}
          animate={{
            filter: "blur(0px)",
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration,
            delay: (i * delay) / 1000,
            ease: [0.25, 0.46, 0.45, 0.94],
          }}
          className="inline-block"
        >
          {word === "" ? "\u00A0" : word}
        </motion.span>
      ))}
    </span>
  );
}
