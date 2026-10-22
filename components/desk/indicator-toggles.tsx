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
  SlidersHorizontalIcon,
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

const INDICATOR_ITEMS: Array<{
  key: IndicatorKey;
  label: string;
  desc: string;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  color: string;
}> = [
  {
    key: "ob",
    label: "SMC: Khối Lệnh (OB & BB)",
    desc: "Order Blocks & Breakers kèm 50% MT",
    labelVi: "SMC: Khối Lệnh (OB & BB)",
    labelEn: "SMC: Order Blocks (OB & BB)",
    descVi: "Order Blocks & Breakers kèm 50% MT",
    descEn: "Order Blocks & Breakers with 50% MT",
    color: "#059669",
  },
  {
    key: "htf",
    label: "HTF Key Levels",
    desc: "Đỉnh/Đáy ngày, 2 ngày, tuần trước",
    labelVi: "HTF Key Levels",
    labelEn: "HTF Key Levels",
    descVi: "Đỉnh/Đáy ngày, 2 ngày, tuần trước",
    descEn: "Previous day, 2-day & week High/Low",
    color: "#D97706",
  },
  {
    key: "kz",
    label: "Phiên ICT Killzones",
    desc: "Khung giờ mở cửa Á, London, NY",
    labelVi: "Phiên ICT Killzones",
    labelEn: "ICT Killzone Sessions",
    descVi: "Khung giờ mở cửa Á, London, NY",
    descEn: "Asian, London & NY Open killzones",
    color: "#7E22CE",
  },
  {
    key: "ema",
    label: "Đường EMA 89",
    desc: "Đường trung bình hàm mũ xu hướng",
    labelVi: "Đường EMA 89",
    labelEn: "EMA 89 Trend Line",
    descVi: "Đường trung bình hàm mũ xu hướng",
    descEn: "Exponential moving average trend filter",
    color: "#FF0000",
  },
  {
    key: "mtf_dash",
    label: "Bảng Đồng Thuận MTF",
    desc: "Đo lường xu hướng đa khung thời gian",
    labelVi: "Bảng Đồng Thuận MTF",
    labelEn: "MTF Confluence Dashboard",
    descVi: "Đo lường xu hướng đa khung thời gian",
    descEn: "Multi-timeframe trend alignment matrix",
    color: "#00E5FF",
  },
  {
    key: "vwap",
    label: "Anchored VWAP & Bands",
    desc: "VWAP neo ngày và 2 dải độ lệch chuẩn",
    labelVi: "Anchored VWAP & Bands",
    labelEn: "Anchored VWAP & Bands",
    descVi: "VWAP neo ngày và 2 dải độ lệch chuẩn",
    descEn: "Daily anchored VWAP with std dev bands",
    color: "#2962FF",
  },
];

function renderPresetIcon(preset: IndicatorPreset, className = "size-3.5") {
  switch (preset) {
    case "trend_mtf":
      return <TrendingUpIcon className={cn(className, "text-primary")} />;
    case "vwap":
      return <WavesIcon className={cn(className, "text-sky-400")} />;
    case "key_levels":
      return <TargetIcon className={cn(className, "text-amber-400")} />;
    case "smc_blocks":
      return <BoxesIcon className={cn(className, "text-emerald-400")} />;
    case "clean":
      return <SparklesIcon className={cn(className, "text-muted-foreground")} />;
    case "full":
      return <LayersIcon className={cn(className, "text-indigo-400")} />;
    default:
      return <SlidersHorizontalIcon className={cn(className, "text-primary")} />;
  }
}

