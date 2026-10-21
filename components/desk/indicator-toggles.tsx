"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import {
  ChevronDownIcon,
  CheckIcon,
  SparklesIcon,
  TrendingUpIcon,
  WavesIcon,
  TargetIcon,
  BoxesIcon,
  LayersIcon,
} from "lucide-react";

import {
  PRESETS,
  ADHD_PRESETS_META,
  INDICATOR_KEYS,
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

const ADHD_GROUPS: Array<{
  id: "trend" | "vwap" | "levels";
  label: string;
  items: Array<{ key: IndicatorKey; label: string; desc?: string; color: string }>;
}> = [
  {
    id: "trend",
    label: "⚡ Xu Hướng & MTF",
    items: [
      { key: "mtf_dash", label: "Bảng Đồng Thuận Đa Khung MTF", desc: "Đo lường xu hướng 10 khung thời gian (Scalp/Intraday/Macro)", color: "#00E5FF" },
      { key: "ema", label: "Đường EMA 89", desc: "Đường trung bình hàm mũ xu hướng dài hạn", color: "#FF0000" },
    ],
  },
  {
    id: "vwap",
    label: "🌊 Dòng Tiền & VWAP",
    items: [
      { key: "vwap", label: "Anchored VWAP & StdDev Bands", desc: "VWAP neo ngày và 2 dải biên độ lệch chuẩn", color: "#2962FF" },
    ],
  },
  {
    id: "levels",
    label: "🎯 Mốc Cản Lớn & Cấu Trúc",
    items: [
      { key: "htf", label: "HTF Key Levels (PDH/PDL, 2D, PWH/PWL)", desc: "Đỉnh/Đáy ngày hôm trước, 2 ngày trước, tuần trước", color: "#D97706" },
      { key: "kz", label: "Phiên ICT Killzones", desc: "Vùng giờ mở cửa phiên Á, London, NY AM/PM", color: "#7E22CE" },
      { key: "ob", label: "SMC: Khối Lệnh (OB & Breakers)", desc: "Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) kèm 50% MT", color: "#059669" },
    ],
  },
];

export function IndicatorToggles({
  value,
  onChange,
  labels,
  className,
}: {
  value: IndicatorVisibility;
  onChange: (next: IndicatorVisibility) => void;
  labels?: {
    title?: string;
    [key: string]: string | undefined;
  };
  className?: string;
  compact?: boolean;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [openDropdown, setOpenDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const preset = detectPreset(value);

  const activeCount = useMemo(() => {
    return Object.values(value).filter(Boolean).length;
  }, [value]);

  const toggle = (key: IndicatorKey) => {
    onChange({ ...value, [key]: !value[key] });
  };

  const applyPreset = (id: IndicatorPresetId) => {
    onChange({ ...PRESETS[id] });
    setOpenDropdown(false);
  };

  const presetList: IndicatorPresetId[] = [
    "trend_mtf",
    "vwap",
    "key_levels",
    "smc_blocks",
    "clean",
    "full",
  ];

  // Close dropdown on outside click
  useEffect(() => {
    if (!openDropdown) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openDropdown]);

  // Current active label for the dropdown button
  const currentButtonLabel = useMemo(() => {
    if (preset !== "custom") {
      return ADHD_PRESETS_META[preset].label;
    }
    return `Tùy biến (${activeCount})`;
  }, [preset, activeCount]);

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-block text-left select-none", className)}
      role="group"
      aria-label={labels?.title ?? "ADHD Pro Templates"}
    >
      {/* Template Dropdown Selector Button */}
      <button
        type="button"
        onClick={() => setOpenDropdown((v) => !v)}
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold tracking-tight transition-all border backdrop-blur-md",
          openDropdown
            ? "bg-primary/20 text-primary border-primary/50 shadow-sm ring-1 ring-primary/30"
            : preset === "trend_mtf"
            ? "bg-primary/10 text-primary border-primary/30 hover:bg-primary/15"
            : "bg-background/70 text-foreground border-border/60 hover:bg-muted/40"
        )}
        aria-expanded={openDropdown}
        title="Chọn Template hiển thị chỉ báo"
      >
        {preset === "trend_mtf" ? (
          <TrendingUpIcon className="size-3.5 text-primary" />
        ) : preset === "vwap" ? (
          <WavesIcon className="size-3.5 text-cyan-400" />
        ) : preset === "key_levels" ? (
          <TargetIcon className="size-3.5 text-amber-400" />
        ) : preset === "smc_blocks" ? (
          <BoxesIcon className="size-3.5 text-emerald-400" />
        ) : preset === "clean" ? (
          <SparklesIcon className="size-3.5 text-muted-foreground" />
        ) : (
          <LayersIcon className="size-3.5 text-primary" />
        )}

        <span>{currentButtonLabel}</span>

        <ChevronDownIcon
          className={cn(
            "size-3.5 transition-transform text-muted-foreground ml-0.5",
            openDropdown && "rotate-180 text-primary"
          )}
        />
      </button>

      {/* Dropdown Menu */}
      {openDropdown ? (
        <div className="glass-dropdown absolute top-full left-0 sm:left-auto sm:right-0 z-50 mt-1.5 flex min-w-[300px] max-w-[calc(100vw-2rem)] flex-col gap-2.5 rounded-2xl p-3 text-popover-foreground shadow-2xl animate-in fade-in-50 zoom-in-95 font-sans border border-border/70 bg-popover/95 backdrop-blur-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/40 pb-2">
            <span className="text-xs font-bold text-foreground">
              {isVi ? "Chọn Template Biểu Đồ" : "Select Chart Template"}
            </span>
            <span className="text-[10px] font-mono text-muted-foreground/80">
              {activeCount}/{INDICATOR_KEYS.length} {isVi ? "Bật" : "On"}
            </span>
          </div>

          {/* List of Presets */}
          <div className="flex flex-col gap-1">
            {presetList.map((id) => {
              const meta = ADHD_PRESETS_META[id];
              const isSelected = preset === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyPreset(id)}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-2.5 py-2 text-left transition-all border",
                    isSelected
                      ? "bg-primary/15 border-primary/40 text-foreground font-semibold shadow-xs"
                      : "bg-muted/10 border-transparent text-muted-foreground hover:bg-muted/30 hover:text-foreground"
                  )}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className={cn("text-xs leading-none", isSelected ? "text-primary font-bold" : "text-foreground font-medium")}>
                      {meta.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground/80 leading-tight">
                      {meta.desc}
                    </span>
                  </div>
                  {isSelected && (
                    <div className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground ml-2">
                      <CheckIcon className="size-2.5 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Divider */}
          <div className="border-t border-border/40 pt-2">
            <div className="text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
              {isVi ? "Tùy biến từng chỉ báo" : "Granular Indicators"}
            </div>

            <div className="flex max-h-[200px] flex-col gap-1 overflow-y-auto pr-0.5">
              {ADHD_GROUPS.map((group) => (
                <div key={group.id} className="flex flex-col gap-1">
                  {group.items.map((item) => {
                    const active = Boolean(value[item.key]);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggle(item.key)}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-2 py-1 text-left text-xs transition-colors border",
                          active
                            ? "bg-primary/10 border-primary/20 text-foreground"
                            : "bg-muted/10 border-transparent text-muted-foreground hover:bg-muted/20 hover:text-foreground"
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="text-[11px] font-medium leading-tight">
                            {item.label}
                          </span>
                        </div>
                        <div
                          className={cn(
                            "flex size-3.5 shrink-0 items-center justify-center rounded border transition-colors ml-1.5",
                            active
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-border/60 bg-background/50"
                          )}
                        >
                          {active && <CheckIcon className="size-2.5 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
