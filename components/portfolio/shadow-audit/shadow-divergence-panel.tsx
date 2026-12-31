"use client";

import { ChevronRight, FlaskConical, Scale, Search, X } from "lucide-react";
import type { BehavioralAuditReport, ShadowTradeComparison } from "@/lib/desk/behavioral-bias-engine";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { DirectionBadge, PnlDisplay } from "@/components/trading/trading-atoms";
import { formatCurrency } from "@/lib/common/formatting";
import { useDisplayTimezone } from "@/lib/time/use-display-timezone";
import { cn } from "@/lib/utils";
import { formatTradeTimeWindow, RuleBadge, type SortMode } from "./shared";

function formatDurationClock(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function resolveCompactDiagnosis(
  reasonText: string,
  isDisciplined: boolean,
  hasDelta: boolean,
  isVi: boolean,
): string {
  const lower = reasonText.toLowerCase();
  if (isDisciplined && !hasDelta) {
    if (
      lower.includes("no predefined sl/tp") ||
      lower.includes("no stop loss") ||
      lower.includes("chưa đặt cắt lỗ") ||
      lower.includes("không có mức sl/tp")
    ) {
      if (lower.includes("no post-exit") || lower.includes("hoặc không có dữ liệu nến")) {
        return isVi ? "Thiếu cắt lỗ / dữ liệu nến" : "No stop loss or candle data";
      }
      return isVi ? "Chưa đặt cắt lỗ" : "No stop loss";
    }
    if (
      lower.includes("no post-exit") ||
      lower.includes("no candle") ||
      lower.includes("thiếu dữ liệu nến")
    ) {
      return isVi ? "Thiếu dữ liệu nến" : "No candle data";
    }
    return isVi ? "Đúng kế hoạch" : "On plan";
  }
  return reasonText;
}

export interface ShadowDivergencePanelProps {
  report: BehavioralAuditReport;
  sortedComparisons: ShadowTradeComparison[];
  visibleComparisons: ShadowTradeComparison[];
  heroTotals: {
    actual: number;
    shadow: number;
    delta: number;
    violations: number;
    count: number;
  };
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortMode: SortMode;
  onSortModeChange: (mode: SortMode) => void;
  showAllRows: boolean;
  onToggleShowAllRows: () => void;
  isDemo: boolean;
  hasTrades: boolean;
  isPropr?: boolean;
  isVi: boolean;
  onSelectTrade: (ticket: number) => void;
  onSwitchToDemo: () => void;
  className?: string;
}

export function ShadowDivergencePanel({
  report,
  sortedComparisons,
  visibleComparisons,
  heroTotals,
  searchQuery,
  onSearchChange,
  sortMode,
  onSortModeChange,
  showAllRows,
  onToggleShowAllRows,
  isDemo,
  hasTrades,
  isPropr = false,
  isVi,
  onSelectTrade,
  onSwitchToDemo,
  className,
}: ShadowDivergencePanelProps) {
  const tz = useDisplayTimezone();
  const columns =
    "grid grid-cols-3 @[44rem]:grid-cols-[minmax(236px,1.7fr)_minmax(96px,0.75fr)_repeat(3,minmax(68px,0.6fr))_1rem] @[52rem]:grid-cols-[minmax(238px,1.75fr)_minmax(140px,1.15fr)_minmax(96px,0.7fr)_repeat(3,minmax(70px,0.6fr))_1rem] items-center gap-x-3 gap-y-1.5";
  const actualLabel = isVi ? "Thực tế" : "Actual";
  const deltaLabel = isVi ? "Chênh lệch" : "Difference";
  const sizeLabel = isVi ? "Khối lượng / Giữ" : "Size / Duration";
  const diagnosisLabel = isVi ? "Chẩn đoán" : "Diagnosis";
  return (
    <Frame
      variant="band"
      data-shadow-hero-table
      className={cn("min-w-0 flex flex-col rounded-2xl border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black shadow-none xl:h-full xl:min-h-0", className)}
    >
      <Frame.Header className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <Scale className="size-4 shrink-0" />
          <Frame.Title className="text-sm font-semibold text-foreground whitespace-normal">
            {isVi ? "Lệnh nào lệch bao nhiêu" : "Per-Trade Shadow Divergence"}
          </Frame.Title>
          <Badge variant="secondary" size="sm" className="font-mono tabular-nums shrink-0">
            {sortedComparisons.length}
          </Badge>
          {report.summary.replayVerifiedCount > 0 && (
            <span className="hidden sm:inline text-micro text-muted-foreground whitespace-nowrap">
              {isVi
                ? `Đối chiếu nến 30 phút (${report.summary.replayVerifiedCount}/${report.summary.totalTrades})`
                : `Verified on 30-minute candles (${report.summary.replayVerifiedCount}/${report.summary.totalTrades})`}
            </span>
          )}
        </div>

        <Frame.Action className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0">
          {/* Quick symbol / ticket search */}
          <div className="relative flex items-center flex-1 min-w-[130px] sm:flex-none">
            <Search className="size-3 absolute left-2.5 text-muted-foreground/70 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={isVi ? "Mã / #ticket" : "Symbol / #ticket"}
              aria-label={isVi ? "Tìm theo mã hoặc ticket" : "Filter by symbol or ticket"}
              className="h-7 w-full sm:w-44 rounded-lg border border-border/70 bg-background pl-7 pr-6 text-micro font-mono text-foreground placeholder:text-muted-foreground/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {searchQuery && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => onSearchChange("")}
                aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
                className="absolute right-0.5 size-6 text-muted-foreground"
              >
                <X className="size-3" />
              </Button>
            )}
          </div>

          <ButtonGroup
            aria-label={isVi ? "Sắp xếp" : "Sort order"}
            className="max-w-full flex-wrap"
          >
            {(
              [
                { id: "recent", label: isVi ? "Mới nhất" : "Newest" },
                { id: "oldest", label: isVi ? "Cũ nhất" : "Oldest" },
                { id: "delta", label: isVi ? "Lệch lớn" : "Largest Gap" },
                { id: "actual", label: isVi ? "Lợi nhuận" : "Profit" },
              ] as const
            ).map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                size="xs"
                aria-pressed={sortMode === item.id}
                onClick={() => onSortModeChange(item.id)}
                className="h-6 px-2 text-micro font-medium shrink-0"
              >
                {item.label}
              </Button>
            ))}
          </ButtonGroup>

          {sortedComparisons.length > 10 && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onToggleShowAllRows}
              className="h-7 px-2.5 text-micro font-mono font-medium shrink-0"
            >
              {showAllRows
                ? "Top 10"
                : isVi
                  ? `Tất cả (${sortedComparisons.length})`
                  : `All (${sortedComparisons.length})`}
            </Button>
          )}
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="@container p-0 flex-1 min-h-0 flex flex-col overflow-hidden">
        {visibleComparisons.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2.5 p-8 text-center text-xs text-muted-foreground">
            {!isDemo && !hasTrades ? (
              <>
                <p>
                  {isPropr
                    ? isVi
                      ? "Tài khoản Propr hiện chưa có lịch sử lệnh đóng để đối soát."
                      : "Live Propr account currently has no closed trade history to audit."
                    : isVi
                      ? "Tài khoản MT5 hiện chưa có lịch sử lệnh đóng để đối soát."
                      : "Live MT5 account currently has no closed trade history to audit."}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onSwitchToDemo}
                  className="h-7 px-3 rounded-full text-micro gap-1.5 border-foreground/[0.16] dark:border-white/[0.18] bg-foreground/[0.06] dark:bg-white/[0.08] text-foreground hover:not-disabled:bg-foreground/[0.10] dark:hover:not-disabled:bg-white/[0.12]"
                >
                  <FlaskConical className="size-3" />
                  <span>{isVi ? "Xem dữ liệu mẫu đối soát" : "View Sample Audit"}</span>
                </Button>
              </>
            ) : (
              <p>
                {isVi
                  ? "Không có lệnh nào khớp bộ lọc hiện tại."
                  : "No trades match the selected filter."}
              </p>
            )}
          </div>
        ) : (
          <div
            role="region"
            aria-label={isVi ? "Đối chiếu Shadow Audit" : "Shadow audit ledger"}
            tabIndex={0}
            className="min-h-0 flex-1 overflow-y-auto scrollbar-thin divide-y divide-border/50 text-xs"
          >
            <div className={cn(columns, "sticky top-0 z-10 hidden bg-card dark:bg-black border-b border-border/50 dark:border-white/[0.09] px-3 py-2 text-micro font-medium text-muted-foreground @[44rem]:grid")}>
              <span>{isVi ? "Lệnh (Mở - Đóng)" : "Trade Window"}</span>
              <span className="hidden @[52rem]:block">{diagnosisLabel}</span>
              <span>{sizeLabel}</span>
              <span className="text-right">{actualLabel}</span>
              <span className="text-right">Shadow</span>
              <span className="text-right">{deltaLabel}</span>
              <span aria-hidden="true" />
            </div>
            {visibleComparisons.map((row, idx) => {
              const isDisciplined = !row.ruleViolated;
              const isViolation =
                row.ruleViolated !== null && row.ruleViolated !== "ProtectiveExit";
              const reasonText = isVi ? row.reasonVi : row.reasonEn;
              const hasDelta = Math.abs(row.deltaPnl) >= 0.05;
              const deltaSign = row.deltaPnl > 0.005 ? "+" : "";
              const isSkippedLuckyWin =
                row.ruleViolated === "Revenge" && row.actualPnl > 0 && row.deltaPnl < 0;
              const isBeatShadow =
                row.ruleViolated === "ProtectiveExit" ||
                (!row.ruleViolated && row.deltaPnl < 0);
              const isSevere =
                row.ruleViolated === "Revenge" || row.ruleViolated === "Disposition";
              const timeWindow = formatTradeTimeWindow(row.openTime, row.closeTime, tz.iana);

              return (
                <button
                  key={`${row.ticket}-${row.closeTime ?? ""}-${idx}`}
                  type="button"
                  onClick={() => onSelectTrade(row.ticket)}
                  className={cn(
                    "block w-full text-left px-3 py-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    isViolation
                      ? isSevere
                        ? "hover:bg-foreground/[0.025] dark:hover:bg-white/[0.03] shadow-[inset_2px_0_0_color-mix(in_oklab,var(--bear)_55%,transparent)]"
                        : "hover:bg-foreground/[0.025] dark:hover:bg-white/[0.03] shadow-[inset_2px_0_0_color-mix(in_oklab,var(--warn)_50%,transparent)]"
                      : "hover:bg-foreground/[0.025] dark:hover:bg-white/[0.03]",
                  )}
                >
                  <div className={cn(columns, "font-mono tabular-nums")}>
                    <div className="col-span-2 @[44rem]:col-span-1 min-w-0">
                      <div className="flex flex-nowrap items-center gap-1.5 min-w-0">
                        <DirectionBadge type={row.type} size="sm" className="shrink-0" />
                        <strong className="shrink-0 whitespace-nowrap">{row.symbol}</strong>
                        <span className="text-micro text-muted-foreground whitespace-nowrap truncate">#{row.ticket}</span>
                      </div>
                      <div
                        className="mt-0.5 text-micro text-muted-foreground whitespace-nowrap truncate"
                        title={timeWindow}
                      >
                        {timeWindow}
                      </div>
                    </div>
                    <div className="hidden @[52rem]:flex flex-col items-start gap-1 min-w-0 font-sans text-caption">
                      <RuleBadge rule={row.ruleViolated} isVi={isVi} />
                      <span className="w-full truncate whitespace-nowrap text-micro text-muted-foreground" title={resolveCompactDiagnosis(reasonText, isDisciplined, hasDelta, isVi)}>
                        {resolveCompactDiagnosis(reasonText, isDisciplined, hasDelta, isVi)}
                      </span>
                    </div>
                    <div className="text-right @[44rem]:text-left whitespace-nowrap">
                      <div>{row.volume.toFixed(2)} {isVi ? "lô" : "lots"}</div>
                      <div className="mt-0.5 text-micro text-muted-foreground whitespace-nowrap">
                        {formatDurationClock(row.actualDurationMin)}
                        {row.shadowDurationMin !== row.actualDurationMin && (
                          row.shadowDurationMin === 0 ? " / Skip" : ` / ${formatDurationClock(row.shadowDurationMin)}`
                        )}
                      </div>
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <span className="block font-sans text-micro text-muted-foreground @[44rem]:sr-only">{actualLabel}</span>
                      <PnlDisplay value={row.actualPnl} size="xs" className="max-w-full whitespace-nowrap" />
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <span className="block font-sans text-micro text-muted-foreground @[44rem]:sr-only">Shadow</span>
                      <PnlDisplay value={row.shadowPnl} size="xs" className="max-w-full whitespace-nowrap" />
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <span className="block font-sans text-micro text-muted-foreground @[44rem]:sr-only">{deltaLabel}</span>
                      <span className={cn(
                        "whitespace-nowrap",
                        !hasDelta || isSkippedLuckyWin ? "text-muted-foreground"
                          : isBeatShadow ? "text-bull font-semibold"
                          : row.deltaPnl > 0 ? "text-warn font-semibold" : "text-muted-foreground",
                      )}>
                        {deltaSign}{formatCurrency(row.deltaPnl)}
                      </span>
                    </div>
                    <div className="hidden @[44rem]:flex justify-end">
                      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-start gap-2 text-caption @[52rem]:hidden">
                    <RuleBadge rule={row.ruleViolated} isVi={isVi} />
                    <span className="min-w-0 flex-1 whitespace-normal text-muted-foreground [overflow-wrap:anywhere]">
                      {resolveCompactDiagnosis(reasonText, isDisciplined, hasDelta, isVi)}
                    </span>
                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground @[44rem]:hidden" />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-2 border-t border-border/60 text-caption">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-baseline gap-1.5">
              <span className="text-muted-foreground">{isVi ? "Tổng lệch:" : "Total Difference:"}</span>
              <span
                className={cn(
                  "font-mono tabular-nums font-semibold",
                  heroTotals.delta > 0
                    ? "text-warn"
                    : heroTotals.delta < 0
                      ? "text-bull"
                      : "text-foreground",
                )}
              >
                <RollingNumber
                  value={heroTotals.delta}
                  format={{
                    style: "currency",
                    currency: "USD",
                    signDisplay: "exceptZero",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }}
                  duration={340}
                />
              </span>
            </span>
            <span className="inline-flex items-baseline gap-1.5">
              <span className="text-muted-foreground">{isVi ? "Thực tế:" : "Actual:"}</span>
              <PnlDisplay value={heroTotals.actual} size="sm" animated />
            </span>
            <span className="inline-flex items-baseline gap-1.5">
              <span className="text-muted-foreground">Shadow:</span>
              <PnlDisplay value={heroTotals.shadow} size="sm" animated />
            </span>
          </div>

          <div className="text-micro text-muted-foreground inline-flex flex-wrap items-baseline gap-2">
            {sortedComparisons.length !== report.summary.totalTrades && (
              <span className="mr-1 text-foreground/80 inline-flex items-baseline gap-1">
                <span>{isVi ? "Đang lọc" : "Showing"}</span>
                <span className="font-mono tabular-nums">
                  <RollingNumber
                    value={sortedComparisons.length}
                    format={{ maximumFractionDigits: 0 }}
                    duration={240}
                  />
                  /{report.summary.totalTrades}
                </span>
              </span>
            )}
            <span className="inline-flex items-baseline gap-1">
              <span>{isVi ? "Lệnh chuẩn:" : "Clean Rate:"}</span>
              <span className="font-mono tabular-nums font-semibold text-foreground">
                <RollingNumber
                  value={report.summary.disciplineRate / 100}
                  format={{ style: "percent", maximumFractionDigits: 0 }}
                  duration={320}
                />
              </span>
            </span>
            <span className="inline-flex items-baseline gap-1">
              <span className="font-mono tabular-nums">
                <RollingNumber
                  value={report.summary.violationCount}
                  format={{ maximumFractionDigits: 0 }}
                  duration={260}
                />
                /{report.summary.totalTrades}
              </span>
              <span>{isVi ? "vi phạm" : "violations"}</span>
            </span>
          </div>
        </div>
      </Frame.Panel>
    </Frame>
  );
}
