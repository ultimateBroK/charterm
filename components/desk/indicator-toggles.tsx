"use client";

import { useEffect, useRef, useState } from "react";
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
      { key: "bb", label: "BB", color: "#94a3b8" },
    ],
  },
  {
    label: "Osc",
    items: [
      { key: "rsi", label: "RSI", color: "#f472b6" },
      { key: "macd", label: "MACD", color: "#38bdf8" },
      { key: "adx", label: "ADX", color: "#fbbf24" },
      { key: "atr", label: "ATR", color: "#a78bfa" },
    ],
  },
  {
    label: "Levels",
    items: [
      { key: "pivot", label: "Fib", color: "#fb8c00" },
      { key: "sr", label: "S/R", color: "#34d399" },
      { key: "pa", label: "Price Action", color: "#38bdf8" },
      { key: "elliott", label: "Elliott Wave", color: "#e879f9" },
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
    osc?: string;
    levels?: string;
    smc?: string;
    clean?: string;
    trend?: string;
    wave?: string;
    levelsPreset?: string;
    presetPa?: string;
    smcPreset?: string;
    full?: string;
    more?: string;
  };
  className?: string;
  compact?: boolean;
}) {
  const [openMore, setOpenMore] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const preset = detectPreset(value);

  const groupLabels: Record<string, string | undefined> = {
    EMA: labels?.ema,
    Osc: labels?.osc,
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
    { id: "wave", label: labels?.wave ?? "Wave & MACD" },
    { id: "levels", label: labels?.levelsPreset ?? "Levels" },
    { id: "smc", label: labels?.smcPreset ?? "SMC" },
    { id: "full", label: labels?.full ?? "Full" },
  ];

  // Close dropdown on outside click
  useEffect(() => {
    if (!openMore) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpenMore(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openMore]);

  return (
    <div
      ref={containerRef}
      className={cn("relative flex flex-wrap items-center gap-x-2 gap-y-1.5", className)}
      role="group"
      aria-label={labels?.title ?? "Indicators"}
    >
      <div className="glass-chip flex flex-wrap items-center gap-0.5 rounded-lg p-0.5">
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
            "glass-chip inline-flex h-6 items-center gap-1 rounded-md px-2 text-[10px] font-medium transition-colors",
            openMore
              ? "bg-primary/15 text-primary"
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

      {/* Floating Popover Dropdown Menu for Overlays */}
      {compact && openMore ? (
        <div className="glass-card absolute top-full right-0 z-50 mt-1.5 flex min-w-[280px] flex-col gap-3 rounded-xl border border-border/60 bg-popover/95 p-3 text-popover-foreground shadow-2xl backdrop-blur-md animate-in fade-in-50 zoom-in-95">
          <div className="flex items-center justify-between border-b border-border/40 pb-1.5 text-[11px] font-semibold text-muted-foreground">
            <span>{labels?.more ?? "Overlays"}</span>
            <span className="text-[10px] font-normal text-muted-foreground/60">
              Toggle indicators
            </span>
          </div>
          {GROUPS.map((group) => (
            <div key={group.label} className="flex flex-col gap-1.5">
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                {groupLabels[group.label] ?? group.label}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {group.items.map((item) => {
                  const on = value[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(item.key)}
                      className={cn(
                        "inline-flex h-6.5 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium tabular-nums transition-colors touch-manipulation",
                        on
                          ? "bg-primary/20 text-primary shadow-xs dark:bg-primary/25"
                          : "bg-muted/40 text-muted-foreground/60 hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 rounded-full transition-opacity",
                          on ? "opacity-100" : "opacity-35",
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
      ) : !compact ? (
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
                        ? "bg-muted text-foreground shadow-xs border border-border/50"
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
        ))
      ) : null}
    </div>
  );
}
