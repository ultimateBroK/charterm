"use client";

import { useState, useEffect, useMemo, memo } from "react";
import { motion } from "motion/react";
import { SPRING_SNAPPY } from "@/lib/motion";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  PinIcon,
  PinOffIcon,
  ClockIcon,
  SlidersHorizontalIcon,
  CheckIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import { useI18n } from "@/lib/i18n";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { IconMorph } from "@/components/ui/icon-morph";

export type TimeframeItem = {
  id: string;
  label: string;
  title: string;
  category: "minute" | "hour" | "day";
};

export const ALL_TIMEFRAMES: TimeframeItem[] = [
  // Minutes
  { id: "m1", label: "1m", title: "1 phút", category: "minute" },
  { id: "m2", label: "2m", title: "2 phút", category: "minute" },
  { id: "m3", label: "3m", title: "3 phút", category: "minute" },
  { id: "m5", label: "5m", title: "5 phút", category: "minute" },
  { id: "m10", label: "10m", title: "10 phút", category: "minute" },
  { id: "m15", label: "15m", title: "15 phút", category: "minute" },
  { id: "m30", label: "30m", title: "30 phút", category: "minute" },
  { id: "m45", label: "45m", title: "45 phút", category: "minute" },
  { id: "h1", label: "1H", title: "1 giờ", category: "hour" },
  { id: "h2", label: "2H", title: "2 giờ", category: "hour" },
  { id: "h3", label: "3H", title: "3 giờ", category: "hour" },
  { id: "h4", label: "4H", title: "4 giờ", category: "hour" },
  { id: "h8", label: "8H", title: "8 giờ", category: "hour" },
  { id: "h12", label: "12H", title: "12 giờ", category: "hour" },
  // Days & Weeks
  { id: "d1", label: "1D", title: "1 ngày", category: "day" },
  { id: "w1", label: "1W", title: "1 tuần", category: "day" },
  { id: "mn", label: "1M", title: "1 tháng", category: "day" },
];

export const DEFAULT_PINNED_TIMEFRAMES = ["m1", "m5", "m15", "m30", "h1", "h4", "d1"];
export const TIMEFRAME_ORDER_INDEX: Record<string, number> = Object.fromEntries(
  ALL_TIMEFRAMES.map((tf, index) => [tf.id, index])
);

/**
 * Chuẩn hóa alias dạng "1m", "5m", "1h", "M1", "H1", "1M" về ID gốc ("m1", "m5", "h1").
 * Fallback mặc định là "h1".
 */
export function canonicalTimeframeId(tf?: string | null): string {
  if (!tf || typeof tf !== "string") return "h1";
  const clean = tf.trim().toLowerCase();
  if (!clean) return "h1";

  // Special cases for monthly / macro timeframes
  if (clean === "mn" || clean === "mn1" || clean === "1mo" || clean === "1month" || clean === "month") {
    return "mn";
  }

  // Direct match with known ids in ALL_TIMEFRAMES
  if (clean in TIMEFRAME_ORDER_INDEX) {
    return clean;
  }

  // Handle aliases like 1m -> m1, 15m -> m15, 1h -> h1, 1d -> d1, 1w -> w1
  const normalized = normalizeTimeframe(clean);
  if (normalized in TIMEFRAME_ORDER_INDEX) {
    return normalized;
  }

  return normalized || "h1";
}

/**
 * Sắp xếp mảng ID khung thời gian theo đúng thứ tự thời gian tăng dần từ ALL_TIMEFRAMES.
 * Tự động chuẩn hóa canonical ID và loại bỏ trùng lặp.
 */
export function sortTimeframeIds(ids: string[]): string[] {
  const normalized = Array.from(
    new Set(ids.map((id) => canonicalTimeframeId(id)).filter(Boolean))
  );

  return normalized.sort((a, b) => {
    const orderA = TIMEFRAME_ORDER_INDEX[a] ?? 999;
    const orderB = TIMEFRAME_ORDER_INDEX[b] ?? 999;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return a.localeCompare(b);
  });
}

/**
 * Sắp xếp mảng TimeframeItem theo đúng thứ tự thời gian tăng dần từ ALL_TIMEFRAMES.
 * Các phần tử trùng canonical ID sẽ được giữ phần tử đầu tiên.
 */
export function sortTimeframeItems(items: TimeframeItem[]): TimeframeItem[] {
  const seen = new Set<string>();
  const uniqueItems: TimeframeItem[] = [];

  for (const item of items) {
    const canonId = canonicalTimeframeId(item.id);
    if (!seen.has(canonId)) {
      seen.add(canonId);
      uniqueItems.push(item);
    }
  }

  return uniqueItems.sort((a, b) => {
    const canonA = canonicalTimeframeId(a.id);
    const canonB = canonicalTimeframeId(b.id);
    const orderA = TIMEFRAME_ORDER_INDEX[canonA] ?? 999;
    const orderB = TIMEFRAME_ORDER_INDEX[canonB] ?? 999;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return a.id.localeCompare(b.id);
  });
}

