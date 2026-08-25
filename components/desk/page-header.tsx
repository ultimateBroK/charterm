import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { BlurText } from "@/components/reactbits/blur-text";

export function PageHeader({
  title,
  description,
  actions,
  className,
  compact = false,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  if (!title && !description && !actions) return null;

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between",
        compact
          ? "mb-1.5 gap-1.5 sm:gap-2"
          : "mb-2 sm:mb-2.5 gap-2 sm:gap-3",
        className,
      )}
    >
      {(title || description) && (
        <div className="min-w-0 space-y-0.5">
          {title && (
            <h2
              className={cn(
                "font-bold tracking-tight text-foreground",
                compact ? "text-sm sm:text-base" : "text-base sm:text-lg"
              )}
            >
              <BlurText text={title} delay={20} duration={0.2} />
            </h2>
          )}
          {description ? (
            <p className="text-[12px] text-muted-foreground/75 leading-tight max-w-2xl font-normal">
              {description}
            </p>
          ) : null}
        </div>
      )}
      {actions ? (
        <div className="flex w-full shrink-0 flex-wrap items-center gap-1.5 sm:w-auto sm:justify-end">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
