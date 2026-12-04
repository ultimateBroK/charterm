"use client";

import {
  FlameIcon,
  ShieldCheckIcon,
  TargetIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import { Kpi } from "@/components/panelui/kpi";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { useI18n } from "@/lib/i18n";
import type { ProprAccountSummary, ProprDerivedAccountRisk } from "@/lib/propr/types";
import { cn } from "@/lib/utils";

type ProprKpiStripProps = {
  account: ProprAccountSummary | null;
  risk: ProprDerivedAccountRisk | null;
};

const USD_FMT: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

function clampPct(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, v));
}

export function ProprKpiStrip({ account, risk }: ProprKpiStripProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const equity = risk?.equity ?? account?.balance ?? 0;
  const balance = risk?.balance ?? account?.balance ?? 0;
  const uPnl = risk?.totalUnrealizedPnl ?? 0;
  const avail = risk?.availableBalance ?? balance;
  const marginRatioPct = (risk?.marginRatio ?? 0) * 100;

  const dailyBuffer = risk?.dailyBufferUsd ?? 0;
  const dailyUsedPct = risk?.dailyLossUsedPct ?? 0;
  const dailyMaxPct = risk?.maxDailyLossPercent ?? account?.maxDailyLossPercent ?? 3;
  const dailyBarPct = dailyMaxPct > 0 ? clampPct((dailyUsedPct / dailyMaxPct) * 100) : 0;

  const ddBuffer = risk?.ddBufferUsd ?? 0;
  const ddUsedPct = risk?.drawdownUsedPct ?? 0;
  const ddMaxPct = risk?.maxDrawdownPercent ?? account?.maxDrawdownPercent ?? 6;
  const ddBarPct = ddMaxPct > 0 ? clampPct((ddUsedPct / ddMaxPct) * 100) : 0;

  const hasTarget = account?.profitTargetPercent != null && account.profitTargetPercent > 0;
  const targetPct = risk?.profitTargetPct ?? 0;
  const targetGoalPct = account?.profitTargetPercent ?? 10;
  const targetBarPct = hasTarget ? clampPct((Math.max(0, targetPct) / targetGoalPct) * 100) : 0;

  const shell = "h-full rounded-xl p-2 sm:px-2.5 sm:py-2 gap-1 shadow-none";
  const valueSize = "text-kpi-sm sm:text-kpi-sub font-mono font-bold leading-none tabular-nums";
  const iconBox = "size-5 rounded-md";

  return (
    <div className="grid grid-cols-2 items-stretch gap-1.5 lg:grid-cols-5 shrink-0">
      {/* 1. Equity & Balance */}
      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone="neutral" className={iconBox}>
            <WalletIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            {isVi ? "Vốn Ròng (Equity)" : "Live Equity"}
          </Kpi.Title>
          <Kpi.Actions>
            <span
              className={cn(
                "rounded px-1.5 py-0.5 font-mono text-micro tabular-nums",
                uPnl >= 0
                  ? "bg-emerald-500/12 text-emerald-400"
                  : "bg-rose-500/12 text-rose-400",
              )}
            >
              {uPnl >= 0 ? "+" : ""}
              {uPnl.toFixed(2)}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-0.5">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={equity} format={USD_FMT} />
          </Kpi.Value>
        </Kpi.Content>
        <Kpi.Footer className="pt-0.5 text-micro justify-between">
          <span className="text-muted-foreground">{isVi ? "Số dư" : "Balance"}</span>
          <span className="font-mono tabular-nums">${balance.toFixed(2)}</span>
        </Kpi.Footer>
      </Kpi>

      {/* 2. Available Margin */}
      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone="neutral" className={iconBox}>
            <TrendingUpIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            {isVi ? "Ký Quỹ Khả Dụng" : "Available Margin"}
          </Kpi.Title>
          <Kpi.Actions>
            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-micro text-muted-foreground">
              {account?.currency ?? "USDC"}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-0.5">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={avail} format={USD_FMT} />
          </Kpi.Value>
        </Kpi.Content>
        <Kpi.Footer className="pt-0.5 text-micro justify-between">
          <span className="text-muted-foreground">Margin Ratio</span>
          <span
            className={cn(
              "font-mono tabular-nums",
              marginRatioPct >= 75
                ? "text-rose-400"
                : marginRatioPct >= 40
                  ? "text-amber-400"
                  : "text-emerald-400",
            )}
          >
            {marginRatioPct.toFixed(2)}%
          </span>
        </Kpi.Footer>
      </Kpi>

      {/* 3. Daily Loss Buffer */}
      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon
            tone={dailyBarPct >= 80 ? "bad" : dailyBarPct >= 50 ? "flat" : "good"}
            className={iconBox}
          >
            <FlameIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            {isVi ? "Đệm Lỗ Ngày" : "Daily Loss Buffer"}
          </Kpi.Title>
          <Kpi.Actions>
            <span className="font-mono text-micro text-muted-foreground">
              {dailyUsedPct.toFixed(2)}%/{dailyMaxPct}%
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-1">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={dailyBuffer} format={USD_FMT} />
          </Kpi.Value>
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted/60">
            <div
              className={cn(
                "h-full transition-all duration-300",
                dailyBarPct >= 80
                  ? "bg-rose-500"
                  : dailyBarPct >= 50
                    ? "bg-amber-400"
                    : "bg-emerald-400",
              )}
              style={{ width: `${dailyBarPct}%` }}
            />
          </div>
        </Kpi.Content>
        <Kpi.Footer className="pt-0.5 text-micro justify-between">
          <span className="text-muted-foreground">{isVi ? "Sàn ngày" : "Daily Floor"}</span>
          <span className="font-mono tabular-nums">${(risk?.dailyLimit ?? 0).toFixed(2)}</span>
        </Kpi.Footer>
      </Kpi>

      {/* 4. Max Drawdown Buffer */}
      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon
            tone={ddBarPct >= 80 ? "bad" : ddBarPct >= 50 ? "flat" : "good"}
            className={iconBox}
          >
            <ShieldCheckIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            {isVi ? "Đệm Drawdown" : "Max DD Buffer"}
          </Kpi.Title>
          <Kpi.Actions>
            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
              {account?.drawdownType ?? "static"}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-1">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={ddBuffer} format={USD_FMT} />
          </Kpi.Value>
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted/60">
            <div
              className={cn(
                "h-full transition-all duration-300",
                ddBarPct >= 80
                  ? "bg-rose-500"
                  : ddBarPct >= 50
                    ? "bg-amber-400"
                    : "bg-emerald-400",
              )}
              style={{ width: `${ddBarPct}%` }}
            />
          </div>
        </Kpi.Content>
        <Kpi.Footer className="pt-0.5 text-micro justify-between">
          <span className="text-muted-foreground">
            {ddUsedPct.toFixed(2)}%/{ddMaxPct}%
          </span>
          <span className="font-mono tabular-nums">
            HWM ${(risk?.highWaterMark ?? balance).toFixed(2)}
          </span>
        </Kpi.Footer>
      </Kpi>

      {/* 5. Profit Target / Funded Split */}
      <Kpi surface className={cn(shell, "col-span-2 lg:col-span-1")}>
        <Kpi.Header>
          <Kpi.Icon tone="neutral" className={iconBox}>
            <TargetIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            {hasTarget
              ? isVi
                ? "Mục Tiêu Pha"
                : "Phase Target"
              : isVi
                ? "Hiệu Suất Funded"
                : "Funded Performance"}
          </Kpi.Title>
          <Kpi.Actions>
            <span className="font-mono text-micro text-muted-foreground">
              {hasTarget ? `+${targetGoalPct}%` : `${account?.profitSplitPercent ?? 80}% split`}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-1">
          <Kpi.Value
            className={cn(
              valueSize,
              targetPct > 0 ? "text-emerald-400" : targetPct < 0 ? "text-rose-400" : "",
            )}
          >
            {targetPct >= 0 ? "+" : ""}
            {targetPct.toFixed(2)}%
          </Kpi.Value>
          {hasTarget && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted/60">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${targetBarPct}%` }}
              />
            </div>
          )}
        </Kpi.Content>
        <Kpi.Footer className="pt-0.5 text-micro justify-between">
          <span className="text-muted-foreground">
            {hasTarget ? (isVi ? "Còn lại" : "Remaining") : isVi ? "Gốc" : "Initial"}
          </span>
          <span className="font-mono tabular-nums">
            $
            {(hasTarget
              ? (risk?.profitRemainingUsd ?? 0)
              : (account?.initialBalance ?? 0)
            ).toFixed(2)}
          </span>
        </Kpi.Footer>
      </Kpi>
    </div>
  );
}
