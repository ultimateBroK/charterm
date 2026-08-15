"use client";

import { useMemo } from "react";
import { motion, type MotionValue } from "motion/react";
import { cn } from "@/lib/utils";
import { getBlogTheme, type BlogArticleTheme } from "./blog-theme-config";

export type BlogStatusBarProps = {
  /** Theme color corresponding to the article ("blue" | "emerald" | "amber" | "red" | "indigo" | "purple") */
  themeColor?: BlogArticleTheme;
  /** Motion spring scaleX value (0 to 1) driven by scroll */
  scaleX?: MotionValue<number>;
  /** Fixed height variant or visual style */
  variant?: "header-bar" | "pill" | "minimal";
  /** Optional title or section label to display */
  title?: string;
  /** Additional container styling */
  className?: string;
  /** Height in px/classes for header-bar (default: h-[3px]) */
  heightClassName?: string;
  /** Whether to show ambient glow underneath */
  showGlow?: boolean;
};

export function BlogStatusBar({
  themeColor = "blue",
  scaleX,
  variant = "header-bar",
  title,
  className,
  heightClassName = "h-[3px]",
  showGlow = true,
}: BlogStatusBarProps) {
  const theme = useMemo(() => getBlogTheme(themeColor), [themeColor]);

  if (variant === "header-bar") {
    return (
      <div
        className={cn("absolute bottom-0 left-0 right-0 pointer-events-none z-30 overflow-hidden", className)}
        role="progressbar"
        aria-label="Tiến trình đọc bài viết"
      >
        {/* Ambient Glow Bar behind */}
        {showGlow && (
          <motion.div
            style={{ scaleX }}
            className={cn(
              "absolute bottom-0 left-0 right-0 origin-left blur-[3px] opacity-75 bg-gradient-to-r",
              heightClassName,
              theme.gradientBar,
              theme.shadowGlow
            )}
            aria-hidden
          />
        )}

        {/* Crisp Top Highlight Specular Line */}
        <motion.div
          style={{ scaleX }}
          className={cn(
            "relative origin-left bg-gradient-to-r",
            heightClassName,
            theme.gradientBar,
            theme.shadowGlow
          )}
          aria-hidden
        >
          {/* Specular White Gloss Glint on leading edge */}
          <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/70 dark:via-white/40 to-transparent" />
        </motion.div>
      </div>
    );
  }

  if (variant === "pill") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-2.5 px-3 py-1 rounded-full border bg-card/80 dark:bg-zinc-950/80 backdrop-blur-xl shadow-xs text-xs font-semibold overflow-hidden relative",
          theme.border,
          className
        )}
      >
        <span className={cn("size-2 rounded-full", theme.glowDot)} />
        {title && <span className="text-foreground truncate max-w-[200px]">{title}</span>}
        {/* Embedded micro progress bar inside pill */}
        <div className="w-16 h-1.5 rounded-full bg-muted/60 dark:bg-muted/30 overflow-hidden relative">
          <motion.div
            style={{ scaleX }}
            className={cn("h-full w-full origin-left bg-gradient-to-r rounded-full", theme.gradientBar)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative w-full overflow-hidden rounded-full bg-muted/40", heightClassName, className)}>
      <motion.div
        style={{ scaleX }}
        className={cn("h-full w-full origin-left bg-gradient-to-r rounded-full", theme.gradientBar, theme.shadowGlow)}
        aria-hidden
      />
    </div>
  );
}
