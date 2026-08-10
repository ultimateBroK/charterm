"use client";

import { useState, type ReactNode } from "react";
import { ChevronDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Lightweight accordion (no shadcn dependency).
 * Controlled by local state; each item toggles independently.
 */
export function Accordion({
  items,
  renderTitle,
  renderBody,
  className,
}: {
  items: { id: string; title: ReactNode; body: ReactNode }[];
  renderTitle: (item: { id: string; title: ReactNode; body: ReactNode }) => ReactNode;
  renderBody: (item: { id: string; title: ReactNode; body: ReactNode }) => ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {items.map((item) => {
        const isOpen = open.has(item.id);
        return (
          <div
            key={item.id}
            className={cn(
              "rounded-xl border transition-colors",
              isOpen
                ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                : "border-border/40 bg-background/40 hover:border-border/70",
            )}
          >
            <button
              type="button"
              onClick={() => toggle(item.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left transition-colors"
            >
              <span className="text-sm font-semibold">{renderTitle(item)}</span>
              <ChevronDownIcon
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-out",
                  isOpen && "rotate-180 text-emerald-500",
                )}
              />
            </button>
            <div
              className={cn(
                "grid transition-all duration-300 ease-in-out",
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <div className="border-t border-border/40 px-3.5 pb-3.5 pt-3 text-sm text-muted-foreground">
                  {renderBody(item)}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
