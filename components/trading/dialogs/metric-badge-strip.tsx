import * as React from "react";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { MetricCell } from "@/components/trading/trading-atoms";

export interface MetricItem {
  id: string;
  label: React.ReactNode;
  value: React.ReactNode;
  subValue?: React.ReactNode;
  tone?: "default" | "bull" | "bear" | "cyan" | "muted" | "warn";
  align?: "left" | "center" | "right";
}

export interface MetricBadgeStripProps extends React.HTMLAttributes<HTMLDivElement> {
  metrics: MetricItem[];
  columns?: 2 | 3 | 4 | 5 | 6;
}

export function MetricBadgeStrip({
  metrics,
  columns = 4,
  className,
  ...props
}: MetricBadgeStripProps) {
  const colClass = {
    2: "grid-cols-2",
    3: "grid-cols-2 sm:grid-cols-3",
    4: "grid-cols-2 sm:grid-cols-4",
    5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
    6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
  }[columns];

  return (
    <div
      data-slot="metric-badge-strip"
      className={cn(
        "grid gap-2 p-2.5 rounded-xl",
        FROSTED_CARD_SURFACE,
        colClass,
        className,
      )}
      {...props}
    >
      {metrics.map((m) => (
        <div
          key={m.id}
          className="rounded-lg border border-border/30 bg-muted/20 p-2 flex flex-col justify-between"
        >
          <MetricCell
            label={m.label}
            value={m.value}
            subValue={m.subValue}
            tone={m.tone}
            align={m.align}
          />
        </div>
      ))}
    </div>
  );
}
