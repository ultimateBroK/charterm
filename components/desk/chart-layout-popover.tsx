"use client";

import { InfoIcon } from "lucide-react";
import { Popover } from "@/components/panelui/popover";
import { Switch } from "@/components/panelui/switch";
import { cn } from "@/lib/utils";
import type {
  ChartLayoutMode,
  ChartLayoutPrefs,
  ChartLayoutSync,
} from "@/lib/desk/chart-layout";

function LayoutGlyph({ mode, className }: { mode: ChartLayoutMode; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 16"
      width="20"
      height="16"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <rect
        x="1.25"
        y="1.25"
        width="17.5"
        height="13.5"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      {mode === "split-vertical" ? (
        <line x1="10" y1="1.5" x2="10" y2="14.5" stroke="currentColor" strokeWidth="1.35" />
      ) : null}
      {mode === "split-horizontal" ? (
        <line x1="1.5" y1="8" x2="18.5" y2="8" stroke="currentColor" strokeWidth="1.35" />
      ) : null}
    </svg>
  );
}

type SyncRowDef = {
  key: keyof ChartLayoutSync;
  labelEn: string;
  labelVi: string;
  hintEn: string;
  hintVi: string;
};

const SYNC_ROWS: readonly SyncRowDef[] = [
  {
    key: "symbol",
    labelEn: "Symbol",
    labelVi: "Mã giao dịch",
    hintEn: "Keep both charts on the same instrument symbol.",
    hintVi: "Đồng bộ cùng một mã giao dịch trên cả 2 biểu đồ.",
  },
  {
    key: "interval",
    labelEn: "Interval",
    labelVi: "Khung thời gian",
    hintEn: "Keep both charts on the same timeframe interval.",
    hintVi: "Đồng bộ cùng khung thời gian trên cả 2 biểu đồ.",
  },
  {
    key: "crosshair",
    labelEn: "Crosshair",
    labelVi: "Đường chữ thập",
    hintEn: "Mirror the vertical time crosshair across both charts.",
    hintVi: "Đồng bộ đường thời gian chữ thập giữa 2 biểu đồ.",
  },
  {
    key: "time",
    labelEn: "Time",
    labelVi: "Thời gian",
    hintEn: "Scroll both charts to the same center timestamp while keeping each chart's zoom.",
    hintVi: "Cuộn 2 biểu đồ về cùng mốc thời gian trung tâm, giữ nguyên độ zoom riêng.",
  },
  {
    key: "dateRange",
    labelEn: "Date range",
    labelVi: "Khoảng thời gian",
    hintEn: "Match the exact visible UTC date span on both charts (overrides Time center).",
    hintVi: "Khớp chính xác khoảng thời gian hiển thị trên cả 2 biểu đồ (ưu tiên hơn Thời gian).",
  },
  {
    key: "drawings",
    labelEn: "Drawings",
    labelVi: "Công cụ vẽ",
    hintEn: "Mirror drawings live across both charts when viewing the same symbol.",
    hintVi: "Đồng bộ hình vẽ trực tiếp giữa 2 biểu đồ khi cùng mã giao dịch.",
  },
];

export type ChartLayoutPanelContentProps = {
  prefs: ChartLayoutPrefs;
  onModeChange: (mode: ChartLayoutMode) => void;
  onSyncChange: (key: keyof ChartLayoutSync, checked: boolean) => void;
  isCompactMobile: boolean;
  isVi: boolean;
};

