"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import {
  ChevronDownIcon,
  CrosshairIcon,
  HistoryIcon,
  LayersIcon,
  ArrowRightIcon,
  TrendingUpIcon,
  RotateCcwIcon,
  ExternalLinkIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import {
  type TradeOverlayConfig,
  DEFAULT_TRADE_OVERLAY_CONFIG,
} from "@/lib/desk/trade-overlays";

export type TradeOverlayTogglesProps = {
  config: TradeOverlayConfig;
  onChange: (next: Partial<TradeOverlayConfig>) => void;
  openPositionsCount?: number;
  historyTradesCount?: number;
  symbol?: string;
  className?: string;
  compact?: boolean;
  dropDirection?: "up" | "down";
  onOpenTradesWindow?: () => void;
};

const HISTORY_LIMIT_OPTIONS = [5, 10, 25, 50] as const;
export function TradeOverlayToggles({
  config,
  onChange,
  openPositionsCount = 0,
  historyTradesCount = 0,
  symbol,
  className,
  compact = false,
  dropDirection = "up",
  onOpenTradesWindow,
}: TradeOverlayTogglesProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [openDropdown, setOpenDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const isAnyActive = config.showPositions || config.showHistory;

  // Button label summary
  const buttonLabel = useMemo(() => {
    if (!isAnyActive) {
      return isVi ? "Ẩn lệnh" : "Trades Off";
    }

    const parts: string[] = [];
    if (config.showPositions && openPositionsCount > 0) {
      parts.push(`${openPositionsCount} ${isVi ? "mở" : "open"}`);
    }
    if (config.showHistory && historyTradesCount > 0) {
      parts.push(`${historyTradesCount} ${isVi ? "cũ" : "hist"}`);
    }

    if (parts.length > 0) {
      return parts.join(" • ");
    }

    if (config.showPositions && config.showHistory) {
      return isVi ? "Vị thế & Lịch sử" : "All Overlays";
    }
    if (config.showPositions) {
      return isVi ? "Vị thế mở" : "Positions";
    }
    return isVi ? "Lịch sử" : "History";
  }, [isAnyActive, config.showPositions, config.showHistory, openPositionsCount, historyTradesCount, isVi]);

  const handleResetDefaults = () => {
    onChange(DEFAULT_TRADE_OVERLAY_CONFIG);
  };

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-block text-left select-none", className)}
      role="group"
      aria-label="Trade Overlays Toggles"
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpenDropdown((v) => !v)}
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold tracking-tight transition-all border backdrop-blur-md cursor-pointer",
          openDropdown
            ? "bg-primary/20 text-primary border-primary/50 shadow-sm ring-1 ring-primary/30"
            : isAnyActive
            ? "bg-primary/10 text-primary border-primary/35 hover:bg-primary/15"
            : "bg-muted/30 text-muted-foreground border-border/50 hover:bg-muted/50 hover:text-foreground"
        )}
        aria-expanded={openDropdown}
        title={isVi ? "Tùy chọn hiển thị vị thế và lịch sử lệnh trên biểu đồ" : "Trade & History Overlays"}
      >
        <LayersIcon className="size-3.5 shrink-0" />

        {!compact && (
          <span className="hidden sm:inline font-mono text-[11px]">
            {isVi ? "Lệnh" : "Trades"} {buttonLabel ? `(${buttonLabel})` : ""}
          </span>
        )}

        {compact && (
          <span className="font-mono text-[11px]">
            {openPositionsCount + historyTradesCount > 0 ? (
              `${openPositionsCount + historyTradesCount}`
            ) : isVi ? (
              "Lệnh"
            ) : (
              "Trades"
            )}
          </span>
        )}

        <ChevronDownIcon
          className={cn(
            "size-3 text-muted-foreground/70 transition-transform duration-200 shrink-0",
            openDropdown && "rotate-180 text-primary"
          )}
        />
      </button>

      {/* Popover Dropdown Panel */}
      {openDropdown && (
        <div
          className={cn(
            "absolute right-0 z-50 flex w-[330px] max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-2xl p-3.5 text-popover-foreground shadow-[var(--glass-shadow-elevated)] font-sans border border-border/70 bg-popover/95 backdrop-blur-xl animate-in fade-in-50 zoom-in-95",
            dropDirection === "up" ? "bottom-full mb-1.5" : "top-full mt-1.5"
          )}
        >
          <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
            <div className="flex items-center gap-1.5">
              <LayersIcon className="size-4 text-primary" />
              <span className="text-xs font-bold text-foreground">
                {isVi ? "Lớp Phủ Vị Thế & Lịch Sử" : "Trade Overlays"}
              </span>
            </div>
            {symbol && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground font-semibold">
                {symbol}
              </span>
            )}
          </div>

          {/* Overlay Density Selector */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                <SparklesIcon className="size-3 text-amber-400" />
                {isVi ? "Kiểu hiển thị" : "Display Density"}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono uppercase">
                {config.density}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-muted/40 border border-border/50">
              {(["sleek", "compact", "detailed"] as const).map((mode) => {
                const active = config.density === mode;
                const label =
                  mode === "sleek"
                    ? isVi ? "Gọn gàng" : "Sleek"
                    : mode === "compact"
                    ? isVi ? "Tối giản" : "Compact"
                    : isVi ? "Đầy đủ" : "Detailed";
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChange({ density: mode })}
                    className={cn(
                      "h-6 rounded-md text-[11px] font-medium transition-all cursor-pointer",
                      active
                        ? "bg-background text-foreground shadow-xs font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 1: Open Positions */}
          <div className="flex flex-col gap-2 rounded-xl bg-muted/20 border border-border/40 p-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CrosshairIcon className="size-3.5 text-emerald-500 shrink-0" />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground leading-tight">
                    {isVi ? "Vị thế đang mở" : "Open Positions"}
                  </span>
                  <span className="text-[10.5px] text-muted-foreground leading-tight">
                    {isVi
                      ? "Mức Entry, SL, TP & điểm vào lệnh"
                      : "Entry, SL, TP lines & entry marker"}
                  </span>
                </div>
              </div>
              <Switch
                size="sm"
                checked={config.showPositions}
                onCheckedChange={(checked) =>
                  onChange({ showPositions: checked })
                }
              />
            </div>

            {config.showPositions && (
              <div className="flex flex-col gap-2 pt-1 border-t border-border/30">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">
                    {isVi ? "Số vị thế hiện tại" : "Active positions"}:
                  </span>
                  <span className="font-mono font-semibold text-emerald-400">
                    {openPositionsCount} {isVi ? "lệnh" : "trades"}
                  </span>
                </div>
                {/* Sub-toggle: Position HUD */}
                <div className="flex items-center justify-between pl-1">
                  <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                    <LayersIcon className="size-3 text-muted-foreground/70" />
                    {isVi ? "Thẻ vị thế góc biểu đồ" : "On-Chart Position HUD"}
                  </span>
                  <Switch
                    size="sm"
                    checked={config.showPositionHud !== false}
                    onCheckedChange={(checked) =>
                      onChange({ showPositionHud: checked })
                    }
                  />
                </div>

                {/* Sub-toggle: SL/TP levels */}
                <div className="flex items-center justify-between pl-1">
                  <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                    <ShieldCheckIcon className="size-3 text-muted-foreground/70" />
                    {isVi ? "Hiển thị đường SL & TP" : "Show SL & TP lines"}
                  </span>
                  <Switch
                    size="sm"
                    checked={config.showSlTp !== false}
                    onCheckedChange={(checked) =>
                      onChange({ showSlTp: checked })
                    }
                  />
                </div>

                {/* Sub-toggle: Entry Line Style */}
                <div className="flex items-center justify-between pl-1">
                  <span className="text-[11px] text-muted-foreground">
                    {isVi ? "Đường giá vào lệnh:" : "Entry line:"}
                  </span>
                  <div className="inline-flex rounded-md bg-muted/40 p-0.5 text-[10px] border border-border/40">
                    <button
                      type="button"
                      onClick={() => onChange({ entryStyle: "ray" })}
                      className={cn(
                        "px-2 py-0.5 rounded font-medium transition-colors cursor-pointer",
                        config.entryStyle === "ray"
                          ? "bg-background text-foreground font-semibold shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {isVi ? "Đoạn ray" : "Ray"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ entryStyle: "full" })}
                      className={cn(
                        "px-2 py-0.5 rounded font-medium transition-colors cursor-pointer",
                        config.entryStyle === "full"
                          ? "bg-background text-foreground font-semibold shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {isVi ? "Vô tận" : "Full"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          {/* Section 2: Trade History */}
          <div className="flex flex-col gap-2.5 rounded-xl bg-muted/20 border border-border/40 p-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HistoryIcon className="size-3.5 text-primary shrink-0" />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground leading-tight">
                    {isVi ? "Lịch sử lệnh đã đóng" : "Trade History"}
                  </span>
                  <span className="text-[10.5px] text-muted-foreground leading-tight">
                    {isVi
                      ? "Điểm vào/thoát lệnh & kết quả PnL"
                      : "Entry/exit markers & PnL"}
                  </span>
                </div>
              </div>
              <Switch
                size="sm"
                checked={config.showHistory}
                onCheckedChange={(checked) =>
                  onChange({ showHistory: checked })
                }
              />
            </div>

            {config.showHistory && (
              <div className="flex flex-col gap-2 pt-1 border-t border-border/30">
                {/* Sub-toggle: Connecting Lines */}
                <div className="flex items-center justify-between pl-1">
                  <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                    <ArrowRightIcon className="size-3 text-muted-foreground/70" />
                    {isVi ? "Đoạn nối Vào ➔ Thoát" : "Entry ➔ Exit lines"}
                  </span>
                  <Switch
                    size="sm"
                    checked={config.showHistoryLines}
                    onCheckedChange={(checked) =>
                      onChange({ showHistoryLines: checked })
                    }
                  />
                </div>

                {/* Sub-toggle: PnL Labels */}
                {config.showHistoryLines && (
                  <div className="flex items-center justify-between pl-1">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                      <TrendingUpIcon className="size-3 text-muted-foreground/70" />
                      {isVi ? "Hiển thị nhãn PnL (+$/-$)" : "Show PnL labels"}
                    </span>
                    <Switch
                      size="sm"
                      checked={config.showHistoryPnlLabel}
                      onCheckedChange={(checked) =>
                        onChange({ showHistoryPnlLabel: checked })
                      }
                    />
                  </div>
                )}

                {/* History Limit Pills */}
                <div className="flex flex-col gap-1 pl-1 pt-1">
                  <span className="text-[10.5px] text-muted-foreground/80 font-medium">
                    {isVi ? "Giới hạn số lệnh cũ:" : "History limit:"}
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {HISTORY_LIMIT_OPTIONS.map((limit) => {
                      const isSelected = config.historyLimit === limit;
                      return (
                        <button
                          key={limit}
                          type="button"
                          onClick={() => onChange({ historyLimit: limit })}
                          className={cn(
                            "h-6 rounded-md text-[11px] font-mono font-semibold transition-all border cursor-pointer",
                            isSelected
                              ? "bg-primary text-primary-foreground border-primary shadow-xs"
                              : "bg-muted/40 text-muted-foreground border-border/50 hover:bg-muted/70 hover:text-foreground"
                          )}
                        >
                          {limit}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Trade count footer */}
                <div className="flex items-center justify-between pt-1 text-[10.5px] text-muted-foreground">
                  <span>{isVi ? "Tổng lệnh lịch sử cặp này:" : "Available history:"}</span>
                  <span className="font-mono font-semibold text-foreground">
                    {historyTradesCount}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Action: Open Trades Window Button */}
          {onOpenTradesWindow && (
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(false);
                onOpenTradesWindow();
              }}
              className="flex items-center justify-center gap-1.5 w-full rounded-xl py-2 px-3 bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 text-xs font-semibold transition-all cursor-pointer shadow-xs active:scale-[0.98]"
            >
              <ExternalLinkIcon className="size-3.5" />
              <span>{isVi ? "Mở Cửa Sổ Quản Lý Lệnh" : "Open Trades Window"}</span>
            </button>
          )}

          {/* Footer Reset Button */}
          <div className="flex items-center justify-between pt-1 border-t border-border/40 text-[11px]">
            <span className="text-muted-foreground/70 text-[10px]">
              {isVi ? "Tự động lưu vào trình duyệt" : "Auto-saved to localStorage"}
            </span>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <RotateCcwIcon className="size-3" />
              <span>{isVi ? "Mặc định" : "Reset"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
