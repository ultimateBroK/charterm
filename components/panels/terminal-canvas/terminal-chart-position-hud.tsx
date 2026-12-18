"use client";

import type { Mt5Position } from "@/lib/mt5/types";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { FROSTED_POPOVER_SURFACE } from "@/components/panelui/frosted-surface";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { formatTradeVolume, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import { cn } from "@/lib/utils";
import { ExternalLinkIcon } from "lucide-react";

export type TerminalChartPositionHudProps = {
  currentSymbolPositions: Mt5Position[];
  currentPrice: number;
  decimals: number;
  isTrackingPropr: boolean;
  locale: "vi" | "en";
  isPositionHudExpanded: boolean;
  drawingToolbarOpen?: boolean;
  onToggleExpanded: () => void;
  onOpenPositionsTab: () => void;
};

export function TerminalChartPositionHud({
  currentSymbolPositions,
  currentPrice,
  decimals,
  isTrackingPropr,
  locale,
  isPositionHudExpanded,
  drawingToolbarOpen = false,
  onToggleExpanded,
  onOpenPositionsTab: handleOpenPositionsTab,
}: TerminalChartPositionHudProps) {
  return (
                  <div
                    data-testid="terminal-chart-position-hud"
                    className={cn(
                      "absolute left-2 z-20 pointer-events-auto flex flex-col gap-1 max-w-[calc(100%-4.75rem)] overflow-x-auto sm:bottom-auto sm:top-2.5 sm:left-auto sm:right-[76px] sm:items-end sm:max-w-md animate-in fade-in-50 duration-200 [scrollbar-width:none]",
                      drawingToolbarOpen ? "bottom-[74px]" : "bottom-8",
                    )}
                  >
                    {currentSymbolPositions.length === 1 ? (() => {
                      const pos = currentSymbolPositions[0];
                      const isBuy = pos.type === "BUY";
                      const isProfit = pos.profit >= 0;
                      const ptsDiff = currentPrice > 0
                        ? (isBuy ? currentPrice - pos.openPrice : pos.openPrice - currentPrice)
                        : null;
                      const ptsDecimals = decimals > 2 ? 1 : 2;

                      return (
                        <div
                          key={`chart-pos-hud-${pos.ticket}`}
                          className={cn(
                            "inline-flex whitespace-nowrap max-w-full items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-9 sm:h-7 rounded-xl hover:bg-card/85 dark:hover:bg-popover/82 text-xs font-mono select-none",
                            FROSTED_POPOVER_SURFACE,
                            "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
                          )}
                        >
                          <Badge
                            variant={isBuy ? "success" : "destructive"}
                            size="sm"
                            className="font-mono text-[10px] font-bold uppercase tracking-wider"
                          >
                            {pos.type} {formatTradeVolume(pos.volume, pos.symbol, isTrackingPropr, "L")}
                          </Badge>
                          <span className="text-muted-foreground text-[11px] tabular-nums">
                            @{pos.openPrice.toFixed(decimals)}
                          </span>
                          <span className="text-muted-foreground/40 text-[10px]">•</span>
                          <span
                            className={cn(
                              "font-bold text-[11px] tabular-nums inline-flex items-baseline",
                              isProfit ? "text-bull" : "text-bear"
                            )}
                          >
                            <RollingNumber
                              value={pos.profit}
                              format={{
                                style: "currency",
                                currency: "USD",
                                signDisplay: "exceptZero",
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              }}
                              duration={320}
                            />
                            {ptsDiff !== null && (
                              <span className="hidden sm:inline-flex items-baseline ml-1 font-normal opacity-85">
                                (
                                <RollingNumber
                                  value={ptsDiff}
                                  format={{
                                    signDisplay: "exceptZero",
                                    minimumFractionDigits: ptsDecimals,
                                    maximumFractionDigits: ptsDecimals,
                                    useGrouping: false,
                                  }}
                                  duration={280}
                                />
                                &nbsp;pts)
                              </span>
                            )}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={handleOpenPositionsTab}
                            className="ml-0.5 size-9 pointer-fine:size-6 text-muted-foreground touch-manipulation"
                            title={locale === "vi" ? "Xem chi tiết tab Vị Thế" : "View positions tab"}
                          >
                            <ExternalLinkIcon className="size-3" />
                          </Button>
                        </div>
                      );
                    })() : (() => {
                      const totalVol = currentSymbolPositions.reduce((sum, p) => sum + p.volume, 0);
                      const totalProfit = currentSymbolPositions.reduce((sum, p) => sum + p.profit, 0);
                      const avgPrice = totalVol > 0
                        ? currentSymbolPositions.reduce((sum, p) => sum + p.openPrice * p.volume, 0) / totalVol
                        : 0;
                      const isProfit = totalProfit >= 0;

                      return (
                        <div className="flex flex-col gap-1">
                          {/* Summary Pill */}
                          <div
                            className={cn(
                              "inline-flex whitespace-nowrap max-w-full items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-9 sm:h-7 rounded-xl hover:bg-card/85 dark:hover:bg-popover/82 text-xs font-mono select-none",
                              FROSTED_POPOVER_SURFACE,
                              "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
                            )}
                          >
                            <Badge
                              variant="outline"
                              size="sm"
                              className="font-mono text-[10px] font-bold uppercase tracking-wider border-primary/35 bg-primary/12 text-primary inline-flex items-baseline gap-1"
                            >
                              <RollingNumber value={currentSymbolPositions.length} format={{ maximumFractionDigits: 0 }} duration={260} />
                              <span>{locale === "vi" ? "VỊ THẾ" : "POS"} •</span>
                              <RollingNumber
                                value={totalVol}
                                format={
                                  isTrackingPropr
                                    ? { minimumFractionDigits: 0, maximumFractionDigits: 4, useGrouping: false }
                                    : { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                                }
                                duration={260}
                              />
                              <span>
                                {isTrackingPropr
                                  ? summarizeVenueVolume(currentSymbolPositions, true, "L").unitLabel
                                  : "L"}
                              </span>
                            </Badge>
                            <span className="text-muted-foreground text-[11px] tabular-nums">
                              @{avgPrice.toFixed(decimals)}
                            </span>
                            <span className="text-muted-foreground/40 text-[10px]">•</span>
                            <span
                              className={cn(
                                "font-bold text-[11px] tabular-nums inline-flex items-baseline gap-1",
                                isProfit ? "text-bull" : "text-bear"
                              )}
                            >
                              <span>Net:</span>
                              <RollingNumber
                                value={totalProfit}
                                format={{
                                  style: "currency",
                                  currency: "USD",
                                  signDisplay: "exceptZero",
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                }}
                                duration={320}
                              />
                            </span>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-expanded={isPositionHudExpanded}
                              onClick={onToggleExpanded}
                              className="size-9 pointer-fine:size-6 text-muted-foreground touch-manipulation transition-colors duration-150"
                              title={isPositionHudExpanded ? (locale === "vi" ? "Thu gọn" : "Collapse") : (locale === "vi" ? "Xem từng vị thế" : "Expand details")}
                            >
                              <ToggleChevron
                                open={isPositionHudExpanded}
                                className={cn(
                                  "size-3.5",
                                  isPositionHudExpanded && "text-primary"
                                )}
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={handleOpenPositionsTab}
                              className="size-9 pointer-fine:size-6 text-muted-foreground touch-manipulation"
                              title={locale === "vi" ? "Xem chi tiết tab Vị Thế" : "View positions tab"}
                            >
                              <ExternalLinkIcon className="size-3" />
                            </Button>
                          </div>

                          {/* Expanded Position Chips */}
                          <CollapsibleContent
                            open={isPositionHudExpanded}
                            innerClassName="flex flex-col gap-1 pl-1 max-h-48 overflow-y-auto scrollbar-none"
                          >
                            {currentSymbolPositions.map((pos) => {
                              const isBuy = pos.type === "BUY";
                              const isPosProfit = pos.profit >= 0;
                              const ptsDiff = currentPrice > 0
                                ? (isBuy ? currentPrice - pos.openPrice : pos.openPrice - currentPrice)
                                : null;
                              const ptsDecimals = decimals > 2 ? 1 : 2;

                              return (
                                <div
                                  key={`chart-pos-hud-${pos.ticket}`}
                                  className={cn(
                                    "inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-6 rounded-lg hover:bg-card/85 dark:hover:bg-popover/82 text-[11px] font-mono select-none",
                                    FROSTED_POPOVER_SURFACE,
                                    "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
                                  )}
                                >
                                  <Badge
                                    variant={isBuy ? "success" : "destructive"}
                                    size="sm"
                                    className="h-4 px-1 text-[10px] font-bold uppercase"
                                  >
                                    {pos.type} {formatTradeVolume(pos.volume, pos.symbol, isTrackingPropr, "L")}
                                  </Badge>
                                  <span className="text-muted-foreground text-[10px] tabular-nums">
                                    #{pos.ticket} @{pos.openPrice.toFixed(decimals)}
                                  </span>
                                  <span
                                    className={cn(
                                      "font-semibold text-[11px] tabular-nums ml-auto inline-flex items-baseline",
                                      isPosProfit ? "text-bull" : "text-bear"
                                    )}
                                  >
                                    <RollingNumber
                                      value={pos.profit}
                                      format={{
                                        style: "currency",
                                        currency: "USD",
                                        signDisplay: "exceptZero",
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      }}
                                      duration={320}
                                    />
                                    {ptsDiff !== null && (
                                      <span className="ml-1 font-normal opacity-80 text-[10px] inline-flex items-baseline">
                                        (
                                        <RollingNumber
                                          value={ptsDiff}
                                          format={{
                                            signDisplay: "exceptZero",
                                            minimumFractionDigits: ptsDecimals,
                                            maximumFractionDigits: ptsDecimals,
                                            useGrouping: false,
                                          }}
                                          duration={280}
                                        />
                                        &nbsp;pts)
                                      </span>
                                    )}
                                  </span>
                                </div>
                              );
                            })}
                          </CollapsibleContent>
                        </div>
                      );
                    })()}
                  </div>
  );
}
