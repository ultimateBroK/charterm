"use client";

import { cn } from "@/lib/utils";

/**
 * Subtle ambient background (React Bits–style, lightweight CSS only).
 * Kept quiet so chat content stays primary.
 */
export function AmbientBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden",
        className,
      )}
    >
      <div className="absolute -top-24 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-primary/8 blur-3xl dark:bg-primary/15" />
      <div className="absolute top-1/3 -left-20 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl dark:bg-sky-400/15" />
      <div className="absolute right-0 bottom-0 h-64 w-64 rounded-full bg-violet-400/10 blur-3xl dark:bg-violet-400/12" />
      <div
        className="absolute inset-0 opacity-[0.35] dark:opacity-[0.2]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--color-foreground) 12%, transparent) 1px, transparent 0)",
          backgroundSize: "22px 22px",
          maskImage:
            "linear-gradient(to bottom, black 0%, transparent 70%, transparent 100%)",
        }}
      />
    </div>
  );
}