const STORAGE_KEY = "trading_pinned_timeframes";

export type TimeframeBarProps = {
  timeframe: string;
  onTimeframeChange: (tf: string) => void;
  className?: string;
  compact?: boolean;
};

function TimeframeBarImpl({
  timeframe,
  onTimeframeChange,
  className,
  compact = false,
}: TimeframeBarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [open, setOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [pinned, setPinned] = useState<string[]>(() =>
    sortTimeframeIds(DEFAULT_PINNED_TIMEFRAMES)
  );

  // Load pinned from localStorage on mount & self-heal if unsorted or contains aliases
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sorted = sortTimeframeIds(parsed);
          setPinned(sorted);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
          return;
        }
      }
      const defaultSorted = sortTimeframeIds(DEFAULT_PINNED_TIMEFRAMES);
      setPinned(defaultSorted);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultSorted));
    } catch {
      /* ignore */
    }
  }, []);

  const savePinned = (newPinned: string[]) => {
    const sorted = sortTimeframeIds(newPinned);
    setPinned(sorted);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      /* ignore */
    }
  };

  const togglePin = (tfId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const canonId = canonicalTimeframeId(tfId);
    if (pinned.includes(canonId)) {
      if (pinned.length <= 1) return; // keep at least 1 pinned
      savePinned(pinned.filter((id) => id !== canonId));
    } else {
      savePinned([...pinned, canonId]);
    }
  };

  const curCanonicalTf = canonicalTimeframeId(timeframe);

  // The pinned items to show on the bar (already sorted because pinned is kept sorted)
  const pinnedItems = useMemo(() => {
    return pinned
      .map((id) => ALL_TIMEFRAMES.find((t) => t.id === id))
      .filter((t): t is TimeframeItem => Boolean(t));
  }, [pinned]);

  // Check if current timeframe is among the pinned
  const isCurPinned = pinned.includes(curCanonicalTf);
  const activeUnpinnedItem = useMemo(() => {
    if (isCurPinned) return null;
    return ALL_TIMEFRAMES.find((t) => t.id === curCanonicalTf) ?? {
      id: curCanonicalTf,
      label: curCanonicalTf.toUpperCase(),
      title: curCanonicalTf.toUpperCase(),
      category: "hour" as const,
    };
  }, [isCurPinned, curCanonicalTf]);

  // Merge pinned items with active unpinned item and sort in strict chronological order
  const visibleBarItems = useMemo(() => {
    const items = [...pinnedItems];
    if (activeUnpinnedItem && !items.some((t) => t.id === activeUnpinnedItem.id)) {
      items.push(activeUnpinnedItem);
    }
    return sortTimeframeItems(items);
  }, [pinnedItems, activeUnpinnedItem]);

  const categories = useMemo(
    () => [
      { key: "minute" as const, label: isVi ? "Phút" : "Minutes" },
      { key: "hour" as const, label: isVi ? "Giờ" : "Hours" },
      { key: "day" as const, label: isVi ? "Ngày & Tuần" : "Days & Weeks" },
    ],
    [isVi]
  );

  return (
    <div className={cn("inline-flex items-center gap-0.5 select-none", className)}>
      <HoverCard
        open={open}
        onOpenChange={(next) => {
          if (!next && isEditing) return;
          setOpen(next);
        }}
        openDelay={80}
        closeDelay={180}
      >
        {/* Pinned pill row + Dropdown trigger */}
        <div className="flex items-center gap-0.5 bg-muted/40 p-0.5 rounded-md border border-border/40 shrink-0">
          {/* Pinned and unpinned visible buttons sorted chronologically */}
          {visibleBarItems.map((tf) => {
            const isActive = curCanonicalTf === tf.id;
            const isPinned = pinned.includes(tf.id);
            const buttonTitle = isPinned
              ? tf.title
              : `${tf.title} (${isVi ? "Tạm thời" : "Temporary"})`;

            return (
              <button
                key={tf.id}
                type="button"
                onClick={() => onTimeframeChange(tf.id)}
                title={buttonTitle}
                className={cn(
                  "relative inline-flex items-center justify-center min-h-11 min-w-11 px-2 rounded text-[10px] font-mono font-bold uppercase transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:min-h-0 pointer-fine:min-w-0 pointer-fine:px-1.5 pointer-fine:py-0.5",
                  isActive
                    ? "text-primary-foreground font-black"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="timeframe-pill-active"
                    className="absolute inset-0 bg-primary rounded shadow-xs -z-0"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <span className="relative z-10">{tf.label}</span>
              </button>
            );
          })}
          {/* Menu Trigger Button with Arrow */}
          <HoverCardTrigger asChild>
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className={cn(
                "flex items-center justify-center size-11 rounded text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer ml-0.5 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:size-5",
                open && "bg-muted text-foreground"
              )}
              title={isVi ? "Khung thời gian khác (Rê chuột hoặc click)" : "More timeframes (Hover or click)"}
              aria-label="Timeframe menu"
            >
              {open ? (
                <ChevronUpIcon className="size-3 text-foreground" />
              ) : (
                <ChevronDownIcon className="size-3 text-muted-foreground" />
              )}
            </button>
          </HoverCardTrigger>
        </div>

        {/* Dropdown Menu HoverCard Content */}
        <HoverCardContent
          align="start"
          sideOffset={6}
          className="w-[min(18rem,calc(100vw-1rem))] sm:w-80 p-3 rounded-xl border border-border/70 bg-popover/95 shadow-[var(--glass-shadow-elevated)] backdrop-blur-xl z-50 text-xs pointer-events-auto"
        >
          {/* Pinned Section Header */}
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/40">
            <div className="flex items-center gap-1.5 text-muted-foreground font-semibold">
              <ClockIcon className="size-3.5 text-primary" />
              <span className="text-[11px] font-bold text-foreground">{isVi ? "Đã ghim" : "Pinned"}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className={cn(
                "px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer border",
                isEditing
                  ? "bg-primary text-primary-foreground border-primary font-bold shadow-xs"
                  : "bg-muted/40 text-muted-foreground hover:text-foreground border-border/40 hover:bg-muted/70"
              )}
            >
              {isEditing ? (isVi ? "Xong" : "Done") : (isVi ? "Sửa" : "Edit")}
            </button>
          </div>

          {/* Pinned Items Grid */}
          <div className="grid grid-cols-4 gap-1 pb-3 mb-2 border-b border-border/30">
            {pinnedItems.map((tf) => {
              const isActive = curCanonicalTf === tf.id;
              return (
                <div key={tf.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isEditing) {
                        onTimeframeChange(tf.id);
                        setOpen(false);
                      } else {
                        togglePin(tf.id);
                      }
                    }}
                    title={tf.title}
                    className={cn(
                      "w-full min-h-11 py-1.5 px-2 rounded-lg text-xs font-mono font-bold uppercase text-center transition-all cursor-pointer border touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:min-h-0",
                      isActive
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-muted/20 hover:bg-muted/60 text-foreground border-border/40",
                      isEditing && "hover:border-rose-400 hover:bg-rose-500/10"
                    )}
                  >
                    <span>{tf.label}</span>
                    {isEditing && (
                      <span className="ml-1 text-rose-500 font-bold" title={isVi ? "Bỏ ghim" : "Unpin"}>
                        ✕
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* All Timeframes Grouped by Category */}
          <div className="flex flex-col gap-3 max-h-72 overflow-y-auto scrollbar-none pr-0.5">
            {categories.map((cat) => {
              const items = ALL_TIMEFRAMES.filter((t) => t.category === cat.key);
              return (
                <div key={cat.key} className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                    {cat.label}
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1">
                    {items.map((tf) => {
                      const isActive = curCanonicalTf === tf.id;
                      const isPinned = pinned.includes(tf.id);
                      return (
                        <div key={tf.id} className="relative group flex items-center">
                          <button
                            type="button"
                            onClick={() => {
                              onTimeframeChange(tf.id);
                              setOpen(false);
                            }}
                            title={tf.title}
                            className={cn(
                              "w-full flex items-center justify-between min-h-11 py-1 px-2 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer border touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:min-h-0",
                              isActive
                                ? "bg-primary text-primary-foreground font-black border-primary shadow-xs"
                                : "bg-muted/20 hover:bg-muted/60 text-foreground border-border/40"
                            )}
                          >
                            <span>{tf.label}</span>
                            {/* Pin / Unpin button */}
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => togglePin(tf.id, e)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  togglePin(tf.id);
                                }
                              }}
                              title={isPinned ? (isVi ? "Bỏ ghim khỏi thanh trên" : "Unpin from bar") : (isVi ? "Ghim lên thanh trên" : "Pin to bar")}
                              className={cn(
                                "flex items-center justify-center size-8 rounded hover:bg-background/80 transition-opacity cursor-pointer pointer-fine:size-4",
                                isPinned
                                  ? "text-primary opacity-100"
                                  : "text-muted-foreground/50 opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 hover:text-foreground"
                              )}
                            >
                              <IconMorph
                                active={isPinned}
                                iconOn={<PinIcon className="size-2.5 fill-current" />}
                                iconOff={<PinIcon className="size-2.5" />}
                                className="size-4"
                              />
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </HoverCardContent>
      </HoverCard>
    </div>
  );
}

export const TimeframeBar = memo(TimeframeBarImpl);
