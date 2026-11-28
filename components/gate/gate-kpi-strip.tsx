"use client";

import { CoinsIcon, LandmarkIcon, TrendingUpIcon, WalletIcon } from "lucide-react";
import { Kpi } from "@/components/panelui/kpi";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { convertUsdtToCurrency, formatMoney } from "@/lib/gate/format";
import type { DisplayCurrency, GateAccountSnapshot, GateFxRates } from "@/lib/gate/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type GateKpiStripProps = {
  snapshot: GateAccountSnapshot | null;
  fx: GateFxRates | null;
  currency: DisplayCurrency;
  compact?: boolean;
};

function rollingFormatFor(currency: DisplayCurrency): Intl.NumberFormatOptions {
  if (currency === "BTC") {
    return { minimumFractionDigits: 6, maximumFractionDigits: 6 };
  }
  if (currency === "VND") {
    return { maximumFractionDigits: 0 };
  }
  return { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 };
}

export function GateKpiStrip({
  snapshot,
  fx,
  currency,
  compact = true,
}: GateKpiStripProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const m = snapshot?.metrics;

  const totalNavUsdt = m?.totalNavUsdt ?? 0;
  const unrealizedPnlUsdt = m?.unrealizedPnlUsdt ?? 0;
  const todayPnlUsdt = m?.todayPnlUsdt ?? 0;
  const stocksEquityUsdt = m?.stocksEquityUsdt ?? 0;
  const stocksCashUsdt = m?.stocksCashUsdt ?? 0;
  const totalDividendsUsdt = m?.totalDividendsUsdt ?? 0;
  const totalStockFeesUsdt = m?.totalStockFeesUsdt ?? 0;
  const earnTotalUsdt = m?.earnTotalUsdt ?? 0;
  const spotTotalUsdt = m?.spotTotalUsdt ?? 0;

  const navDisplay = convertUsdtToCurrency(totalNavUsdt, currency, fx);
  const pnlDisplay = convertUsdtToCurrency(unrealizedPnlUsdt, currency, fx);
  const stocksDisplay = convertUsdtToCurrency(stocksEquityUsdt, currency, fx);
  const yieldDisplay = convertUsdtToCurrency(totalDividendsUsdt + earnTotalUsdt, currency, fx);

  const fmt = rollingFormatFor(currency);
  const suffix = currency === "BTC" ? " BTC" : currency === "VND" ? " ₫" : "";
  const pnlPositive = unrealizedPnlUsdt >= 0;
  const todayPositive = todayPnlUsdt >= 0;
  const pnlPct =
    m && m.stocksCostBasisUsdt > 0
      ? (unrealizedPnlUsdt / m.stocksCostBasisUsdt) * 100
      : 0;

  const shell = compact
    ? "h-full rounded-xl p-2 sm:px-2.5 sm:py-1.5 gap-1 shadow-none"
    : "h-full rounded-2xl p-3 gap-1.5 shadow-none";
  const valueSize = compact
    ? "text-kpi-sm sm:text-kpi-sub font-mono font-bold leading-none"
    : "text-kpi-sub sm:text-kpi-hero font-mono font-bold leading-none";
  const iconBox = compact ? "size-5 rounded-md" : "size-6 rounded-md";
  const footerPad = compact ? "pt-0.5 text-micro justify-between" : "pt-1 text-micro justify-between";

  return (
    <div className="grid grid-cols-2 items-stretch gap-1.5 lg:grid-cols-4 shrink-0">
      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone="neutral" className={iconBox}>
            <WalletIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            {isVi ? "Tổng Tài Sản (NAV)" : "Total Net Asset Value"}
          </Kpi.Title>
          <Kpi.Actions>
            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-micro text-muted-foreground">
              {snapshot?.unifiedMode ? snapshot.unifiedMode.toUpperCase() : "GATE"}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-0.5">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={navDisplay} format={fmt} />
            {suffix}
          </Kpi.Value>
        </Kpi.Content>
        <Kpi.Footer className={footerPad}>
          <span className="font-mono tabular-nums">UID {snapshot?.accountUid || "—"}</span>
          <span className="font-mono tabular-nums">
            {currency === "USDT"
              ? `${(m?.totalNavBtc ?? 0).toFixed(6)} BTC`
              : formatMoney(totalNavUsdt, "USDT", fx)}
          </span>
        </Kpi.Footer>
      </Kpi>

      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone={pnlPositive ? "good" : "bad"} className={iconBox}>
            <TrendingUpIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            {isVi ? "PnL Chưa Chốt & Hôm Nay" : "Unrealized & Today PnL"}
          </Kpi.Title>
          <Kpi.Actions>
            <span
              className={cn(
                "rounded px-1.5 py-0.5 font-mono text-micro tabular-nums",
                pnlPositive
                  ? "bg-success/15 text-[var(--success)]"
                  : "bg-destructive/15 text-destructive",
              )}
            >
              {pnlPct >= 0 ? "+" : ""}
              {pnlPct.toFixed(2)}%
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-0.5">
          <Kpi.Value
            className={cn(
              valueSize,
              pnlPositive ? "text-[var(--success)]" : "text-destructive",
            )}
          >
            {unrealizedPnlUsdt > 0 ? "+" : ""}
            <RollingNumber value={pnlDisplay} format={fmt} />
            {suffix}
          </Kpi.Value>
        </Kpi.Content>
        <Kpi.Footer className={footerPad}>
          <span>{isVi ? "Hôm nay:" : "Today:"}</span>
          <span
            className={cn(
              "font-mono font-medium tabular-nums",
              todayPositive ? "text-[var(--success)]" : "text-destructive",
            )}
          >
            {formatMoney(todayPnlUsdt, currency, fx, { signed: true })}
          </span>
        </Kpi.Footer>
      </Kpi>

      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone="neutral" className={iconBox}>
            <LandmarkIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            Gate Stocks / ETF
          </Kpi.Title>
          <Kpi.Actions>
            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-micro text-muted-foreground tabular-nums">
              {snapshot?.stockPositions.length ?? 0} {isVi ? "mã" : "pos"}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-0.5">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={stocksDisplay} format={fmt} />
            {suffix}
          </Kpi.Value>
        </Kpi.Content>
        <Kpi.Footer className={footerPad}>
          <span className="tabular-nums">{isVi ? "Tiền mặt:" : "Cash:"} {formatMoney(stocksCashUsdt, currency, fx)}</span>
          <span className="font-mono tabular-nums">
            {totalNavUsdt > 0 ? `${((stocksEquityUsdt / totalNavUsdt) * 100).toFixed(1)}%` : "0%"}
          </span>
        </Kpi.Footer>
      </Kpi>

      <Kpi surface className={shell}>
        <Kpi.Header>
          <Kpi.Icon tone="good" className={iconBox}>
            <CoinsIcon />
          </Kpi.Icon>
          <Kpi.Title className="text-micro uppercase tracking-wider">
            {isVi ? "Cổ Tức, Earn & Spot" : "Dividends, Earn & Spot"}
          </Kpi.Title>
          <Kpi.Actions>
            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-micro text-muted-foreground tabular-nums">
              Fee {formatMoney(totalStockFeesUsdt, "USDT", fx)}
            </span>
          </Kpi.Actions>
        </Kpi.Header>
        <Kpi.Content className="flex-1 flex-col items-start justify-end gap-0.5">
          <Kpi.Value className={valueSize}>
            <RollingNumber value={yieldDisplay} format={fmt} />
            {suffix}
          </Kpi.Value>
        </Kpi.Content>
        <Kpi.Footer className={footerPad}>
          <span className="tabular-nums">
            {isVi ? "Cổ tức:" : "Div:"}{" "}
            {formatMoney(totalDividendsUsdt, currency, fx, {
              decimals: currency === "USDT" ? 4 : undefined,
            })}
          </span>
          <span className="font-mono tabular-nums">
            Spot {formatMoney(spotTotalUsdt, currency, fx)}
          </span>
        </Kpi.Footer>
      </Kpi>
    </div>
  );
}
