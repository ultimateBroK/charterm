"use client";

import { ChevronRight, FlaskConical, Scale, Search, X } from "lucide-react";
import type { BehavioralAuditReport, ShadowTradeComparison } from "@/lib/desk/behavioral-bias-engine";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { RollingNumber } from "@/components/panelui/rolling-number";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { DirectionBadge, PnlDisplay } from "@/components/trading/trading-atoms";
import { formatCurrency } from "@/lib/common/formatting";
import { cn } from "@/lib/utils";
import { formatTradeTimeWindow, RuleBadge, type SortMode } from "./shared";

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

/**
 * Hero Per-Trade Shadow Divergence ledger wrapped in PanelUI Frame + Table.
 * Mutes zero-delta noise so discipline breaches and $ leakage stand out at a glance.
 */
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
  return (
    <Frame
      variant="band"
      data-shadow-hero-table
      className={cn("min-w-0 flex flex-col lg:h-full lg:min-h-0", className)}
    >
      <Frame.Header className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Scale className="size-4 text-primary shrink-0" />
          <Frame.Title className="text-sm font-semibold text-foreground whitespace-normal">
            {isVi ? "Lệnh nào lệch bao nhiêu" : "Per-Trade Shadow Divergence"}
          </Frame.Title>
          <Badge variant="secondary" size="sm" className="font-mono tabular-nums shrink-0">
            {sortedComparisons.length}
          </Badge>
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
            className="max-w-full overflow-x-auto scrollbar-none shrink-0"
          >
            {(
              [
                { id: "recent", label: isVi ? "Mới nhất" : "Newest" },
                { id: "oldest", label: isVi ? "Cũ nhất" : "Oldest" },
                { id: "delta", label: "|Δ$|" },
                { id: "actual", label: "PnL" },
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

      <Frame.Panel className="p-0 flex-1 min-h-0 flex flex-col overflow-hidden">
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
                  className="h-7 px-3 text-micro gap-1.5 border-warn/35 bg-warn/10 text-warn hover:not-disabled:bg-warn/15"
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
          <>
          {/* Mobile compact 2-line cards (zero horizontal clipping) */}
          <div className="md:hidden divide-y divide-border/40 text-xs">
            {visibleComparisons.map((row) => {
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

              return (
                <button
                  key={row.ticket}
                  type="button"
                  onClick={() => onSelectTrade(row.ticket)}
                  className={cn(
                    "w-full text-left px-3 py-2.5 space-y-1 transition-colors cursor-pointer",
                    isViolation
                      ? isSevere
                        ? "bg-bear/[0.04] hover:bg-bear/[0.08] shadow-[inset_2px_0_0_var(--bear)]"
                        : "bg-warn/[0.035] hover:bg-warn/[0.07] shadow-[inset_2px_0_0_var(--warn)]"
                      : "hover:bg-muted/35",
                  )}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
                      <DirectionBadge type={row.type} size="sm" />
                      <span className="font-mono font-semibold text-foreground whitespace-normal">
                        {row.symbol}
                      </span>
                      <span className="font-mono text-micro text-muted-foreground/75 shrink-0">
                        #{row.ticket}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={cn(
                          "font-mono tabular-nums text-xs",
                          !hasDelta || isSkippedLuckyWin
                            ? "text-muted-foreground/80 font-normal"
                            : isBeatShadow
                              ? "text-bull font-semibold"
                              : row.deltaPnl > 0
                                ? "text-warn font-semibold"
                                : "text-muted-foreground font-medium",
                        )}
                      >
                        {deltaSign}
                        {formatCurrency(row.deltaPnl)}
                      </span>
                      <RuleBadge rule={row.ruleViolated} isVi={isVi} />
                      <ChevronRight className="size-3.5 text-muted-foreground/75 shrink-0" />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0 text-micro font-mono text-muted-foreground">
                    <span className="truncate">{formatTradeTimeWindow(row.openTime, row.closeTime)}</span>
                    {row.isReplayVerified && (
                      <span className="text-bull/90 shrink-0">M30</span>
                    )}
                  </div>
                  <p
                    className={cn(
                      "text-micro line-clamp-2 leading-snug",
                      isDisciplined ? "text-muted-foreground" : "text-foreground/90 font-medium",
                    )}
                  >
                    {reasonText}
                  </p>
                </button>
              );
            })}
          </div>

          <Table
            density="compact"
            framed
            maxHeight="540px"
            containerClassName="hidden md:block flex-1 min-h-0 lg:max-h-full! scrollbar-thin [&>[data-slot=table]]:text-xs"
            containerProps={{
              tabIndex: 0,
              role: "region",
              "aria-label": isVi ? "Đối chiếu Shadow Audit" : "Shadow audit ledger",
            }}
          >
            <TableHeader className="in-data-[sticky]:bg-card">
              <TableRow className="border-b border-border/60 text-xs text-muted-foreground hover:bg-transparent">
                <TableHead className="py-2 pl-4 pr-2 font-semibold h-auto">
                  {isVi ? "Lệnh (Mở - Đóng)" : "Trade Window"}
                </TableHead>
                <TableHead className="py-2 px-2 font-semibold h-auto hidden md:table-cell">
                  Lot
                </TableHead>
                <TableHead className="py-2 px-2 font-semibold h-auto hidden md:table-cell">
                  {isVi ? "Giữ / Chuẩn" : "Hold / Rule"}
                </TableHead>
                <TableHead align="end" className="py-2 px-2 font-semibold h-auto hidden md:table-cell">
                  {isVi ? "Thực tế" : "Actual"}
                </TableHead>
                <TableHead align="end" className="py-2 px-2 font-semibold h-auto hidden md:table-cell">
                  Shadow
                </TableHead>
                <TableHead align="end" className="py-2 px-2 font-semibold h-auto">
                  Δ$
                </TableHead>
                <TableHead className="py-2 pl-2 pr-4 font-semibold h-auto">
                  {isVi ? "Phân tích & Chuẩn thực thi" : "Diagnosis & Rule"}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/40 text-xs">
              {visibleComparisons.map((row) => {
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

                return (
                  <TableRow
                    key={row.ticket}
                    tabIndex={0}
                    role="button"
                    onClick={() => onSelectTrade(row.ticket)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectTrade(row.ticket);
                      }
                    }}
                    className={cn(
                      "group transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                      isViolation
                        ? isSevere
                          ? "bg-bear/[0.035] hover:bg-bear/[0.07] shadow-[inset_2px_0_0_var(--bear)]"
                          : "bg-warn/[0.03] hover:bg-warn/[0.065] shadow-[inset_2px_0_0_var(--warn)]"
                        : "hover:bg-muted/35",
                    )}
                  >
                    {/* Col 1: Symbol/Ticket/Dir/Time */}
                    <TableCell className="py-2 pl-4 pr-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <DirectionBadge type={row.type} size="sm" />
                        <span className="font-mono font-semibold text-foreground">
                          {row.symbol}
                        </span>
                        <span className="hidden sm:inline font-mono text-micro text-muted-foreground">
                          #{row.ticket}
                        </span>
                      </div>
                      <div className="text-micro font-mono text-muted-foreground mt-0.5 tabular-nums">
                        {formatTradeTimeWindow(row.openTime, row.closeTime)}
                      </div>
                    </TableCell>

                    {/* Col 2: Lot */}
                    <TableCell className="py-2 px-2 hidden md:table-cell font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                      {row.volume.toFixed(2)}
                    </TableCell>

                    {/* Col 3: Hold vs Rule duration */}
                    <TableCell className="py-2 px-2 hidden md:table-cell font-mono text-micro text-muted-foreground tabular-nums whitespace-nowrap">
                      <span>{row.actualDurationMin}m</span>
                      {row.shadowDurationMin !== row.actualDurationMin && (
                        <span className="text-muted-foreground">
                          {row.shadowDurationMin === 0 ? " / Skip" : ` / ${row.shadowDurationMin}m`}
                        </span>
                      )}
                    </TableCell>

                    {/* Col 4: Actual PnL */}
                    <TableCell align="end" className="py-2 px-2 hidden md:table-cell whitespace-nowrap">
                      <PnlDisplay value={row.actualPnl} size="sm" />
                    </TableCell>

                    {/* Col 5: Shadow PnL */}
                    <TableCell align="end" className="py-2 px-2 hidden md:table-cell whitespace-nowrap">
                      <PnlDisplay value={row.shadowPnl} size="sm" />
                    </TableCell>

                    {/* Col 6: Delta $ (mute $0.00 noise so real divergences stand out) */}
                    <TableCell
                      align="end"
                      className="py-2 px-2 whitespace-nowrap font-mono tabular-nums"
                    >
                      <span
                        className={cn(
                          !hasDelta || isSkippedLuckyWin
                            ? "text-muted-foreground/75 font-normal"
                            : isBeatShadow
                              ? "text-bull font-semibold"
                              : row.deltaPnl > 0
                                ? "text-warn font-semibold"
                                : "text-muted-foreground font-medium",
                        )}
                      >
                        {deltaSign}
                        {formatCurrency(row.deltaPnl)}
                      </span>
                    </TableCell>

                    {/* Col 7: Rule badge + concise reason */}
                    <TableCell className="py-2 pl-2 pr-3 w-full">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <RuleBadge rule={row.ruleViolated} isVi={isVi} />
                            {row.isReplayVerified && (
                              <span className="inline-flex items-center gap-0.5 text-micro font-mono text-bull/90">
                                M30
                              </span>
                            )}
                          </div>
                          <p
                            className={cn(
                              "text-micro line-clamp-2 mt-0.5 leading-snug",
                              isDisciplined
                                ? "text-muted-foreground"
                                : "text-foreground/90 font-medium",
                            )}
                            title={reasonText}
                          >
                            {reasonText}
                          </p>
                        </div>
                        <ChevronRight className="size-3.5 text-muted-foreground/75 group-hover:text-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </>
        )}

        <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2 border-t border-border/60 text-caption">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-baseline gap-1.5">
              <span className="text-muted-foreground">{isVi ? "Tổng lệch:" : "Total Δ:"}</span>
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
