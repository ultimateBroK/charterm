"use client";

import { Kpi } from "@/components/panelui/kpi";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { StatBandCard } from "@/components/panelui/stat-band-card";
import { convertUsdtToCurrency, formatMoney } from "@/lib/gate/format";
import type { DisplayCurrency, GateAccountSnapshot, GateFxRates } from "@/lib/gate/types";
import { useI18n } from "@/lib/i18n";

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

  const navTotal = Math.max(0, totalNavUsdt);
  const stocksSharePct = navTotal > 0 ? Math.min(100, (stocksEquityUsdt / navTotal) * 100) : 0;
  const earnSharePct = navTotal > 0 ? Math.min(100, (earnTotalUsdt / navTotal) * 100) : 0;
  const spotSharePct = navTotal > 0 ? Math.min(100, (spotTotalUsdt / navTotal) * 100) : 0;
  const cashSharePct = navTotal > 0 ? Math.max(0, 100 - stocksSharePct - earnSharePct - spotSharePct) : 0;

  return (
    <div className="grid grid-cols-1 items-stretch gap-2 sm:grid-cols-2 lg:grid-cols-4 shrink-0 [&_[data-slot=stat-content]]:basis-36 [&_[data-slot=frame-title]]:whitespace-normal [&_[data-slot=stat-value]]:text-xl xl:[&_[data-slot=stat-value]]:text-2xl">
      {/* Card 1: Net asset value — Segmented NAV composition */}
      <StatBandCard
        compact={compact}
        title={isVi ? "Tổng tài sản" : "Net asset value"}
        action={snapshot?.unifiedMode ? snapshot.unifiedMode.toUpperCase() : "GATE"}
        label={`UID ${snapshot?.accountUid || "—"}`}
        value={
          <>
            <RollingNumber value={navDisplay} format={fmt} />
            {suffix}
          </>
        }
        badge={
          currency === "USDT"
            ? `${(m?.totalNavBtc ?? 0).toFixed(6)} BTC`
            : formatMoney(totalNavUsdt, "USDT", fx)
        }
      >
        <Progress
          size="sm"
          aria-label={isVi ? "Phân bổ NAV" : "NAV allocation"}
          segments={
            navTotal > 0
              ? [
                  { value: stocksSharePct, color: "info", label: "Stocks" },
                  { value: earnSharePct, color: "success", label: "Earn" },
                  { value: spotSharePct, color: "primary", label: "Spot" },
                  { value: cashSharePct, color: "muted", label: "Cash" },
                ]
              : [{ value: 0, color: "muted" }]
          }
        />
      </StatBandCard>

      {/* Card 2: Position P&L — Kpi.Trend + Today footer */}
      <StatBandCard
        compact={compact}
        title={isVi ? "Lãi lỗ vị thế" : "Position P&L"}
        action={<Kpi.Trend value={pnlPct} variant="badge" />}
        label={isVi ? "Lãi / lỗ chưa chốt" : "Unrealized return"}
        value={
          <>
            {unrealizedPnlUsdt > 0 ? "+" : ""}
            <RollingNumber value={pnlDisplay} format={fmt} />
            {suffix}
          </>
        }
        valueClassName={pnlPositive ? "text-[var(--success)]" : "text-destructive"}
        footer={
          <>
            <span>{isVi ? "Hôm nay:" : "Today:"}</span>
            <span
              className={
                todayPositive
                  ? "font-mono font-semibold text-[var(--success)]"
                  : "font-mono font-semibold text-destructive"
              }
            >
              {formatMoney(todayPnlUsdt, currency, fx, { signed: true })}
            </span>
          </>
        }
      />

      {/* Card 3: Gate Stocks / ETF — Share of NAV progress */}
      <StatBandCard
        compact={compact}
        title="Gate Stocks / ETF"
        action={`${snapshot?.stockPositions.length ?? 0} ${isVi ? "mã" : "pos"}`}
        label={isVi ? "Giá trị cổ phiếu" : "Equities value"}
        value={
          <>
            <RollingNumber value={stocksDisplay} format={fmt} />
            {suffix}
          </>
        }
        badge={`${isVi ? "Tiền mặt:" : "Cash:"} ${formatMoney(stocksCashUsdt, currency, fx)}`}
      >
        <Progress
          value={stocksSharePct}
          size="sm"
          color="info"
          label={isVi ? "Tỷ trọng NAV" : "Share of NAV"}
          showValueLabel
          aria-label="Stocks share of NAV"
        />
      </StatBandCard>

      {/* Card 4: Dividends, Earn & Spot — Compact footer breakdown */}
      <StatBandCard
        compact={compact}
        title={isVi ? "Cổ tức, Earn & Spot" : "Dividends, Earn & Spot"}
        action={`Fee ${formatMoney(totalStockFeesUsdt, "USDT", fx)}`}
        label={isVi ? "Tổng lợi suất thụ động" : "Dividends & Earn"}
        value={
          <>
            <RollingNumber value={yieldDisplay} format={fmt} />
            {suffix}
          </>
        }
        footer={
          <>
            <span>
              {isVi ? "Cổ tức:" : "Div:"}{" "}
              <strong className="font-mono text-foreground">
                {formatMoney(totalDividendsUsdt, currency, fx, {
                  decimals: currency === "USDT" ? 4 : undefined,
                })}
              </strong>
            </span>
            <span>
              Spot <strong className="font-mono text-foreground">{formatMoney(spotTotalUsdt, currency, fx)}</strong>
            </span>
          </>
        }
      />
    </div>
  );
}
