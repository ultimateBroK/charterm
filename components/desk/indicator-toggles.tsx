"use client";

import { useState } from "react";
import { ChevronDownIcon } from "lucide-react";

import {
  PRESETS,
  type IndicatorKey,
  type IndicatorPresetId,
  type IndicatorVisibility,
  detectPreset,
} from "@/lib/desk/indicator-profiles";
import { cn } from "@/lib/utils";

export type {
  IndicatorKey,
  IndicatorVisibility,
} from "@/lib/desk/indicator-profiles";

export {
  DEFAULT_INDICATORS,
  PRESETS,
} from "@/lib/desk/indicator-profiles";

export type IndicatorPreset = IndicatorPresetId | "custom";

const GROUPS: Array<{
  label: string;
  items: Array<{ key: IndicatorKey; label: string; color: string }>;
}> = [
  {
    label: "EMA",
    items: [
      { key: "ema21", label: "21", color: "#38bdf8" },
      { key: "ema34", label: "34", color: "#a78bfa" },
      { key: "ema89", label: "89", color: "#fbbf24" },
    ],
  },
  {
    label: "Levels",
    items: [
      { key: "pivot", label: "Fib", color: "#fb8c00" },
      { key: "sr", label: "S/R", color: "#34d399" },
    ],
  },
  {
    label: "SMC",
    items: [
      { key: "range", label: "Range", color: "#c4b5fd" },
      { key: "fvg", label: "FVG", color: "#818cf8" },
      { key: "ob", label: "OB", color: "#f472b6" },
      { key: "liq", label: "Liq", color: "#fb7185" },
    ],
  },
];

export function IndicatorToggles({
  value,
  onChange,
  labels,
  className,
  compact = true,
}: {
  value: IndicatorVisibility;
  onChange: (next: IndicatorVisibility) => void;
  labels?: {
    title?: string;
    ema?: string;
    levels?: string;
    smc?: string;
    clean?: string;
    trend?: string;
    smcPreset?: string;
    more?: string;
  };
  className?: string;
  compact?: boolean;
}) {
  const [openMore, setOpenMore] = useState(false);
  const preset = detectPreset(value);

  const groupLabels: Record<string, string | undefined> = {
    EMA: labels?.ema,
    Levels: labels?.levels,
    SMC: labels?.smc,
  };

  const toggle = (key: IndicatorKey) => {
    onChange({ ...value, [key]: !value[key] });
  };

  const applyPreset = (id: IndicatorPresetId) => {
    onChange({ ...PRESETS[id] });
  };

  const presets: Array<{ id: IndicatorPresetId; label: string }> = [
    { id: "clean", label: labels?.clean ?? "Clean" },
    { id: "trend", label: labels?.trend ?? "Trend" },
    { id: "smc", label: labels?.smcPreset ?? "SMC" },
  ];

  return (
    <div
      className={cn("flex flex-wrap items-center gap-x-2 gap-y-1.5", className)}
      role="group"
      aria-label={labels?.title ?? "Indicators"}
    >
      <div className="glass-chip flex items-center gap-0.5 rounded-lg p-0.5">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={preset === p.id}
            onClick={() => applyPreset(p.id)}
            className={cn(
              "h-6 rounded-md px-2 text-[10px] font-semibold tracking-wide transition-colors touch-manipulation",
              preset === p.id
                ? "bg-primary/15 text-primary shadow-sm"
                : "text-muted-foreground/70 hover:text-foreground",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {compact ? (
        <button
          type="button"
          onClick={() => setOpenMore((v) => !v)}
          className={cn(
            "inline-flex h-6 items-center gap-0.5 rounded-md px-1.5 text-[10px] font-medium transition-colors",
            openMore
              ? "text-foreground"
              : "text-muted-foreground/70 hover:text-foreground",
          )}
          aria-expanded={openMore}
        >
          {labels?.more ?? "Overlays"}
          <ChevronDownIcon
            className={cn(
              "size-3 transition-transform",
              openMore && "rotate-180",
            )}
          />
        </button>
      ) : null}

      {(!compact || openMore) &&
        GROUPS.map((group) => (
          <div key={group.label} className="flex items-center gap-1">
            <span className="mr-0.5 hidden text-[9px] tracking-wide text-muted-foreground/60 uppercase sm:inline">
              {groupLabels[group.label] ?? group.label}
            </span>
            <div className="glass-chip flex items-center gap-0.5 rounded-lg p-0.5">
              {group.items.map((item) => {
                const on = value[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(item.key)}
                    className={cn(
                      "inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[10px] font-medium tabular-nums transition-colors touch-manipulation",
                      on
                        ? "bg-foreground/[0.08] text-foreground shadow-sm dark:bg-white/[0.08]"
                        : "text-muted-foreground/50 hover:text-muted-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full transition-opacity",
                        on ? "opacity-100" : "opacity-25",
                      )}
                      style={{ background: item.color }}
                    />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
    </div>
  );
}
