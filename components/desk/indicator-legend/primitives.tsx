"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type { IndicatorLineStyle } from "@/lib/desk/indicator-params";
import { FROSTED_PANEL_CHIP } from "@/components/panelui/frosted-surface";
import { Button } from "@/components/panelui/button";
import { Slider } from "@/components/panelui/slider";
import { Switch } from "@/components/panelui/switch";
import { LINE_STYLE_OPTIONS } from "./constants";

export const FROSTED_PANEL_CARD =
  "border border-border/75 bg-card/55 dark:bg-white/[0.035] text-foreground backdrop-blur-none shadow-none";

export const CHIP_ACTIVE_NEUTRAL =
  "border border-border-strong/80 bg-background dark:bg-white/[0.12] text-foreground font-semibold shadow-xs hover:not-disabled:bg-background dark:hover:not-disabled:bg-white/[0.14]";

export const CHIP_IDLE_NEUTRAL = cn(
  FROSTED_PANEL_CHIP,
  "border-transparent bg-transparent dark:bg-transparent hover:not-disabled:bg-background/60 dark:hover:not-disabled:bg-white/[0.06]",
);

export function ConfigSection({
  title,
  badge,
  children,
  divided = true,
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
  divided?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between px-0.5">
        <span className="text-xs font-medium text-muted-foreground">
          {title}
        </span>
        {badge && (
          <span className="font-mono text-[11px] text-muted-foreground/80">
            {badge}
          </span>
        )}
      </div>
      <div
        className={cn(
          "rounded-lg overflow-hidden",
          FROSTED_PANEL_CARD,
          divided && "divide-y divide-border/55",
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function ConfigFieldRow({
  label,
  hint,
  stacked = false,
  children,
}: {
  label: string;
  hint?: string;
  stacked?: boolean;
  children: React.ReactNode;
}) {
  if (stacked) {
    return (
      <div className="px-2.5 py-2.5 space-y-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <span className="text-[11.5px] font-medium text-foreground leading-snug">
            {label}
          </span>
          {hint && (
            <span className="text-[11px] text-muted-foreground leading-snug">
              {hint}
            </span>
          )}
        </div>
        {children}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2">
      <div className="min-w-0">
        <div className="text-[11.5px] font-medium text-foreground leading-snug">
          {label}
        </div>
        {hint && (
          <div className="text-[11px] text-muted-foreground leading-snug">
            {hint}
          </div>
        )}
      </div>
      <div className="max-w-full">{children}</div>
    </div>
  );
}

export function SegmentedTray<T extends string | number>({
  value,
  options,
  onChange,
  cols,
}: {
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onChange: (next: T) => void;
  cols?: 2 | 3 | 4;
}) {
  const gridCols =
    cols === 2
      ? "grid-cols-2"
      : cols === 4
        ? "grid-cols-4"
        : cols === 3
          ? "grid-cols-3"
          : options.length === 2
            ? "grid-cols-2"
            : options.length >= 4
              ? "grid-cols-4"
              : "grid-cols-3";

  return (
    <div
      className={cn(
        "grid gap-0.5 rounded-lg p-0.5 bg-muted/65 dark:bg-white/[0.045] border border-border/55",
        gridCols,
      )}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={String(opt.id)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              "min-h-8 px-1 rounded-md text-[11px] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              active
                ? "bg-background dark:bg-white/[0.12] text-foreground font-semibold shadow-xs border border-border/70"
                : "text-muted-foreground hover:text-foreground border border-transparent",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function LineStyleSelector({
  label,
  value,
  onChange,
  isVi,
}: {
  label: string;
  value: IndicatorLineStyle;
  onChange: (next: IndicatorLineStyle) => void;
  isVi: boolean;
}) {
  return (
    <div className={cn("rounded-lg p-2.5 space-y-1.5", FROSTED_PANEL_CARD)}>
      <div className="text-xs font-semibold text-foreground">{label}</div>
      <div className="grid grid-cols-3 gap-1.5">
        {LINE_STYLE_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            type="button"
            variant="outline"
            size="xs"
            aria-pressed={value === opt.value}
            onClick={() => onChange(opt.value)}
            className={cn(
              "h-7 rounded-lg text-[11px]",
              value === opt.value ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
            )}
          >
            {isVi ? opt.labelVi : opt.labelEn}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function ToggleRow({
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-2.5 py-2">
      <div className="min-w-0">
        <div className="text-xs font-medium text-foreground leading-snug">{label}</div>
        {description && (
          <div className="text-[11px] text-muted-foreground leading-snug">{description}</div>
        )}
      </div>
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        label={label}
      />
    </div>
  );
}

export function AutoOrCustomSwingControl({
  label,
  value,
  min,
  max,
  defaultCustom,
  onChange,
  isVi,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultCustom: number;
  onChange: (nextVal: number) => void;
  isVi: boolean;
}) {
  const isAuto = value === 0;
  return (
    <div className={cn("rounded-lg p-2.5 space-y-2", FROSTED_PANEL_CARD)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="xs"
            aria-pressed={isAuto}
            onClick={() => onChange(0)}
            className={cn(
              "h-6 px-2 text-[11px] rounded-md",
              isAuto ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
            )}
          >
            {isVi ? "Tự động" : "Auto"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            aria-pressed={!isAuto}
            onClick={() => onChange(isAuto ? defaultCustom : value)}
            className={cn(
              "h-6 px-2 text-[11px] rounded-md",
              !isAuto ? CHIP_ACTIVE_NEUTRAL : CHIP_IDLE_NEUTRAL,
            )}
          >
            {isVi ? "Tùy chỉnh" : "Custom"}
          </Button>
        </div>
      </div>

      {!isAuto && (
        <Slider
          variant="fill"
          size="sm"
          color="neutral"
          label={label}
          min={min}
          max={max}
          step={1}
          value={value}
          onValueChange={(next) => onChange(Number(next))}
        />
      )}
    </div>
  );
}
