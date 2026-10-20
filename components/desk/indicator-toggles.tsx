"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { ChevronDownIcon, LayersIcon, CheckIcon } from "lucide-react";

import {
  PRESETS,
  PA_INDICATOR_KEYS,
  LEVELS_INDICATOR_KEYS,
  type IndicatorKey,
  type IndicatorPresetId,
  type IndicatorVisibility,
  detectPreset,
} from "@/lib/desk/indicator-profiles";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

export type {
  IndicatorKey,
  IndicatorVisibility,
} from "@/lib/desk/indicator-profiles";

export {
  DEFAULT_INDICATORS,
  PRESETS,
} from "@/lib/desk/indicator-profiles";

export type IndicatorPreset = IndicatorPresetId | "custom";

const ADVANCED_INDICATOR_KEYS: IndicatorKey[] = ["fvg", "ob"];

const GROUPS: Array<{
  id: "pa" | "levels" | "advanced";
  label: string;
  items: Array<{ key: IndicatorKey; label: string; desc?: string; color: string }>;
}> = [
  {
    id: "pa",
    label: "Price Action Core",
    items: [
      { key: "structure", label: "Cấu Trúc (BOS/MSS)", desc: "Đổi cấu trúc MSS, phá vỡ BOS & CHoCH", color: "#38bdf8" },
      { key: "sr", label: "Mức Cản S/R", desc: "Hỗ trợ & Kháng cự ngang quan trọng", color: "#2cc295" },
      { key: "range", label: "Khung Swings", desc: "Đỉnh/Đáy dao động & Vùng cân bằng", color: "#ec4899" },
      { key: "liq", label: "Bẫy Giá (Sweeps)", desc: "Quét thanh khoản & Nến rút chân", color: "#a855f7" },
    ],
  },
  {
    id: "levels",
    label: "Mức Cản & Đệm Rủi Ro",
    items: [
      { key: "pivot", label: "Mức Số Tròn & Pivot", desc: "Số tròn tâm lý (.00, .50) & Pivot Grid", color: "#fb8c00" },
      { key: "atr", label: "Đệm Dừng Lỗ ATR", desc: "Đệm rủi ro SL theo ATR (0.2-0.5 ATR)", color: "#a78bfa" },
    ],
  },
  {
    id: "advanced",
    label: "Nến Xung Lực Bổ Trợ",
    items: [
      { key: "fvg", label: "Imbalance (FVG)", desc: "Khoảng trống giá nến xung lực (tối đa 2 vùng)", color: "#f59e0b" },
      { key: "ob", label: "Nến Gốc (OB)", desc: "Khối lệnh Order Block & Breaker (tối đa 2 vùng)", color: "#00df81" },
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
    levels?: string;
    smc?: string;
    clean?: string;
    levelsPreset?: string;
    smcPreset?: string;
    paPreset?: string;
    full?: string;
    more?: string;
  };
  className?: string;
  compact?: boolean;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [openMore, setOpenMore] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const preset = detectPreset(value);

  const activeCount = useMemo(() => {
    return Object.values(value).filter(Boolean).length;
  }, [value]);

  const groupLabels: Record<string, string | undefined> = {
    pa: labels?.smc ?? "Price Action Core",
    levels: labels?.levels ?? (isVi ? "Mức Cản & Đệm Rủi Ro" : "Key Levels & Risk Buffer"),
    advanced: isVi ? "Nến Xung Lực Bổ Trợ" : "Displacement & Overlays",
  };

  const toggle = (key: IndicatorKey) => {
    onChange({ ...value, [key]: !value[key] });
  };

  const applyPreset = (id: IndicatorPresetId) => {
    onChange({ ...PRESETS[id] });
  };

  const setGroupState = (groupId: "pa" | "levels" | "advanced", on: boolean) => {
    const keys =
      groupId === "pa"
        ? PA_INDICATOR_KEYS
        : groupId === "levels"
          ? ["pivot", "atr"] as IndicatorKey[]
          : ADVANCED_INDICATOR_KEYS;
    const next = { ...value };
    for (const k of keys) {
      next[k] = on;
    }
    onChange(next);
  };

  const presets: Array<{ id: IndicatorPresetId; label: string }> = [
    { id: "pa", label: labels?.paPreset ?? (isVi ? "PA" : "PA") },
    { id: "smc", label: labels?.smcPreset ?? (isVi ? "SMC" : "SMC") },
    { id: "levels", label: labels?.levelsPreset ?? (isVi ? "Mức Cản" : "Key Levels") },
    { id: "clean", label: labels?.clean ?? (isVi ? "Nến Trơn" : "Clean") },
    { id: "full", label: labels?.full ?? (isVi ? "Tất Cả" : "Full") },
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
      {/* Preset Pills */}
      <div className="glass-chip flex flex-wrap items-center gap-0.5 rounded-lg p-0.5">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={preset === p.id}
            onClick={() => applyPreset(p.id)}
            className={cn(
              "h-6 rounded-md px-2 text-[10.5px] font-semibold tracking-wide transition-colors touch-manipulation",
              preset === p.id
                ? "bg-primary/20 text-primary font-bold shadow-xs border border-primary/30"
                : "text-muted-foreground/80 hover:text-foreground",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Overlay Dropdown Button */}
      {compact ? (
        <button
          type="button"
          onClick={() => setOpenMore((v) => !v)}
          className={cn(
            "glass-chip inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[10.5px] font-medium transition-colors border",
            openMore || preset === "custom"
              ? "bg-primary/15 text-primary border-primary/40 font-semibold"
              : "text-muted-foreground/80 border-border/40 hover:text-foreground",
          )}
          aria-expanded={openMore}
        >
          <LayersIcon className="size-3 text-primary" />
          <span>{labels?.more ?? "Overlays"}</span>
          <span
            className={cn(
              "px-1 py-0.2 rounded text-[9px] font-mono font-bold leading-none",
              activeCount > 0
                ? "bg-primary/25 text-primary"
                : "bg-muted text-muted-foreground",
            )}
          >
            {activeCount}
          </span>
          <ChevronDownIcon
            className={cn(
              "size-3 transition-transform text-muted-foreground",
              openMore && "rotate-180 text-primary",
            )}
          />
        </button>
      ) : null}

      {/* Unified Overlay Popover Panel */}
      {compact && openMore ? (
        <div className="glass-dropdown absolute top-full right-0 z-50 mt-1.5 flex min-w-[280px] max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-2xl p-3 text-popover-foreground shadow-2xl animate-in fade-in-50 zoom-in-95 font-sans">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/40 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <LayersIcon className="size-3.5 text-primary" />
              <span>{labels?.more ?? (isVi ? "Chỉ Báo Biểu Đồ (Overlays)" : "Chart Overlays")}</span>
            </div>
            <span className="text-[10px] font-mono text-muted-foreground/80">
              {activeCount}/8 {isVi ? "Bật" : "On"}
            </span>
          </div>

          {/* Indicator Groups */}
          {GROUPS.map((group) => {
            const allGroupOn = group.items.every((it) => value[it.key]);
            return (
              <div key={group.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                    {groupLabels[group.id] ?? group.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGroupState(group.id, !allGroupOn)}
                    className="text-[9.5px] font-mono text-primary/80 hover:text-primary transition-colors underline"
                  >
                    {allGroupOn ? (isVi ? "Tắt nhóm" : "Disable all") : (isVi ? "Bật nhóm" : "Enable all")}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {group.items.map((item) => {
                    const on = value[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(item.key)}
                        title={item.desc}
                        className={cn(
                          "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium tabular-nums transition-all border touch-manipulation",
                          on
                            ? "bg-primary/20 text-primary border-primary/40 shadow-xs font-semibold"
                            : "bg-muted/30 text-muted-foreground/70 border-border/40 hover:bg-muted/60 hover:text-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "size-2 rounded-full transition-opacity shrink-0",
                            on ? "opacity-100 ring-2 ring-current/20" : "opacity-35",
                          )}
                          style={{ background: item.color }}
                        />
                        <span>{item.label}</span>
                        {on && <CheckIcon className="size-2.5 ml-0.5 text-primary" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Quick Footer Presets */}
          <div className="flex items-center justify-between pt-1.5 border-t border-border/30 text-[10px] text-muted-foreground font-mono">
            <span>{isVi ? "Trạng thái:" : "Status:"} <strong className="text-foreground font-semibold uppercase">{preset}</strong></span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset("full")}
                className="hover:text-primary transition-colors"
              >
                {isVi ? "Bật hết" : "All on"}
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => applyPreset("clean")}
                className="hover:text-primary transition-colors"
              >
                {isVi ? "Tắt hết" : "All off"}
              </button>
            </div>
          </div>
        </div>
      ) : !compact ? (
        GROUPS.map((group) => (
          <div key={group.id} className="flex items-center gap-1">
            <span className="mr-0.5 hidden text-[9px] tracking-wide text-muted-foreground/60 uppercase sm:inline">
              {groupLabels[group.id] ?? group.label}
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
