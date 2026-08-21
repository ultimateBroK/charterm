"use client";

import React, { memo } from "react";
import { CollapsibleToolWrapper } from "@/components/tool-ui/shared/collapsible-tool-wrapper";
import { LoadingRow, ErrorCard } from "./common";
import { useI18n } from "@/lib/i18n";
import {
  BrainIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ClockIcon,
  ShieldAlertIcon,
  SparklesIcon,
  TrendingUpIcon,
  FlameIcon,
} from "lucide-react";

export const TradeMemoryRender = memo(function TradeMemoryRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; action?: string };
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isRunning = status?.type === "running" || result == null;
  const sym = (args?.symbol || (result as any)?.symbol || "FOREX").toUpperCase();

  const title = isVi
    ? `Hệ Thống Trí Tuệ 3 Tầng & Ký Ức Thực Chiến - ${sym}`
    : `3-Tier AI Intelligence & Trade Memory - ${sym}`;

  if (isRunning) {
    return (
      <CollapsibleToolWrapper
        title={title}
        badge={isVi ? "Ký Ức & Xác Suất" : "Memory & Stats"}
        status="running"
      >
        <LoadingRow
          label={
            isVi
              ? "Đang truy vấn ký ức lệnh cũ & tính toán xác suất mẫu hình..."
              : "Retrieving trade memories & pattern probabilities..."
          }
        />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge={isVi ? "Lỗi" : "Error"} status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  const data = result as any;

  return (
    <CollapsibleToolWrapper
      title={title}
      badge={isVi ? "3 Tầng Trí Tuệ" : "3-Tier Intelligence"}
      status="complete"
    >
      <div className="space-y-4 p-1 text-xs text-foreground">
        {/* Tầng 1: Header Stats Ký Ức Thực Chiến */}
        {data.kind === "trade_memory_overview" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="glass-inset flex flex-col p-2.5 rounded-xl border border-border/50">
              <span className="text-[10px] text-muted-foreground">Tổng Ký Ức</span>
              <span className="text-base font-bold text-foreground mt-0.5">
                {data.totalMemories ?? 0} <span className="text-xs font-normal text-muted-foreground">lệnh</span>
              </span>
            </div>
            <div className="glass-inset flex flex-col p-2.5 rounded-xl border border-border/50">
              <span className="text-[10px] text-muted-foreground">Thắng / Thua</span>
              <span className="text-base font-bold mt-0.5 flex items-center gap-1.5">
                <span className="text-emerald-500 font-semibold">{data.winCount ?? 0}W</span>
                <span className="text-muted-foreground/50">/</span>
                <span className="text-rose-500 font-semibold">{data.lossCount ?? 0}L</span>
              </span>
            </div>
            <div className="glass-inset flex flex-col p-2.5 rounded-xl border border-border/50">
              <span className="text-[10px] text-muted-foreground">Win Rate Lịch Sử</span>
              <span className="text-base font-bold text-primary mt-0.5">
                {data.winRate != null ? `${data.winRate}%` : "Chưa có"}
              </span>
            </div>
            <div className="glass-inset flex flex-col p-2.5 rounded-xl border border-border/50">
              <span className="text-[10px] text-muted-foreground">Cơ Chế Học Hỏi</span>
              <span className="text-xs font-semibold text-indigo-400 mt-1 flex items-center gap-1">
                <BrainIcon className="size-3.5" /> Auto-Reflection
              </span>
            </div>
          </div>
        )}

        {/* Danh sách Ký ức bài học gần nhất */}
        {Array.isArray(data.memories) && data.memories.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-[11px] text-muted-foreground uppercase tracking-wider">
              <SparklesIcon className="size-3 text-amber-400" />
              <span>Ký Ức Lệnh & Bài Học Rút Ra Gần Nhất (Tầng 1)</span>
            </div>
            <div className="space-y-1.5">
              {data.memories.slice(0, 4).map((m: any) => {
                const isWin = m.status === "TP_HIT";
                const isLoss = m.status === "SL_HIT";
                return (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-muted/30 border border-border/40 hover:bg-muted/50 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        {isWin ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500 text-[10px] font-bold">
                            <CheckCircle2Icon className="size-3" /> WIN ({m.pnlPips > 0 ? `+${m.pnlPips}p` : ""})
                          </span>
                        ) : isLoss ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-500/15 text-rose-500 text-[10px] font-bold">
                            <XCircleIcon className="size-3" /> LOSS ({m.pnlPips}p)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 text-[10px] font-bold">
                            <ClockIcon className="size-3" /> PENDING
                          </span>
                        )}
                        <span className="font-bold">{m.direction} {m.symbol}</span>
                        <span className="text-[10px] text-muted-foreground uppercase font-mono">[{m.timeframe}]</span>
                        {m.session && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-muted text-muted-foreground font-mono">
                            {m.session}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        Entry: {m.entryPrice} | SL: {m.stopLoss} | TP: {m.takeProfit}
                      </span>
                    </div>

                    {m.lesson ? (
                      <p className="text-[11px] text-foreground/90 pl-1 border-l-2 border-primary/50 italic">
                        💡 <strong>Bài học:</strong> {m.lesson}
                      </p>
                    ) : m.setupReason ? (
                      <p className="text-[11px] text-muted-foreground pl-1">
                        🎯 <em>Lý do:</em> {m.setupReason}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tầng 2: Bảng Xác Suất Mẫu Hình Phiên Mỹ & Phiên Âu */}
        {Array.isArray(data.patterns) && data.patterns.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-[11px] text-muted-foreground uppercase tracking-wider">
              <TrendingUpIcon className="size-3 text-sky-400" />
              <span>Xác Suất Mẫu Hình Định Lượng Đa Phiên (Tầng 2)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {data.patterns.map((p: any) => (
                <div
                  key={p.patternId}
                  className="p-2.5 rounded-xl bg-muted/20 border border-border/40 space-y-1.5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-[11px] text-foreground">{p.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-[10px] font-bold shrink-0">
                        {p.session}
                      </span>
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{p.sessionTimeUtc7}</div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-border/30">
                    <span className="text-emerald-500 font-bold">Win Rate: {p.winRate}%</span>
                    <span className="text-muted-foreground">Avg R:R: 1:{p.avgRr}</span>
                    <span className="font-semibold text-sky-400">+{p.expectancy}R</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tầng 3: Hồ Sơ Cá Tính Cặp Tiền */}
        {data.profile && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-[11px] text-muted-foreground uppercase tracking-wider">
              <FlameIcon className="size-3 text-amber-500" />
              <span>Hồ Sơ Đặc Tính & Cạm Bẫy Cặp Tiền (Tầng 3)</span>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">
                  {data.profile.symbol} - {data.profile.name}
                </span>
                <span className="text-[10px] text-amber-500 font-medium">
                  Đệm SL khuyến nghị: ≥ {data.profile.minSlBufferPips} pips
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-foreground/80">
                {data.profile.personalityRules}
              </p>
              {Array.isArray(data.profile.knownTraps) && data.profile.knownTraps.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-amber-500/15">
                  <span className="text-[10px] font-semibold text-rose-400 flex items-center gap-1">
                    <ShieldAlertIcon className="size-3" /> Cạm bẫy cần tránh:
                  </span>
                  <ul className="list-disc list-inside text-[10px] text-muted-foreground space-y-0.5">
                    {data.profile.knownTraps.map((trap: string, idx: number) => (
                      <li key={idx}>{trap}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </CollapsibleToolWrapper>
  );
});