export function IndicatorToggles({
  value,
  onChange,
  labels,
  className,
  compact = false,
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
  const [activeTab, setActiveTab] = useState<"templates" | "custom">("templates");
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
    "smc_blocks",
    "trend_mtf",
    "key_levels",
    "vwap",
    "clean",
    "full",
  ];

  // Close dropdown on outside click or Escape key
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
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openDropdown]);

  // Current active label for the trigger button
  const currentButtonLabel = useMemo(() => {
    if (preset !== "custom") {
      const meta = ADHD_PRESETS_META[preset];
      if (compact) {
        return isVi ? (meta.shortLabelVi || meta.shortLabel) : (meta.shortLabelEn || meta.shortLabel);
      }
      return isVi ? (meta.labelVi || meta.label) : (meta.labelEn || meta.label);
    }
    return isVi ? `Tùy biến (${activeCount})` : `Custom (${activeCount})`;
  }, [preset, activeCount, compact, isVi]);

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-block text-left select-none", className)}
      role="group"
      aria-label={labels?.title ?? "Chart Templates & Indicators"}
    >
      {/* Template Trigger Button */}
      <button
        type="button"
        onClick={() => setOpenDropdown((v) => !v)}
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold tracking-tight transition-all border backdrop-blur-md shadow-2xs",
          openDropdown
            ? "bg-primary/20 text-primary border-primary/50 ring-1 ring-primary/30"
            : preset !== "custom" && preset !== "clean"
              ? "bg-primary/10 text-primary border-primary/30 hover:bg-primary/15"
              : "bg-background/80 text-foreground border-border/60 hover:bg-muted/40",
        )}
        aria-expanded={openDropdown}
        title={labels?.title ?? (isVi ? "Chọn Template biểu đồ" : "Select chart template")}
      >
        {renderPresetIcon(preset, "size-3.5 shrink-0")}
        <span className="truncate max-w-[110px] sm:max-w-[140px] font-medium text-[11px] sm:text-xs">
          {currentButtonLabel}
        </span>
        <ChevronDownIcon
          className={cn(
            "size-3 text-muted-foreground transition-transform ml-0.5 shrink-0",
            openDropdown && "rotate-180 text-primary",
          )}
        />
      </button>

      {/* Compact Dropdown Popover */}
      {openDropdown ? (
        <div className="absolute top-full left-0 sm:left-auto sm:right-0 z-50 mt-1.5 flex w-[300px] sm:w-[320px] max-w-[calc(100vw-1.5rem)] flex-col gap-2 rounded-xl p-2 text-popover-foreground shadow-[var(--glass-shadow-elevated)] animate-in fade-in-50 zoom-in-95 font-sans border border-border/70 bg-popover/95 backdrop-blur-xl">
          {/* Segmented Header Tabs */}
          <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
            <div className="inline-flex rounded-lg bg-muted/40 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab("templates")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all",
                  activeTab === "templates"
                    ? "bg-background text-foreground font-semibold shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>Templates</span>
                <span className="text-[10px] opacity-75">({presetList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("custom")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all",
                  activeTab === "custom"
                    ? "bg-background text-foreground font-semibold shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{isVi ? "Chỉ báo" : "Indicators"}</span>
                <span className="text-[10px] opacity-75">
                  ({activeCount}/{INDICATOR_KEYS.length})
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onChange({ ...PRESETS.clean })}
              title={isVi ? "Làm sạch biểu đồ (Nến trơn)" : "Reset to clean chart"}
              className="text-[10.5px] font-medium text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded hover:bg-muted/40 transition-colors"
            >
              {isVi ? "Nến trơn" : "Clean"}
            </button>
          </div>

          {/* Tab 1: Templates (2-Column Grid) */}
          {activeTab === "templates" ? (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-1.5">
                {presetList.map((id) => {
                  const meta = ADHD_PRESETS_META[id];
                  const isSelected = preset === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => applyPreset(id)}
                      className={cn(
                        "group relative flex flex-col justify-between gap-1 rounded-lg border p-2 text-left transition-all",
                        isSelected
                          ? "border-primary/50 bg-primary/15 text-foreground shadow-2xs ring-1 ring-primary/30"
                          : "border-border/40 bg-muted/20 text-muted-foreground hover:border-border/70 hover:bg-muted/40 hover:text-foreground",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="flex size-5 items-center justify-center rounded-md bg-background/70 shadow-2xs">
                          {renderPresetIcon(id, "size-3")}
                        </span>
                        {isSelected && (
                          <span className="flex size-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <CheckIcon className="size-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div
                          className={cn(
                            "text-xs font-semibold leading-tight truncate",
                            isSelected ? "text-primary" : "text-foreground",
                          )}
                        >
                          {isVi ? (meta.shortLabelVi || meta.shortLabel) : (meta.shortLabelEn || meta.shortLabel)}
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[9.5px] text-muted-foreground/80 leading-tight">
                          {isVi ? (meta.descVi || meta.desc) : (meta.descEn || meta.desc)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick helper line & switch to custom */}
              <div className="flex items-center justify-between border-t border-border/30 pt-1.5 text-[10.5px]">
                <span className="text-muted-foreground truncate max-w-[210px] leading-tight">
                  {preset !== "custom"
                    ? (isVi ? (ADHD_PRESETS_META[preset].descVi || ADHD_PRESETS_META[preset].desc) : (ADHD_PRESETS_META[preset].descEn || ADHD_PRESETS_META[preset].desc))
                    : isVi
                      ? "Đang dùng tổ hợp tùy biến"
                      : "Using custom combination"}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab("custom")}
                  className="text-primary hover:underline font-semibold shrink-0"
                >
                  {isVi ? "Tùy biến" : "Custom"} &rarr;
                </button>
              </div>
            </div>
          ) : (
            /* Tab 2: Granular Indicators (Compact List with Modern Switches) */
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-col gap-1 max-h-[220px] overflow-y-auto pr-0.5">
                {INDICATOR_ITEMS.map((item) => {
                  const active = Boolean(value[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggle(item.key)}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-2 py-1.5 text-left transition-all border",
                        active
                          ? "bg-primary/10 border-primary/25 text-foreground"
                          : "bg-muted/15 border-transparent text-muted-foreground hover:bg-muted/30 hover:text-foreground",
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-2 rounded-full shrink-0 shadow-2xs"
                          style={{ backgroundColor: item.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold leading-tight truncate">
                            {isVi ? item.labelVi : item.labelEn}
                          </div>
                          <div className="text-[9.5px] text-muted-foreground/80 leading-tight truncate">
                            {isVi ? item.descVi : item.descEn}
                          </div>
                        </div>
                      </div>
                      <div
                        className={cn(
                          "relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ml-2",
                          active ? "bg-primary" : "bg-muted-foreground/30",
                        )}
                      >
                        <span
                          className={cn(
                            "pointer-events-none inline-block size-3 rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out",
                            active ? "translate-x-3" : "translate-x-0",
                          )}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick Actions Footer */}
              <div className="flex items-center justify-between border-t border-border/30 pt-1.5 text-[10.5px]">
                <button
                  type="button"
                  onClick={() => onChange({ ...PRESETS.clean })}
                  className="font-medium text-muted-foreground hover:text-foreground transition-colors px-1.5 py-0.5 rounded hover:bg-muted/30"
                >
                  {isVi ? "Tắt hết" : "Clear all"}
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...PRESETS.full })}
                  className="font-semibold text-primary hover:text-primary/80 transition-colors px-1.5 py-0.5 rounded hover:bg-primary/10"
                >
                  {isVi ? "Bật tất cả" : "Turn all on"}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
