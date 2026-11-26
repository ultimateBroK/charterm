"use client";

import { useMemo } from "react";
import {
  WalletIcon,
  TrendingUpIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  ActivityIcon,
  CalendarDaysIcon,
} from "lucide-react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Kpi } from "@/components/panelui/kpi";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";

type AccountSummaryCardsProps = {
  account: Mt5AccountSummary;
  history?: Mt5HistoryTrade[];
  positions?: Mt5Position[];
  compact?: boolean;
};

const usd = { style: "currency", currency: "USD" } as const;

export function AccountSummaryCards({ account, history = [], positions = [], compact = false }: AccountSummaryCardsProps) {
  const { t, locale } = useI18n();
  const m = t.mt5Monitor;

  const accountAge = useMemo(
    () => calculateAccountAgeFromTrades(history, positions),
    [history, positions]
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
  const isRealizedProfitable = totalRealizedPnl >= 0;

  const isMarginSafe = marginLevel === 0 || marginLevel >= 500;
  const isMarginWarning = marginLevel > 0 && marginLevel < 500 && marginLevel >= 200;
  const isMarginDanger = marginLevel > 0 && marginLevel < 200;

  const freeMarginPercent =
    equity > 0
      ? Math.max(0, Math.min(100, (freeMargin / equity) * 100))
      : margin === 0
      ? 100
      : 0;

  const marginTone = isMarginDanger ? "bad" : isMarginWarning ? "flat" : "good";
  const marginColor = isMarginDanger ? "destructive" : isMarginWarning ? "warning" : "success";
  const equityRatioPct =
    balance > 0 ? Math.min(100, Math.max(0, (equity / balance) * 100)) : 100;
  const equityProgressColor =
    equity >= balance * 0.995
      ? "success"
      : equity >= balance * 0.95
        ? "warning"
        : "destructive";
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
  const marginLevelProgressValue =
    marginLevel === 0 ? 100 : Math.min(100, (marginLevel / 1000) * 100);
  const shell = compact
    ? "h-full rounded-xl p-2 sm:px-2.5 sm:py-1.5 gap-1 shadow-none"
    : "h-full rounded-2xl p-3 gap-1.5 shadow-none";
  const valueSize = compact
    ? "text-kpi-sm sm:text-kpi-sub font-mono font-bold leading-none"
    : "text-kpi-sub sm:text-kpi-hero font-mono font-bold leading-none";
  const footerPad = compact ? "pt-1 text-micro" : "pt-1.5 text-micro";
  const bottomCluster = "mt-auto flex flex-col gap-1.5";

  return (
    <div className="grid grid-cols-2 items-stretch gap-2 lg:grid-cols-4">
      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone="neutral" className={cn("rounded-md", compact ? "size-5" : "size-6")}>
            <WalletIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">{m.balanceEquity}</Kpi.Title>
          <Kpi.Actions>
            <span
              className="hidden max-w-[110px] truncate rounded bg-secondary px-1.5 py-0.5 font-mono text-micro text-muted-foreground sm:inline-block"
              title={account.broker || account.server || "MT5"}
            >
              {account.broker || account.server || "MT5"}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-0.5">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={equity} format={usd} />
          </Kpi.Value>
          {account.name && !compact && (
            <span
              className="max-w-full truncate text-micro font-medium text-muted-foreground"
              title={account.name}
            >
              {account.name}
            </span>
          )}
        </Kpi.Content>
        <div className={bottomCluster}>
          <Kpi.Footer className={cn("flex-wrap justify-between gap-x-2 border-t border-border", footerPad)}>
            <span className="truncate">{account.login ? `#${account.login}` : "MT5"}</span>
            <span>
              Bal{" "}
              <strong className="font-semibold text-foreground">
                <RollingNumber value={balance} format={usd} />
              </strong>
            </span>
            {accountAge.accountAgeDays > 0 ? (
              <span
                className="flex shrink-0 items-center gap-1 font-semibold text-primary"
                title={
                  accountAge.firstTradeDate
                    ? locale === "vi"
                      ? `Lệnh đầu tiên: ${accountAge.firstTradeDate}`
                      : `First trade: ${accountAge.firstTradeDate}`
                    : undefined
                }
              >
                <CalendarDaysIcon className="size-3" />
                <span>{locale === "vi" ? `${accountAge.accountAgeDays} ngày tuổi` : `${accountAge.accountAgeDays}d age`}</span>
              </span>
            ) : (
              <span className="shrink-0">Lev 1:{account.leverage || 100}</span>
            )}
          </Kpi.Footer>
          <Progress
            value={equityRatioPct}
            size="sm"
            color={equityProgressColor}
            aria-label={m.balanceEquity}
          />
        </div>
      </Kpi>

      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone={isProfitable ? "good" : "bad"} className={cn("rounded-md", compact ? "size-5" : "size-6")}>
            <TrendingUpIcon className={cn(!isProfitable && "rotate-180")} />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">{m.floatingPnl}</Kpi.Title>
        </Kpi.Header>
        <Kpi.Content className="flex-1 items-end">
          <Kpi.Value className={cn(valueSize, isProfitable ? "text-bull" : "text-bear")}>
            <RollingNumber
              value={floatingProfit}
              format={{ ...usd, signDisplay: "exceptZero" }}
            />
          </Kpi.Value>
          <Kpi.Trend value={pnlPercent} variant="badge" />
        </Kpi.Content>
        <div className={bottomCluster}>
          <Kpi.Footer className={cn("justify-between border-t border-border", footerPad)}>
            <span>{m.realized}</span>
            <span className={cn("font-semibold", isRealizedProfitable ? "text-bull" : "text-bear")}>
              <RollingNumber
                value={totalRealizedPnl}
                format={{ ...usd, signDisplay: "exceptZero" }}
              />
            </span>
          </Kpi.Footer>
          <Progress
            value={floatingProgressValue}
            size="sm"
            color={floatingProgressColor}
            aria-label={m.floatingPnl}
          />
        </div>
      </Kpi>

      <Kpi surface color="info" className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone="neutral" className={cn("rounded-md bg-info/15 text-info", compact ? "size-5" : "size-6")}>
            <ActivityIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">{m.freeMargin}</Kpi.Title>
          <Kpi.Actions>
            <span className="font-sans tabular-nums text-micro font-semibold text-info">
              <RollingNumber
                value={freeMarginPercent / 100}
                format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
              />
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 items-end">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={freeMargin} format={usd} />
          </Kpi.Value>
        </Kpi.Content>
        <div className={bottomCluster}>
          <Kpi.Footer className={cn("justify-between border-t border-border", footerPad)}>
            <span>Used</span>
            <strong className="font-semibold text-foreground">
              <RollingNumber value={margin} format={usd} />
            </strong>
          </Kpi.Footer>
          <Progress
            value={freeMarginPercent}
            size="sm"
            color="info"
            aria-label={m.freeMargin}
          />
        </div>
      </Kpi>

      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone={marginTone} className={cn("rounded-md", compact ? "size-5" : "size-6")}>
            {isMarginSafe ? <ShieldCheckIcon /> : <AlertTriangleIcon />}
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">{m.marginLevel}</Kpi.Title>
          <Kpi.Actions>
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-micro font-bold uppercase tracking-tight",
                isMarginSafe && "bg-bull/15 text-bull",
                isMarginWarning && "bg-warn/15 text-warn",
                isMarginDanger && "bg-bear/15 text-bear",
              )}
            >
              {isMarginSafe ? "SAFE" : isMarginWarning ? "WARNING" : "DANGER"}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 items-end">
          <Kpi.Value
            className={cn(
              valueSize,
              isMarginSafe && "text-bull",
              isMarginWarning && "text-warn",
              isMarginDanger && "text-bear",
            )}
          >
            {marginLevel > 0 ? (
              <RollingNumber value={marginLevel} format={{ maximumFractionDigits: 1, minimumFractionDigits: 1 }} />
            ) : (
              m.safeMargin
            )}
            {marginLevel > 0 ? <span className="text-base">%</span> : null}
          </Kpi.Value>
        </Kpi.Content>
        <div className={bottomCluster}>
          <Kpi.Footer className={cn("justify-between border-t border-border", footerPad)}>
            <span>Lev 1:{account.leverage || 100}</span>
            <span className="font-medium text-muted-foreground">
              {locale === "vi" ? "An toàn ≥ 500%" : "Safe ≥ 500%"}
            </span>
          </Kpi.Footer>
          <Progress
            value={marginLevelProgressValue}
            size="sm"
            color={marginColor}
            aria-label={m.marginLevel}
          />
        </div>
      </Kpi>
    </div>
  );
}
