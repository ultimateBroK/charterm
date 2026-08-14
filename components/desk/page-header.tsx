import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { BlurText } from "@/components/reactbits/blur-text";

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-3 flex flex-col gap-2.5 sm:mb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          <BlurText text={title} delay={25} duration={0.25} />
        </h2>
        {description ? (
          <p className="text-[13px] text-muted-foreground/80 leading-relaxed max-w-2xl font-normal">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
