"use client";

import React from "react";
import {
  BrainIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ClockIcon,
  HistoryIcon,
  ShieldAlertIcon,
  TrendingUpIcon,
  FlameIcon,
} from "lucide-react";
import { createToolRenderer } from "@/components/tool-ui/shared/create-tool-renderer";
import { ToolReveal, ToolStaggerRow } from "./panels/tool-motion";

interface TradeMemoryOutput {
  kind?: string;
  symbol?: string;
  totalMemories?: number;
  winCount?: number;
  lossCount?: number;
  winRate?: number | null;
  memories?: Array<{
    id: string;
    symbol: string;
    direction: string;
    timeframe: string;
    session?: string;
    status: string;
    pnlPips?: number;
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    lesson?: string;
    setupReason?: string;
  }>;
  patterns?: Array<{
    patternId: string;
    name: string;
    session: string;
    sessionTimeUtc7: string;
    winRate: number;
    avgRr: number;
    expectancy: number;
  }>;
  profile?: {
    symbol: string;
    name: string;
    minSlBufferPips: number;
    personalityRules: string;
    knownTraps?: string[];
  };
}

export const TradeMemoryRender = createToolRenderer<
  TradeMemoryOutput,
  { symbol?: string; action?: string }
>({
  title: ({ isVi, data, args }) => {
    const sym = (args?.symbol || data?.symbol || "FX").toUpperCase();
    return isVi ? `Bộ nhớ giao dịch (${sym})` : `Trade memory (${sym})`;
  },
  badge: ({ isVi, data }) => {
    if (data?.totalMemories != null) {
      return isVi ? `${data.totalMemories} bản ghi` : `${data.totalMemories} records`;
    }
    return isVi ? "Bộ nhớ" : "Memory";
  },
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang truy vấn lịch sử thiết lập & xác suất mẫu hình…"
      : "Retrieving trade memories & pattern probabilities…",
  render: ({ data, isVi }) => {
    const hasBody =
      data.kind === "trade_memory_overview" ||
      (Array.isArray(data.memories) && data.memories.length > 0) ||
      (Array.isArray(data.patterns) && data.patterns.length > 0) ||
      Boolean(data.profile) ||
      data.kind === "trade_memory_recorded";

    if (!hasBody) return null;

    return (
      <ToolReveal className="space-y-3 text-xs text-foreground">
        {data.kind === "trade_memory_overview" && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-border/50 pb-2.5 sm:grid-cols-4">
            <div>
              <span className="text-micro text-muted-foreground">{isVi ? "Tổng bản ghi" : "Total"}</span>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                {data.totalMemories ?? 0}
              </div>
            </div>
            <div>
              <span className="text-micro text-muted-foreground">{isVi ? "Thắng / Thua" : "W / L"}</span>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                <span className="text-bull">{data.winCount ?? 0}W</span>
                <span className="mx-1 text-muted-foreground">/</span>
                <span className="text-bear">{data.lossCount ?? 0}L</span>
              </div>
            </div>
            <div>
              <span className="text-micro text-muted-foreground">Win Rate</span>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-primary">
                {data.winRate != null ? `${data.winRate}%` : "—"}
              </div>
            </div>
            <div>
              <span className="text-micro text-muted-foreground">{isVi ? "Phản tư" : "Learning"}</span>
              <div className="mt-1 flex items-center gap-1 text-micro font-medium text-foreground/85">
                <BrainIcon className="size-3.5 text-primary" /> Auto-Reflection
              </div>
            </div>
          </div>
        )}

        {data.kind === "trade_memory_recorded" && (
          <p className="rounded-lg border border-bull/35 bg-bull/10 px-2.5 py-1.5 text-micro text-foreground">
            {isVi ? "Đã lưu thiết lập vào bộ nhớ giao dịch." : "Setup recorded to trade memory."}
          </p>
        )}

        {Array.isArray(data.memories) && data.memories.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-micro font-medium text-muted-foreground">
              <HistoryIcon className="size-3 text-warn" />
              <span>{isVi ? "Bài học gần nhất" : "Recent lessons"}</span>
            </div>
            <div className="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/60 bg-background/40 dark:bg-black/30">
              {data.memories.slice(0, 4).map((m, i) => {
                const isWin = m.status === "TP_HIT";
                const isLoss = m.status === "SL_HIT";
                return (
                  <ToolStaggerRow
                    key={m.id}
                    index={i}
                    className="space-y-1 px-3 py-2 transition-colors hover:bg-muted/30"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isWin ? (
                          <span className="inline-flex items-center gap-1 text-micro font-semibold text-bull">
                            <CheckCircle2Icon className="size-3" /> WIN {m.pnlPips && m.pnlPips > 0 ? `+${m.pnlPips}p` : ""}
                          </span>
                        ) : isLoss ? (
                          <span className="inline-flex items-center gap-1 text-micro font-semibold text-bear">
                            <XCircleIcon className="size-3" /> LOSS {m.pnlPips != null ? `${m.pnlPips}p` : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-micro font-semibold text-warn">
                            <ClockIcon className="size-3" /> PENDING
                          </span>
                        )}
                        <span className="font-semibold">{m.direction} {m.symbol}</span>
                        <span className="font-mono text-micro uppercase text-muted-foreground">{m.timeframe}</span>
                      </div>
                      <span className="flex flex-wrap items-center gap-x-2 font-mono text-micro tabular-nums text-muted-foreground">
                        <span>E {m.entryPrice}</span>
                        <span>SL {m.stopLoss}</span>
                        <span>TP {m.takeProfit}</span>
                      </span>
                    </div>
                    {m.lesson ? (
                      <p className="text-micro text-foreground/90">
                        {isVi ? "Bài học: " : "Lesson: "}
                        {m.lesson}
                      </p>
                    ) : m.setupReason ? (
                      <p className="text-micro text-muted-foreground">
                        {isVi ? "Lý do: " : "Reason: "}
                        {m.setupReason}
                      </p>
                    ) : null}
                  </ToolStaggerRow>
                );
              })}
            </div>
          </div>
        )}

        {Array.isArray(data.patterns) && data.patterns.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-micro font-medium text-muted-foreground">
              <TrendingUpIcon className="size-3 text-info" />
              <span>{isVi ? "Xác suất mẫu hình theo phiên" : "Session pattern probabilities"}</span>
            </div>
            <div className="divide-y divide-border/40 border-y border-border/50">
              {data.patterns.map((p) => (
                <div key={p.patternId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <div className="font-medium text-foreground">{p.name}</div>
                    <div className="text-micro text-muted-foreground">
                      {p.session} ({p.sessionTimeUtc7})
                    </div>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-micro tabular-nums">
                    <span className="font-semibold text-bull">WR {p.winRate}%</span>
                    <span className="text-muted-foreground">1:{p.avgRr}</span>
                    <span className="text-info">+{p.expectancy}R</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.profile && (
          <div className="space-y-1.5 rounded-lg border border-border/60 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <FlameIcon className="size-3.5 text-warn" />
                {data.profile.symbol} ({data.profile.name})
              </span>
              <span className="font-mono text-micro text-warn tabular-nums">
                {isVi ? "Đệm SL ≥" : "SL buffer ≥"} {data.profile.minSlBufferPips}p
              </span>
            </div>
            <p className="text-micro leading-relaxed text-muted-foreground">
              {data.profile.personalityRules}
            </p>
            {Array.isArray(data.profile.knownTraps) && data.profile.knownTraps.length > 0 && (
              <div className="space-y-0.5 pt-1">
                <span className="flex items-center gap-1 text-micro font-medium text-bear">
                  <ShieldAlertIcon className="size-3" /> {isVi ? "Cạm bẫy cần tránh" : "Known traps"}
                </span>
                <ul className="list-inside list-disc text-micro text-muted-foreground">
                  {data.profile.knownTraps.map((trap, idx) => (
                    <li key={idx}>{trap}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </ToolReveal>
    );
  },
});
