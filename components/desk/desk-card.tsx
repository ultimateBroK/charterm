import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function DeskCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  flush,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Tighter, sleeker chrome for overview density */
  flush?: boolean;
}) {
  return (
    <section
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-border/40 bg-card/50 shadow-sm backdrop-blur-sm",
        "dark:border-white/[0.06] dark:bg-black/45 dark:shadow-[0_0_0_1px_rgba(16,185,129,0.04)]",
        className,
      )}
    >
      {(title || action) && (
        <header
          className={cn(
            "flex items-center justify-between gap-2 border-b border-border/30 dark:border-white/[0.04]",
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
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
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
    </section>
  );
}
