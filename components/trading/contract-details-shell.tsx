"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ContractDetailsShell({
  sessionCard,
  rows,
  footer,
  layout = "grid",
  children,
}: {
  sessionCard?: ReactNode;
  rows: [string, string][];
  footer?: ReactNode;
  layout?: "grid" | "list";
  children?: ReactNode;
}) {
  return (
    <div className="space-y-3 text-caption text-muted-foreground">
      {sessionCard}
      {layout === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 rounded-xl border border-border/60 bg-muted/20 dark:bg-white/[0.015] overflow-hidden">
          {rows.map(([label, value], idx) => (
            <div
              key={label}
              className={cn(
                "flex items-center justify-between gap-2 px-3 py-2 text-micro border-b border-border/45",
                idx % 2 === 0 && "sm:border-r sm:border-border/45",
              )}
            >
              <span className="font-sans text-muted-foreground shrink-0">{label}</span>
              <span className="font-mono font-medium tabular-nums text-foreground text-right truncate">
                {value}
              </span>
            </div>
          ))}
          {footer}
        </div>
      ) : (
        <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 gap-x-3 text-micro">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-mono tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </div>
  );
}

export function ContractSessionCard({
  title,
  headerRight,
  columns,
}: {
  title: string;
  headerRight?: ReactNode;
  columns: Array<{
    label: string;
    value: ReactNode;
    mono?: boolean;
    title?: string;
    className?: string;
  }>;
}) {
  return (
    <div className="rounded-xl border border-border/65 bg-muted/30 dark:bg-white/[0.025] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border/50 px-3 py-2">
        <strong className="font-sans text-caption font-semibold text-foreground">
          {title}
        </strong>
        {headerRight}
      </div>
      <div className="grid grid-cols-3 divide-x divide-border/50 text-micro">
        {columns.map((col) => (
          <div key={col.label} className={cn("flex flex-col gap-0.5 px-3 py-2 min-w-0", col.className)}>
            <span className="font-sans text-muted-foreground truncate">{col.label}</span>
            <span
              className={cn(
                "font-medium text-foreground truncate",
                col.mono && "font-mono tabular-nums",
              )}
              title={col.title}
            >
              {col.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
