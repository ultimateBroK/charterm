"use client";

import { ArrowRightIcon, CalendarIcon, ClockIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import type { TimelineMark } from "@auroragl/core";
import { formatDateTimeParts, toUnixSeconds } from "@auroragl/core";
import { formatCurrency } from "@/lib/mt5/format";
import { formatDateTimeSeparated } from "@/lib/time/display";
import { useDisplayTimezone } from "@/lib/time/use-display-timezone";
import { cn } from "@/lib/utils";

export type AuroraChartMarkModalProps = {
  selectedMarkCluster: TimelineMark[] | null;
  onClose: () => void;
  decimals: number;
  isVi: boolean;
  timeZone?: string;
};

function formatSignedUsd(value: number): string {
  return formatCurrency(value, { showSign: true, currencySymbol: "$" });
}

export function AuroraChartMarkModal({
  selectedMarkCluster,
  onClose,
  decimals,
  isVi,
  timeZone,
}: AuroraChartMarkModalProps) {
  const tz = useDisplayTimezone();
  const effectiveTimeZone = timeZone ?? tz.iana;

  return (
    <Dialog
      open={Boolean(selectedMarkCluster && selectedMarkCluster.length > 0)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {selectedMarkCluster && selectedMarkCluster.length > 0
        ? (() => {
            const newsList = selectedMarkCluster.filter((m) => m.group === "news");
            const tradeList = selectedMarkCluster.filter((m) => m.group === "trade");
            const otherList = selectedMarkCluster.filter(
              (m) => m.group !== "news" && m.group !== "trade",
            );
            const hasBothColumns = newsList.length > 0 && tradeList.length > 0;
            const anchorSec = toUnixSeconds(selectedMarkCluster[0]!.time);
            const anchorTimeParts =
              anchorSec > 0 ? formatDateTimeParts(anchorSec, { timeZone: effectiveTimeZone }) : null;

            const tradeSources = Array.from(
              new Set(
                tradeList
                  .map((m) => (typeof m.data?.sourceLabel === "string" ? m.data.sourceLabel.trim() : ""))
                  .filter(Boolean),
              ),
            );
            const sourcePillLabel = tradeSources.length === 1 ? tradeSources[0]! : tradeSources.length > 1 ? tradeSources.join(" · ") : null;

            const headerTag = hasBothColumns
              ? isVi
                ? `Sự kiện & lệnh (${selectedMarkCluster.length})`
                : `Events & trades (${selectedMarkCluster.length})`
              : newsList.length > 0
                ? newsList.length === 1
                  ? isVi
                    ? "Tin tức kinh tế"
                    : "Economic event"
                  : isVi
                    ? `Tin tức kinh tế (${newsList.length})`
                    : `Economic events (${newsList.length})`
                : tradeList.length > 0
                  ? tradeList.length === 1
                    ? isVi
                      ? "Chi tiết lệnh"
                      : "Trade details"
                    : isVi
                      ? `Chi tiết lệnh (${tradeList.length})`
                      : `Trade details (${tradeList.length})`
                  : isVi
                    ? "Mốc hệ thống"
                    : "System mark";

            const leadDotClass =
              tradeList.length === 1 && !hasBothColumns && newsList.length === 0
                ? typeof tradeList[0]?.data?.netProfit === "number"
                  ? tradeList[0].data.netProfit >= 0
                    ? "bg-bull"
                    : "bg-bear"
                  : String(tradeList[0]?.data?.profit ?? "").startsWith("-")
                    ? "bg-bear"
                    : "bg-bull"
                : newsList.length > 0 && tradeList.length === 0
                  ? String(newsList[0]?.data?.impact ?? "high").toLowerCase() === "high"
                    ? "bg-bear"
                    : "bg-warn"
                  : "bg-foreground/60";

            return (
              <Dialog.Content
                variant="plain"
                className={cn(
                  "rounded-2xl border border-foreground/[0.16] dark:border-white/[0.16] bg-card/96 dark:bg-black/95 backdrop-blur-xl shadow-none",
                  hasBothColumns ? "sm:max-w-[820px]" : "sm:max-w-[540px]",
                )}
              >
                <Dialog.Header className="border-b border-foreground/[0.10] dark:border-white/[0.10] bg-transparent px-5 pt-4 pb-3.5 pe-14 gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={cn("size-2 rounded-full shrink-0", leadDotClass)} />
                      <Dialog.Title className="text-[15px] font-semibold leading-5 tracking-tight text-foreground truncate">
                        {headerTag}
                      </Dialog.Title>
                      {sourcePillLabel && (
                        <span className="inline-flex items-center rounded-md border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.04] dark:bg-white/[0.05] px-2 py-0.5 text-micro font-medium text-muted-foreground shrink-0">
                          {sourcePillLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  {anchorTimeParts && (
                    <div className="flex items-center gap-1.5 text-micro font-mono tabular-nums text-muted-foreground">
                      <ClockIcon className="size-3 shrink-0 opacity-70" />
                      <span>{anchorTimeParts.date}</span>
                      <span className="text-foreground/90 font-medium">{anchorTimeParts.time}</span>
                      <span className="text-muted-foreground/75">{tz.label}</span>
                    </div>
                  )}
                </Dialog.Header>

                <Dialog.Body className="px-5 py-4 gap-3.5">
                  <div
                    className={cn(
                      "grid gap-3.5",
                      hasBothColumns ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1",
                    )}
                  >
                    {/* Column 1: Economic News */}
                    {newsList.length > 0 && (
                      <div className="space-y-2.5 min-w-0">
                        {hasBothColumns && (
                          <div className="flex items-center justify-between px-0.5">
                            <span className="text-micro font-medium text-muted-foreground">
                              {isVi ? `Tin tức kinh tế (${newsList.length})` : `Economic events (${newsList.length})`}
                            </span>
                            <span className="text-micro font-mono text-muted-foreground/80">
                              {isVi ? "Lịch kinh tế" : "Calendar"}
                            </span>
                          </div>
                        )}
                        <div className="space-y-3">
                          {newsList.map((m) => {
                            const imp = String(m.data?.impact ?? "high").toUpperCase();
                            const ccy = String(m.data?.currency ?? "");
                            const forecast = String(m.data?.forecast ?? "-");
                            const actual = String(m.data?.actual ?? "-");
                            const previous = String(m.data?.previous ?? "-");
                            const cleanTitle = ccy ? m.title.replace(`[${ccy}] `, "") : m.title;
                            const impDot =
                              imp === "HIGH"
                                ? "bg-bear"
                                : imp === "MEDIUM"
                                  ? "bg-warn"
                                  : "bg-info";

                            return (
                              <div
                                key={m.id}
                                className="rounded-xl border border-foreground/[0.12] dark:border-white/[0.14] bg-card dark:bg-black p-4 space-y-3"
                              >
                                <div className="flex items-start justify-between gap-2.5">
                                  <div className="flex items-start gap-2 min-w-0">
                                    {ccy && (
                                      <span className="inline-flex items-center rounded-md border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.04] dark:bg-white/[0.05] px-2 py-0.5 text-micro font-mono font-semibold text-foreground shrink-0">
                                        {ccy}
                                      </span>
                                    )}
                                    <span className="text-xs font-semibold text-foreground leading-snug">
                                      {cleanTitle}
                                    </span>
                                  </div>
                                  <span className="inline-flex items-center gap-1.5 rounded-md border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.04] dark:bg-white/[0.05] px-2 py-0.5 text-micro font-medium text-muted-foreground shrink-0 whitespace-nowrap">
                                    <span className={cn("size-1.5 rounded-full shrink-0", impDot)} />
                                    {imp === "HIGH"
                                      ? isVi ? "Cao" : "High"
                                      : imp === "MEDIUM"
                                        ? isVi ? "Trung bình" : "Medium"
                                        : isVi ? "Thấp" : "Low"}
                                  </span>
                                </div>

                                <div className="grid grid-cols-3 gap-2 text-micro">
                                  <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                    <span className="block text-muted-foreground">
                                      {isVi ? "Thực tế" : "Actual"}
                                    </span>
                                    <span
                                      className={cn(
                                        "mt-1 block font-mono text-xs font-semibold tabular-nums",
                                        actual !== "-" ? "text-foreground" : "text-muted-foreground",
                                      )}
                                    >
                                      {actual}
                                    </span>
                                  </div>
                                  <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                    <span className="block text-muted-foreground">
                                      {isVi ? "Dự báo" : "Forecast"}
                                    </span>
                                    <span className="mt-1 block font-mono text-xs font-medium text-foreground/90 tabular-nums">
                                      {forecast}
                                    </span>
                                  </div>
                                  <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                    <span className="block text-muted-foreground">
                                      {isVi ? "Trước đó" : "Previous"}
                                    </span>
                                    <span className="mt-1 block font-mono text-xs text-muted-foreground tabular-nums">
                                      {previous}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Column 2: Closed Trades */}
                    {tradeList.length > 0 && (
                      <div className="space-y-2.5 min-w-0">
                        {hasBothColumns && (
                          <div className="flex items-center justify-between px-0.5">
                            <span className="text-micro font-medium text-muted-foreground">
                              {isVi ? `Lịch sử lệnh (${tradeList.length})` : `Trades (${tradeList.length})`}
                            </span>
                            <span className="text-micro font-mono text-muted-foreground/80">
                              {sourcePillLabel ?? (isVi ? "Khớp lệnh" : "Execution")}
                            </span>
                          </div>
                        )}
                        <div className="space-y-3">
                          {tradeList.map((m) => {
                            const side = String(m.data?.type ?? "BUY").toUpperCase();
                            const isBuy = side === "BUY";
                            const symbolText =
                              typeof m.data?.symbol === "string" ? m.data.symbol : "";
                            const netProfit =
                              typeof m.data?.netProfit === "number" ? m.data.netProfit : null;
                            const profitLabel =
                              netProfit != null
                                ? formatSignedUsd(netProfit)
                                : typeof m.data?.profit === "string"
                                  ? m.data.profit
                                  : "";
                            const isLoss =
                              netProfit != null
                                ? netProfit < -0.005
                                : profitLabel.startsWith("-");
                            const isProfit =
                              netProfit != null
                                ? netProfit > 0.005
                                : profitLabel.startsWith("+");
                            const ticket = m.data?.ticket ? `#${m.data.ticket}` : "";
                            const vol =
                              typeof m.data?.volumeDisplay === "string" && m.data.volumeDisplay
                                ? m.data.volumeDisplay
                                : m.data?.volume != null
                                  ? m.data?.unitLabel
                                    ? `${m.data.volume} ${m.data.unitLabel}`
                                    : `${Number(m.data.volume).toFixed(2)} lots`
                                  : "";
                            const openNum =
                              typeof m.data?.openPrice === "number" ? m.data.openPrice : null;
                            const closeNum =
                              typeof m.data?.closePrice === "number" ? m.data.closePrice : null;
                            const ptsDiff =
                              openNum != null && closeNum != null
                                ? isBuy
                                  ? closeNum - openNum
                                  : openNum - closeNum
                                : null;
                            const commission =
                              typeof m.data?.commission === "number" ? m.data.commission : null;
                            const swap = typeof m.data?.swap === "number" ? m.data.swap : null;
                            const grossProfit =
                              typeof m.data?.grossProfit === "number" ? m.data.grossProfit : null;
                            const closeTime =
                              typeof m.data?.closeTime === "string" ? m.data.closeTime : null;
                            const openTime =
                              typeof m.data?.openTime === "string" ? m.data.openTime : null;
                            const comment =
                              typeof m.data?.comment === "string" && m.data.comment.trim()
                                ? m.data.comment.trim()
                                : null;
                            const rowSource =
                              typeof m.data?.sourceLabel === "string" && m.data.sourceLabel.trim()
                                ? m.data.sourceLabel.trim()
                                : null;
                            const hasBreakdown =
                              grossProfit !== null || commission !== null || swap !== null;

                            return (
                              <div
                                key={m.id}
                                className="rounded-xl border border-foreground/[0.12] dark:border-white/[0.14] bg-card dark:bg-black p-4 space-y-3"
                              >
                                {/* Row 1: Identity + Net Profit */}
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center gap-1.5 rounded-md border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.04] dark:bg-white/[0.05] px-2 py-0.5 text-micro font-mono font-semibold text-foreground shrink-0">
                                        <span
                                          className={cn(
                                            "size-1.5 rounded-full shrink-0",
                                            isBuy ? "bg-bull" : "bg-bear",
                                          )}
                                        />
                                        {side}
                                      </span>
                                      {symbolText && (
                                        <span className="text-sm font-semibold font-mono text-foreground tracking-tight">
                                          {symbolText}
                                        </span>
                                      )}
                                      {vol && (
                                        <span className="text-xs font-mono text-muted-foreground tabular-nums">
                                          {vol}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-micro font-mono text-muted-foreground">
                                      {ticket && <span className="tabular-nums">{ticket}</span>}
                                      {rowSource && hasBothColumns && (
                                        <span className="text-muted-foreground/75">{rowSource}</span>
                                      )}
                                    </div>
                                  </div>
                                  {profitLabel && (
                                    <div className="text-right shrink-0">
                                      <span className="block text-micro text-muted-foreground">
                                        {isVi ? "Lãi/Lỗ ròng" : "Net P&L"}
                                      </span>
                                      <span
                                        className={cn(
                                          "mt-0.5 block text-base font-semibold font-mono tabular-nums tracking-tight leading-tight",
                                          isProfit
                                            ? "text-bull"
                                            : isLoss
                                              ? "text-bear"
                                              : "text-foreground",
                                        )}
                                      >
                                        {profitLabel}
                                      </span>
                                    </div>
                                  )}
                                </div>

                                {/* Row 2: Separate Execution Cards (Entry / Price move / Exit) */}
                                {openNum != null ? (
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                      <span className="block text-micro text-muted-foreground">
                                        {isVi ? "Giá vào" : "Entry price"}
                                      </span>
                                      <span className="mt-1 block text-[13px] font-mono font-semibold text-foreground tabular-nums">
                                        {openNum.toFixed(decimals)}
                                      </span>
                                    </div>
                                    <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                      <span className="block text-micro text-muted-foreground">
                                        {isVi ? "Giá đóng" : "Exit price"}
                                      </span>
                                      <span className="mt-1 block text-[13px] font-mono font-semibold text-foreground tabular-nums">
                                        {closeNum != null ? closeNum.toFixed(decimals) : "—"}
                                      </span>
                                    </div>
                                    <div className="col-span-2 sm:col-span-1 rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                      <span className="block text-micro text-muted-foreground">
                                        {isVi ? "Biến động" : "Price move"}
                                      </span>
                                      <span
                                        className={cn(
                                          "mt-1 inline-flex items-center gap-1 text-[13px] font-mono font-semibold tabular-nums whitespace-nowrap",
                                          ptsDiff != null && ptsDiff > 0
                                            ? "text-bull"
                                            : ptsDiff != null && ptsDiff < 0
                                              ? "text-bear"
                                              : "text-muted-foreground",
                                        )}
                                      >
                                        {ptsDiff != null ? (
                                          <>
                                            <ArrowRightIcon className="size-3 shrink-0 opacity-60" />
                                            {`${ptsDiff >= 0 ? "+" : ""}${ptsDiff.toFixed(decimals)} ${isVi ? "điểm" : "points"}`}
                                          </>
                                        ) : (
                                          "—"
                                        )}
                                      </span>
                                    </div>
                                  </div>
                                ) : m.detail ? (
                                  <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5 text-micro text-muted-foreground whitespace-pre-wrap">
                                    {m.detail}
                                  </div>
                                ) : null}

                                {/* Row 3: Separate Profit & Fee Breakdown Cards */}
                                {hasBreakdown && (
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {grossProfit !== null && (
                                      <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                        <span className="block text-micro text-muted-foreground">
                                          {isVi ? "Lãi/Lỗ gộp" : "Gross P&L"}
                                        </span>
                                        <span
                                          className={cn(
                                            "mt-1 block text-xs font-mono font-semibold tabular-nums",
                                            grossProfit > 0.005
                                              ? "text-bull"
                                              : grossProfit < -0.005
                                                ? "text-bear"
                                                : "text-foreground",
                                          )}
                                        >
                                          {formatSignedUsd(grossProfit)}
                                        </span>
                                      </div>
                                    )}
                                    {commission !== null && (
                                      <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                        <span className="block text-micro text-muted-foreground">
                                          {isVi ? "Phí giao dịch" : "Commission"}
                                        </span>
                                        <span className="mt-1 block text-xs font-mono font-semibold text-foreground/90 tabular-nums">
                                          {formatSignedUsd(commission)}
                                        </span>
                                      </div>
                                    )}
                                    {swap !== null && (
                                      <div className="col-span-2 sm:col-span-1 rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                        <span className="block text-micro text-muted-foreground">
                                          {isVi ? "Phí qua đêm" : "Swap fee"}
                                        </span>
                                        <span className="mt-1 block text-xs font-mono font-semibold text-foreground/90 tabular-nums">
                                          {formatSignedUsd(swap)}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Row 4: Timing Card(s) */}
                                {(openTime || closeTime) && (
                                  <div
                                    className={cn(
                                      "grid gap-2",
                                      openTime && closeTime ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1",
                                    )}
                                  >
                                    {openTime && (
                                      <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                        <span className="flex items-center gap-1.5 text-micro text-muted-foreground">
                                          <CalendarIcon className="size-3 shrink-0 opacity-70" />
                                          {isVi ? "Mở lệnh lúc" : "Opened at"}
                                        </span>
                                        <span className="mt-1 block text-xs font-mono font-medium text-foreground/90 tabular-nums">
                                          {formatDateTimeSeparated(openTime, {
                                            withSeconds: true,
                                            timeZone: effectiveTimeZone,
                                          })}{" "}
                                          <span className="text-muted-foreground">{tz.label}</span>
                                        </span>
                                      </div>
                                    )}
                                    {closeTime && (
                                      <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                        <span className="flex items-center gap-1.5 text-micro text-muted-foreground">
                                          <ClockIcon className="size-3 shrink-0 opacity-70" />
                                          {isVi ? "Đóng lệnh lúc" : "Closed at"}
                                        </span>
                                        <span className="mt-1 block text-xs font-mono font-medium text-foreground/90 tabular-nums">
                                          {formatDateTimeSeparated(closeTime, {
                                            withSeconds: true,
                                            timeZone: effectiveTimeZone,
                                          })}{" "}
                                          <span className="text-muted-foreground">{tz.label}</span>
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Row 5: Note Card */}
                                {comment && (
                                  <div className="rounded-lg border border-foreground/[0.10] dark:border-white/[0.12] bg-muted/30 dark:bg-white/[0.025] px-3 py-2.5">
                                    <span className="block text-micro text-muted-foreground">
                                      {isVi ? "Ghi chú" : "Note"}
                                    </span>
                                    <p className="mt-1 text-xs text-foreground/85 leading-relaxed [overflow-wrap:anywhere]">
                                      {comment}
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* System / Prop Reset Marks */}
                  {otherList.length > 0 && (
                    <div className="space-y-2">
                      {otherList.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-xl border border-foreground/[0.12] dark:border-white/[0.14] bg-card dark:bg-black px-3.5 py-3 flex items-start gap-2.5"
                        >
                          <span className="mt-1.5 size-1.5 rounded-full shrink-0 bg-info" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground">{m.title}</div>
                            {m.detail && (
                              <p className="text-micro text-muted-foreground mt-0.5 leading-relaxed">
                                {m.detail}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Dialog.Body>

                <Dialog.Footer className="border-t border-foreground/[0.10] dark:border-white/[0.10] bg-transparent px-5 py-3 justify-between">
                  <span className="text-micro font-mono text-muted-foreground">
                    {sourcePillLabel
                      ? isVi
                        ? `Nguồn: ${sourcePillLabel}`
                        : `Source: ${sourcePillLabel}`
                      : `${selectedMarkCluster.length} ${isVi ? "mục" : selectedMarkCluster.length === 1 ? "item" : "items"}`}
                  </span>
                  <Dialog.Close
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-lg border-foreground/[0.16] dark:border-white/[0.16] bg-foreground/[0.04] dark:bg-white/[0.06] hover:bg-foreground/[0.08] dark:hover:bg-white/[0.11] text-xs shadow-none"
                      />
                    }
                  >
                    {isVi ? "Đóng" : "Close"}
                  </Dialog.Close>
                </Dialog.Footer>
              </Dialog.Content>
            );
          })()
        : null}
    </Dialog>
  );
}
