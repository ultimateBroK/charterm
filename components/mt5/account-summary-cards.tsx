"use client";

import { useMemo } from "react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import { useI18n } from "@/lib/i18n";
import { Kpi } from "@/components/panelui/kpi";
import { LineChart } from "@/components/panelui/line-chart";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { StatBandCard } from "@/components/panelui/stat-band-card";

type AccountSummaryCardsProps = {
  account: Mt5AccountSummary;
  history?: Mt5HistoryTrade[];
  positions?: Mt5Position[];
  compact?: boolean;
};

const usd = { style: "currency", currency: "USD" } as const;

function fmtUsd(value: number, signed = false): string {
  const abs = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (signed && value > 0) return `+$${abs}`;
  if (value < 0) return `-$${abs}`;
  return `$${abs}`;
}

export function AccountSummaryCards({
  account,
  history = [],
  positions = [],
  compact = false,
}: AccountSummaryCardsProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const m = t.mt5Monitor;

  const accountAge = useMemo(
    () => calculateAccountAgeFromTrades(history, positions),
    [history, positions],
  );
  const floatingProfit = Number(account.floatingProfit) || 0;
  const balance = Number(account.balance) || 0;
  const equity = Number(account.equity) || 0;
  const margin = Number(account.margin) || 0;
  const freeMargin = Number(account.freeMargin) || 0;
  const marginLevel = Number(account.marginLevel) || 0;

  const isProfitable = floatingProfit >= 0;
  const pnlPercent = balance > 0 ? (floatingProfit / balance) * 100 : 0;

  const totalRealizedPnl =
    account.totalRealizedProfit ??
    (account.initialBalance ? balance - account.initialBalance : 0);

  const isMarginSafe = marginLevel === 0 || marginLevel >= 500;
  const isMarginWarning = marginLevel > 0 && marginLevel < 500 && marginLevel >= 200;
  const isMarginDanger = marginLevel > 0 && marginLevel < 200;

  const freeMarginPercent =
    equity > 0
      ? Math.max(0, Math.min(100, (freeMargin / equity) * 100))
      : margin === 0
        ? 100
        : 0;
  const usedMarginPercent = Math.max(0, 100 - freeMarginPercent);

  const marginColor = isMarginDanger ? "destructive" : isMarginWarning ? "warning" : "success";
  const equityRatioPct =
    balance > 0 ? Math.min(100, Math.max(0, (equity / balance) * 100)) : 100;
  const equityProgressColor =
    equity >= balance * 0.995
      ? "success"
      : equity >= balance * 0.95
        ? "warning"
        : "destructive";

  const equityChartSeries = useMemo(() => {
    const startBal = account.initialBalance || balance;
    if (history.length > 0) {
      let running = startBal;
      const pts = [{ label: "Start", value: running }];
      const recent = history.slice(-24);
      for (let i = 0; i < recent.length; i++) {
        const tr = recent[i]!;
        running += (Number(tr.profit) || 0) + (Number(tr.commission) || 0) + (Number(tr.swap) || 0);
        pts.push({ label: `#${i + 1}`, value: Number(running.toFixed(2)) });
      }
      pts.push({ label: "Now", value: equity });
      return pts;
    }
    return [
      { label: "Start", value: balance },
      { label: "Now", value: equity },
    ];
  }, [history, account.initialBalance, balance, equity]);

  const floatingProgressValue =
    Math.abs(floatingProfit) >= 0.01
      ? Math.min(100, Math.max(6, Math.abs(pnlPercent) * 20))
      : 0;
  const floatingProgressColor =
    Math.abs(floatingProfit) < 0.01
      ? "muted"
      : isProfitable
        ? "success"
        : "destructive";

  const marginLevelMeterValue =
    marginLevel === 0 ? 1000 : Math.min(1000, marginLevel);

  return (
    <div className="grid grid-cols-2 items-stretch gap-2 lg:grid-cols-4">
      {/* Card 1: Balance & Equity — PanelUI LineChart + equity ratio */}
      <StatBandCard
        compact={compact}
        title={m.balanceEquity}
        action={account.broker || account.server || "MT5"}
        footer={
          <>
            <span>{account.login ? `#${account.login}` : "MT5"}</span>
            <span>
              Bal <strong className="font-mono text-foreground">{fmtUsd(balance)}</strong>
            </span>
          </>
        }
      >
        <Kpi className="flex-1 justify-between gap-1.5">
          <Kpi.Content layout="inline" className="items-end gap-2">
            <Kpi.Stat className="gap-0.5 min-w-0">
              <Kpi.Title className="text-xs truncate">
                {account.name || (account.login ? `#${account.login}` : "MT5")}
                {accountAge.accountAgeDays > 0
                  ? ` · ${accountAge.accountAgeDays}${isVi ? "n" : "d"}`
                  : ""}
              </Kpi.Title>
              <Kpi.Value className="text-xl sm:text-2xl font-mono font-bold leading-none">
                <RollingNumber value={equity} format={usd} />
              </Kpi.Value>
            </Kpi.Stat>
            <LineChart
              data={equityChartSeries}
              xDataKey="label"
              compact
              height={32}
              curve="monotone"
              className="w-18 sm:w-22 shrink-0"
              label={m.balanceEquity}
            >
              <LineChart.Area dataKey="value" color={equityProgressColor} opacity={0.22} />
              <LineChart.Line dataKey="value" color={equityProgressColor} strokeWidth={1.75} />
              <LineChart.Tooltip showLabel={false} formatValue={(v) => fmtUsd(v)} />
            </LineChart>
          </Kpi.Content>
          <Progress
            value={equityRatioPct}
            size="xs"
            color={equityProgressColor}
            aria-label={m.balanceEquity}
          />
        </Kpi>
      </StatBandCard>

      {/* Card 2: Floating P/L — Kpi.Trend + Progress */}
      <StatBandCard
        compact={compact}
        title={m.floatingPnl}
        action={<Kpi.Trend value={pnlPercent} variant="badge" />}
        label={isVi ? "Lãi / lỗ thả nổi" : "Open exposure"}
        value={
          <RollingNumber
            value={floatingProfit}
            format={{ ...usd, signDisplay: "exceptZero" }}
          />
        }
        valueClassName={isProfitable ? "text-bull" : "text-bear"}
        footer={
          <>
            <span>{m.realized}</span>
            <strong className={totalRealizedPnl >= 0 ? "font-mono text-bull" : "font-mono text-bear"}>
              {fmtUsd(totalRealizedPnl, true)}
            </strong>
          </>
        }
      >
        <Progress
          value={floatingProgressValue}
          size="sm"
          color={floatingProgressColor}
          aria-label={m.floatingPnl}
        />
      </StatBandCard>

      {/* Card 3: Free Margin — Segmented Free vs Used Progress */}
      <StatBandCard
        compact={compact}
        title={m.freeMargin}
        action={`${freeMarginPercent.toFixed(1)}% free`}
        label={isVi ? "Ký quỹ khả dụng" : "Available margin"}
        value={<RollingNumber value={freeMargin} format={usd} />}
        footer={
          <>
            <span>Used</span>
            <strong className="font-mono text-foreground">{fmtUsd(margin)}</strong>
          </>
        }
      >
        <Progress
          size="sm"
          aria-label={m.freeMargin}
          segments={[
            { value: freeMarginPercent, color: "info", label: "Free" },
            { value: usedMarginPercent, color: usedMarginPercent > 50 ? "warning" : "muted", label: "Used" },
          ]}
        />
      </StatBandCard>

      {/* Card 4: Margin Level — Compact Progress when compact, RangeMeter vs 500% when expanded */}
      <StatBandCard
        compact={compact}
        title={m.marginLevel}
        action={isVi ? "An toàn ≥ 500%" : "Safe ≥ 500%"}
        label={`Lev 1:${account.leverage || 100}`}
        value={
          marginLevel > 0 ? (
            <RollingNumber
              value={marginLevel}
              format={{ maximumFractionDigits: 1, minimumFractionDigits: 1 }}
            />
          ) : (
            m.safeMargin
          )
        }
        unit={marginLevel > 0 ? "%" : undefined}
        valueClassName={
          isMarginSafe ? "text-bull" : isMarginWarning ? "text-warn" : "text-bear"
        }
        badge={isMarginSafe ? "SAFE" : isMarginWarning ? "WARNING" : "DANGER"}
        badgeClassName={
          isMarginSafe ? "text-bull" : isMarginWarning ? "text-warn" : "text-bear"
        }
        meter={
          compact
            ? undefined
            : {
                min: 0,
                max: 1000,
                value: marginLevelMeterValue,
                marker: 500,
                color: marginColor,
                formatValue: () => (marginLevel === 0 ? "∞" : `${Math.round(marginLevel)}%`),
                label: m.marginLevel,
                valueText:
                  marginLevel === 0
                    ? "Safe margin"
                    : `${marginLevel.toFixed(1)} percent margin level`,
                scaleStart: "0%",
                scaleEnd: "1000%+",
              }
        }
        footer={
          compact ? (
            <>
              <span>Lev 1:{account.leverage || 100}</span>
              <span>{isVi ? "An toàn ≥ 500%" : "Safe ≥ 500%"}</span>
            </>
          ) : undefined
        }
      >
        {compact ? (
          <Progress
            value={marginLevel === 0 ? 100 : Math.min(100, (marginLevel / 1000) * 100)}
            size="sm"
            color={marginColor}
            aria-label={m.marginLevel}
          />
        ) : null}
      </StatBandCard>
    </div>
  );
}
