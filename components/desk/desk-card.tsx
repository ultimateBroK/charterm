import type { ReactNode } from "react";

import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";

export function DeskCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  flush,
  variant = "glass",
  interactive = false,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Tighter, sleeker chrome for overview density */
  flush?: boolean;
  /**
   * `glass` — Liquid Glass panel (default).
   * `elevated` — stronger blur for hero / AI cards.
   * `solid` — denser underlay (e.g. chart chrome).
   */
  variant?: "glass" | "elevated" | "solid";
  /** Subtle lift and border glow on hover */
  interactive?: boolean;
}) {
  const liquidVariant = variant === "elevated" ? "elevated" : "card";

  return (
    <LiquidGlass
      component="section"
      variant={liquidVariant}
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl transition-all duration-200",
        interactive && "hover:-translate-y-0.5 hover:shadow-md hover:border-primary/30 transition-transform",
        variant === "solid" && "bg-card/90 dark:bg-card/80",
        className,
      )}
    >
      {(title || action) && (
        <header
          className={cn(
            "flex flex-col gap-2 border-b border-border/25 dark:border-white/[0.06] sm:flex-row sm:items-center sm:justify-between sm:gap-3",
            flush ? "px-3 py-2 sm:px-3.5" : "px-3 py-2.5 sm:px-4 sm:py-3",
          )}
        >
          <div className="min-w-0">
            {title ? (
              <h3 className="text-[13px] font-semibold tracking-tight">
                {title}
              </h3>
            ) : null}
            {description ? (
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
          {action ? (
            <div className="min-w-0 shrink sm:max-w-[min(100%,46rem)] sm:justify-end">
              {action}
            </div>
          ) : null}
        </header>
      )}
      <div
        className={cn(
          flush ? "p-2.5 sm:p-3" : "p-3 sm:p-4",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </LiquidGlass>
  );
}