export function ChartLayoutPanelContent({
  prefs,
  onModeChange,
  onSyncChange,
  isCompactMobile,
  isVi,
}: ChartLayoutPanelContentProps) {
  const modeButtonClass = (active: boolean) =>
    cn(
      "inline-flex h-8 w-9 items-center justify-center rounded-lg border transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active
        ? "border-foreground bg-foreground text-background shadow-none"
        : "border-transparent text-muted-foreground hover:border-border/80 hover:bg-foreground/[0.06] hover:text-foreground dark:hover:bg-white/[0.08]",
    );

  return (
    <div className="flex flex-col text-xs select-none">
      {/* Row 1: Single chart */}
      <div className="flex items-center gap-3 px-3 py-2 border-b border-border/60 dark:border-white/[0.08]">
        <span className="w-3 font-mono text-[11px] text-muted-foreground tabular-nums">1</span>
        <button
          type="button"
          data-testid="layout-mode-single"
          aria-pressed={prefs.mode === "single"}
          aria-label={isVi ? "1 biểu đồ" : "Single chart"}
          title={isVi ? "1 biểu đồ" : "Single chart"}
          onClick={() => onModeChange("single")}
          className={modeButtonClass(prefs.mode === "single")}
        >
          <LayoutGlyph mode="single" />
        </button>
      </div>

      {/* Row 2: 2 charts (side-by-side or stacked) */}
      <div className="flex items-center gap-3 px-3 py-2 border-b border-border/60 dark:border-white/[0.08]">
        <span className="w-3 font-mono text-[11px] text-muted-foreground tabular-nums">2</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="layout-mode-split-vertical"
            aria-pressed={prefs.mode === "split-vertical"}
            aria-label={
              isVi
                ? "2 biểu đồ chia dọc (trái / phải)"
                : "2 charts side-by-side"
            }
            title={
              isVi
                ? isCompactMobile
                  ? "Chia dọc (màn hình hẹp tự xếp dọc)"
                  : "2 biểu đồ chia trái / phải"
                : isCompactMobile
                  ? "Side-by-side (auto-stacks on narrow screens)"
                  : "2 charts side-by-side"
            }
            onClick={() => onModeChange("split-vertical")}
            className={modeButtonClass(prefs.mode === "split-vertical")}
          >
            <LayoutGlyph mode="split-vertical" />
          </button>
          <button
            type="button"
            data-testid="layout-mode-split-horizontal"
            aria-pressed={prefs.mode === "split-horizontal"}
            aria-label={
              isVi
                ? "2 biểu đồ chia ngang (trên / dưới)"
                : "2 charts stacked"
            }
            title={
              isVi
                ? "2 biểu đồ chia trên / dưới"
                : "2 charts stacked vertically"
            }
            onClick={() => onModeChange("split-horizontal")}
            className={modeButtonClass(prefs.mode === "split-horizontal")}
          >
            <LayoutGlyph mode="split-horizontal" />
          </button>
        </div>
      </div>

      {isCompactMobile && prefs.mode === "split-vertical" ? (
        <p className="px-3 pt-2 text-[11px] leading-snug text-muted-foreground">
          {isVi
            ? "Màn hình hẹp sẽ tự xếp dọc 2 biểu đồ để dễ đọc nến."
            : "Narrow screens auto-stack the 2 charts vertically."}
        </p>
      ) : null}

      {/* Sync in layout section */}
      <div className="px-3 pt-2.5 pb-1">
        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          {isVi ? "ĐỒNG BỘ TRONG BỐ CỤC" : "SYNC IN LAYOUT"}
        </p>
      </div>

      <div className="flex flex-col pb-1.5">
        {SYNC_ROWS.map((row) => {
          const label = isVi ? row.labelVi : row.labelEn;
          const hint = isVi ? row.hintVi : row.hintEn;
          const checked = prefs.sync[row.key];
          return (
            <div
              key={row.key}
              className="flex items-center justify-between gap-3 px-3 py-1.5 hover:bg-foreground/[0.03] dark:hover:bg-white/[0.04]"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[13px] leading-tight text-foreground/90 truncate">
                  {label}
                </span>
                <span
                  role="img"
                  aria-label={hint}
                  title={hint}
                  className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground/70 hover:text-foreground transition-colors"
                >
                  <InfoIcon className="size-3" aria-hidden="true" />
                </span>
              </div>
              <Switch
                size="sm"
                color="primary"
                checked={checked}
                label={label}
                data-testid={`layout-sync-${row.key}`}
                onCheckedChange={(next) => onSyncChange(row.key, next)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type ChartLayoutPopoverProps = ChartLayoutPanelContentProps & {
  className?: string;
};

export function ChartLayoutPopover({
  prefs,
  onModeChange,
  onSyncChange,
  isCompactMobile,
  isVi,
  className,
}: ChartLayoutPopoverProps) {
  const triggerLabel = isVi
    ? `Bố cục biểu đồ (${prefs.mode === "single" ? "1 khung" : "2 khung"})`
    : `Chart layout (${prefs.mode === "single" ? "1 pane" : "2 panes"})`;

  return (
    <Popover>
      <Popover.Trigger
        render={
          <button
            type="button"
            data-testid="chart-layout-trigger"
            aria-label={triggerLabel}
            title={triggerLabel}
            className={cn(
              "inline-flex size-(--toolbar-item,1.75rem) shrink-0 items-center justify-center rounded-(--toolbar-radius,0.5rem) border border-transparent text-foreground/85 transition-colors touch-manipulation hover:bg-foreground/[0.06] hover:text-foreground dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:bg-foreground/[0.08] data-[popup-open]:text-primary",
              prefs.mode !== "single" && "text-primary",
              className,
            )}
          />
        }
      >
        <LayoutGlyph mode={prefs.mode} className="w-[17px] h-[14px]" />
      </Popover.Trigger>
      <Popover.Content
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-60 p-0 rounded-xl overflow-hidden"
      >
        <ChartLayoutPanelContent
          prefs={prefs}
          onModeChange={onModeChange}
          onSyncChange={onSyncChange}
          isCompactMobile={isCompactMobile}
          isVi={isVi}
        />
      </Popover.Content>
    </Popover>
  );
}
