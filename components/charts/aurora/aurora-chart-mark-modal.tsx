"use client";

import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { FROSTED_PANEL_CARD } from "@/components/panelui/frosted-surface";
import type { TimelineMark } from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import { formatFullDateTimeParts, groupByDateAndTime } from "@/lib/time/display";
import { cn } from "@/lib/utils";
import { HistoryIcon } from "lucide-react";

export type AuroraChartMarkModalProps = {
  selectedMarkCluster: TimelineMark[] | null;
  onClose: () => void;
  decimals: number;
  isVi: boolean;
};

export function AuroraChartMarkModal({
  selectedMarkCluster,
  onClose,
  decimals,
  isVi,
}: AuroraChartMarkModalProps) {
  return (
    <Dialog
      open={Boolean(selectedMarkCluster && selectedMarkCluster.length > 0)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
          {selectedMarkCluster && selectedMarkCluster.length > 0 ? (() => {
            const newsList = selectedMarkCluster.filter((m) => m.group === "news");
            const tradeList = selectedMarkCluster.filter((m) => m.group === "trade");
            const otherList = selectedMarkCluster.filter((m) => m.group !== "news" && m.group !== "trade");
            const hasBothColumns = newsList.length > 0 && tradeList.length > 0;
            const leadMark = selectedMarkCluster[0]!;
            const leadColor = leadMark.glyph?.color || "#38bdf8";
            const anchorSec = toUnixSeconds(leadMark.time);
            const anchorTimeParts = anchorSec > 0 ? formatFullDateTimeParts(anchorSec) : null;

            const headerTag =
              hasBothColumns
                ? `Sự kiện & Lệnh · ${selectedMarkCluster.length} mục`
                : newsList.length > 0
                  ? newsList.length === 1
                    ? "Tin Tức Kinh Tế"
                    : `Tin Tức Kinh Tế (${newsList.length})`
                  : tradeList.length > 0
                    ? tradeList.length === 1
                      ? "Chi Tiết Lệnh MT5"
                      : `Lịch Sử Lệnh (${tradeList.length})`
                    : "Mốc Hệ Thống";

            return (
              <Dialog.Content
                variant="plain"
                className={cn(
                  hasBothColumns ? "sm:max-w-3xl" : "sm:max-w-lg",
                )}
              >
                <div
                  aria-hidden
                  className="h-0.5 w-full shrink-0"
                  style={{
                    background: `linear-gradient(90deg, transparent 0%, ${leadColor} 50%, transparent 100%)`,
                  }}
                />
                <Dialog.Header className="border-b border-border-subtle bg-muted/35 px-5 py-3.5">
                  <div className="flex items-center justify-between gap-3 pr-8">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="size-2.5 rounded-full shrink-0"
                        style={{ background: leadColor }}
                      />
                      <Dialog.Title className="text-sm font-bold tracking-tight truncate">
                        {headerTag}
                      </Dialog.Title>
                    </div>
                    {anchorTimeParts && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums shrink-0">
                        <span className="text-muted-foreground">{anchorTimeParts.date}</span>
                        <span className="text-muted-foreground/45">·</span>
                        <span className="text-foreground font-semibold">{anchorTimeParts.time}</span>
                      </span>
                    )}
                  </div>
                </Dialog.Header>

                <Dialog.Body className="p-4 sm:p-5 gap-3">
                  <div
                    className={cn(
                      "grid gap-3.5",
                      hasBothColumns ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1",
                    )}
                  >
                    {/* Column 1: Economic News */}
                    {newsList.length > 0 && (
                      <div className="space-y-2 min-w-0">
                        {hasBothColumns && (
                          <div className="flex items-center justify-between px-0.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Tin Tức ({newsList.length})
                            </span>
                            <span className="text-[10px] text-bear">Calendar</span>
                          </div>
                        )}
                        <div className="space-y-2">
                          {newsList.map((m) => {
                            const imp = String(m.data?.impact ?? "high").toUpperCase();
                            const ccy = String(m.data?.currency ?? "");
                            const forecast = String(m.data?.forecast ?? "-");
                            const actual = String(m.data?.actual ?? "-");
                            const previous = String(m.data?.previous ?? "-");
                            const cleanTitle = ccy ? m.title.replace(`[${ccy}] `, "") : m.title;
                            const impVariant = imp === "HIGH" ? "destructive" : imp === "MEDIUM" ? "warning" : "info";

                            return (
                              <div
                                key={m.id}
                                className={cn("rounded-xl p-3 space-y-2.5", FROSTED_PANEL_CARD)}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {ccy && (
                                      <Badge variant={impVariant} size="sm" className="font-mono font-bold uppercase shrink-0">
                                        {ccy}
                                      </Badge>
                                    )}
                                    <span className="text-xs font-semibold text-foreground leading-snug">
                                      {cleanTitle}
                                    </span>
                                  </div>
                                  <Badge variant={impVariant} size="sm" className="uppercase shrink-0">
                                    {imp}
                                  </Badge>
                                </div>

                                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/45 border border-border-subtle p-2 text-[11px]">
                                  <div className="flex flex-col">
                                    <span className="text-[9px] uppercase text-muted-foreground">Thực tế</span>
                                    <span
                                      className={cn(
                                        "font-mono font-bold tabular-nums mt-0.5",
                                        actual !== "-" ? "text-bull" : "text-muted-foreground",
                                      )}
                                    >
                                      {actual}
                                    </span>
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-[9px] uppercase text-muted-foreground">Dự báo</span>
                                    <span className="font-mono font-semibold text-foreground/90 tabular-nums mt-0.5">{forecast}</span>
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-[9px] uppercase text-muted-foreground">Trước đó</span>
                                    <span className="font-mono text-muted-foreground tabular-nums mt-0.5">{previous}</span>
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
                      <div className="space-y-2 min-w-0">
                        {hasBothColumns && (
                          <div className="flex items-center justify-between px-0.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Lịch Sử Lệnh ({tradeList.length})
                            </span>
                            <span className="text-[10px] text-bull">MT5 Execution</span>
                          </div>
                        )}
                        <div className="space-y-2">
                          {tradeList.map((m) => {
                            const side = String(m.data?.type ?? "BUY");
                            const isBuy = side === "BUY";
                            const profit = String(m.data?.profit ?? "");
                            const isLoss = profit.startsWith("-");
                            const ticket = m.data?.ticket ? `#${m.data.ticket}` : "";
                            const vol =
                              m.data?.volume != null
                                ? m.data?.unitLabel
                                  ? `${m.data.volume} ${m.data.unitLabel}`
                                  : `${m.data.volume}L`
                                : "";
                            const openNum = typeof m.data?.openPrice === "number" ? m.data.openPrice : null;
                            const closeNum = typeof m.data?.closePrice === "number" ? m.data.closePrice : null;
                            const ptsDiff =
                              openNum != null && closeNum != null
                                ? isBuy
                                  ? closeNum - openNum
                                  : openNum - closeNum
                                : null;

                            return (
                              <div
                                key={m.id}
                                className={cn("rounded-xl p-3 space-y-2.5", FROSTED_PANEL_CARD)}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 font-mono min-w-0">
                                    <Badge variant={isBuy ? "success" : "destructive"} size="sm" className="font-mono font-bold uppercase shrink-0">
                                      {side} {vol}
                                    </Badge>
                                    <span className="text-xs font-semibold text-foreground truncate">{ticket}</span>
                                  </div>
                                  {profit && (
                                    <Badge
                                      variant={isLoss ? "destructive" : "success"}
                                      size="sm"
                                      className="font-mono font-bold tabular-nums shrink-0"
                                    >
                                      {profit}
                                    </Badge>
                                  )}
                                </div>

                                {openNum != null ? (
                                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-muted/45 border border-border-subtle px-2.5 py-2">
                                    <div className="flex flex-col">
                                      <span className="text-[9px] uppercase text-muted-foreground">Giá vào</span>
                                      <span className="text-xs font-mono font-bold text-foreground tabular-nums">
                                        {openNum.toFixed(decimals)}
                                      </span>
                                    </div>
                                    <div className="flex flex-col items-center px-1">
                                      <span
                                        className={cn(
                                          "text-[10px] font-mono font-bold tabular-nums",
                                          ptsDiff != null && ptsDiff >= 0 ? "text-bull" : "text-bear",
                                        )}
                                      >
                                        {ptsDiff != null
                                          ? `${ptsDiff >= 0 ? "+" : ""}${ptsDiff.toFixed(decimals)} pts`
                                          : "→"}
                                      </span>
                                      <div className="mt-0.5 h-px w-12 bg-border" />
                                    </div>
                                    <div className="flex flex-col items-end">
                                      <span className="text-[9px] uppercase text-muted-foreground">Giá đóng</span>
                                      <span className="text-xs font-mono font-bold text-foreground tabular-nums">
                                        {closeNum != null ? closeNum.toFixed(decimals) : "—"}
                                      </span>
                                    </div>
                                  </div>
                                ) : m.detail ? (
                                  <div className="rounded-lg bg-muted/45 border border-border-subtle px-2.5 py-2 text-[11px] text-muted-foreground whitespace-pre-wrap">
                                    {m.detail}
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* System / Prop Reset Marks */}
                  {otherList.length > 0 && (
                    <div className="space-y-1.5">
                      {otherList.map((m) => (
                        <div
                          key={m.id}
                          className={cn("rounded-xl px-3 py-2.5 flex items-start gap-2.5", FROSTED_PANEL_CARD)}
                        >
                          <span className="mt-1 size-2 rounded-full shrink-0 bg-info" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground">{m.title}</div>
                            {m.detail && (
                              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                                {m.detail}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Dialog.Body>

                <Dialog.Footer className="border-t border-border-subtle bg-muted/35 px-4 py-2.5 justify-end">
                  <Dialog.Close
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-lg border-border bg-card text-xs"
                      />
                    }
                  >
                    {isVi ? "Đóng" : "Close"}
                  </Dialog.Close>
                </Dialog.Footer>
              </Dialog.Content>
            );
          })() : null}
        </Dialog>
  );
}
