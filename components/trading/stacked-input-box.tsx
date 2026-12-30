"use client";

import React from "react";
import { Field } from "@/components/panelui/field";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { cn } from "@/lib/utils";

/** PanelUI two-row compact well with in-box header (label/hint/action) and bottom input/addon row. */
export function StackedInputBox({
  label,
  hint,
  headerAction,
  addonEnd,
  compact = false,
  className,
  children,
}: {
  label: string;
  hint?: string;
  headerAction?: React.ReactNode;
  addonEnd: React.ReactNode;
  compact?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const focusChildInput = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea, label")) return;
    const input = event.currentTarget.querySelector("input");
    if (!input) return;
    event.preventDefault();
    input.focus();
  };

  return (
    <Field className="gap-0 w-full min-w-0">
      <Input.Group
        size="sm"
        onMouseDown={focusChildInput}
        className={cn(
          "flex-col items-stretch justify-between h-auto! w-full min-w-0 rounded-lg cursor-text transition-colors",
          compact
            ? "min-h-[42px] px-2.5 py-1 gap-0.5 border-0! shadow-none! bg-background/60 hover:bg-background/80 focus-within:bg-background/95 has-[input:focus-visible]:border-transparent! has-[input:focus-visible]:ring-1! has-[input:focus-visible]:ring-inset! has-[input:focus-visible]:ring-ring/55!"
            : "min-h-[54px] px-2.5 py-1.5 gap-1 border-border/85 bg-background/60 hover:bg-muted/35 has-[input:focus-visible]:ring-1! has-[input:focus-visible]:ring-inset! has-[input:focus-visible]:ring-ring/55!",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-1.5 w-full min-w-0 leading-3.5">
          <Field.Label className="w-auto! min-w-0 overflow-hidden text-micro font-medium text-muted-foreground gap-1 leading-3.5">
            <Label.Text className="shrink-0">{label}</Label.Text>
            {hint && <Label.Hint className="text-micro text-muted-foreground/80 truncate">{hint}</Label.Hint>}
          </Field.Label>
          {headerAction && <div className="shrink-0 flex items-center">{headerAction}</div>}
        </div>
        <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
          {children}
          {addonEnd}
        </div>
      </Input.Group>
    </Field>
  );
}
