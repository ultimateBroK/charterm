"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AreaChart } from "@/components/panelui/area-chart";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { PieChart, type PieDatum } from "@/components/panelui/pie-chart";
import { convertUsdtToCurrency, formatDate, formatDateTime, formatMoney } from "@/lib/gate/format";
import type {
  DisplayCurrency,
  GateAccountSnapshot,
  GateEquityPoint,
  GateEquityRange,
  GateFxRates,
} from "@/lib/gate/types";
import { useI18n } from "@/lib/i18n";

type GateChartsRowProps = {
  snapshot: GateAccountSnapshot;
  history: GateEquityPoint[];
  fx: GateFxRates | null;
  currency: DisplayCurrency;
  range: GateEquityRange;
  onRangeChange: (range: GateEquityRange) => void;
};

type AllocationMode = "wallet" | "holding";
type CurveMode = "equity" | "dividends";

const PIE_COLORS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;
const PIE_CSS_VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

export function GateChartsRow({
  snapshot,
  history,
  fx,
  currency,
  range,
  onRangeChange,
}: GateChartsRowProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [allocMode, setAllocMode] = useState<AllocationMode>("holding");
  const [curveMode, setCurveMode] = useState<CurveMode>("equity");
  const [activeSliceIdx, setActiveSliceIdx] = useState(-1);
  const plotWrapRef = useRef<HTMLDivElement>(null);
  const [plotHeight, setPlotHeight] = useState(176);

  useEffect(() => {
    const node = plotWrapRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const h = Math.round(node.clientHeight);
      if (h > 0) {
        const clamped = Math.max(132, Math.min(240, h - 8));
        setPlotHeight((prev) => (Math.abs(prev - clamped) >= 4 ? clamped : prev));
      }
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(node);
    return () => obs.disconnect();
  }, [curveMode, history.length]);

  const activeSlices =
    allocMode === "wallet"
      ? snapshot.metrics.walletAllocations
      : snapshot.metrics.holdingAllocations;

  const visibleSlices = useMemo(() => activeSlices.slice(0, 6), [activeSlices]);

  const pieData: PieDatum[] = useMemo(
    () =>
      visibleSlices.map((slice, idx) => ({
        label: slice.label,
        value: Math.max(0, convertUsdtToCurrency(slice.valueUsdt, currency, fx)),
        color: PIE_COLORS[idx % PIE_COLORS.length],
      })),
    [visibleSlices, currency, fx],
  );

  const equityChartData = useMemo(() => {
    return history.map((pt) => ({
      timeLabel: formatDateTime(pt.recordedAt),
      nav: Number(convertUsdtToCurrency(pt.totalUsdt, currency, fx).toFixed(currency === "BTC" ? 6 : 2)),
      stocks: Number(
        convertUsdtToCurrency(pt.stocksEquityUsdt, currency, fx).toFixed(currency === "BTC" ? 6 : 2),
      ),
    }));
  }, [history, currency, fx]);

  const navDomain = useMemo<[number, number] | undefined>(() => {
    if (equityChartData.length < 2) return undefined;
    const vals = equityChartData.flatMap((d) => [d.nav, d.stocks]).filter(Number.isFinite);
    if (vals.length === 0) return undefined;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min;
    const pad = Math.max(span * 0.35, Math.abs(max) * 0.004, currency === "BTC" ? 0.00001 : 0.25);
    return [Math.max(0, Number((min - pad).toFixed(6))), Number((max + pad).toFixed(6))];
  }, [equityChartData, currency]);

  const navStats = useMemo(() => {
    if (history.length === 0) {
      return {
        highUsdt: snapshot.metrics.totalNavUsdt,
        lowUsdt: snapshot.metrics.totalNavUsdt,
      };
    }
    const navs = history.map((p) => p.totalUsdt);
    return {
      highUsdt: Math.max(...navs),
      lowUsdt: Math.min(...navs),
    };
  }, [history, snapshot.metrics.totalNavUsdt]);

  const dividendChartData = useMemo(() => {
    const curve = snapshot.metrics.dividendCurve;
    if (curve.length === 0) return [];
    const decimals = currency === "BTC" ? 8 : currency === "VND" ? 0 : 4;
    const rows = curve.map((d) => ({
      timeLabel: `${d.symbol} · ${formatDate(d.timeMs)}`,
      cumulative: Number(convertUsdtToCurrency(d.cumulativeUsdt, currency, fx).toFixed(decimals)),
    }));
    if (rows.length === 1) {
      return [{ timeLabel: isVi ? "Khởi điểm" : "Start", cumulative: 0 }, ...rows];
    }
    return rows;
  }, [snapshot.metrics.dividendCurve, currency, fx, isVi]);

  const formatCompactCenter = (valUsdt: number) => {
    const v = convertUsdtToCurrency(valUsdt, currency, fx);
    const amount = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumSignificantDigits: 4,
    }).format(v);
    if (currency === "BTC") return `${amount} ₿`;
    return currency === "VND" ? `${amount}₫` : `$${amount}`;
  };

  return (
    <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:flex-[46] lg:min-h-[290px]">
      {/* Allocation Donut + Live Share Breakdown */}
      <Card className="lg:col-span-5 rounded-2xl p-3 flex flex-col min-h-0 lg:h-full overflow-hidden">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              {isVi ? "Phân bổ tài sản" : "Asset Allocation"}
            </h3>
            <p className="text-micro text-muted-foreground">
              {allocMode === "wallet"
                ? isVi
                  ? "Tỷ trọng theo từng ví Gate"
                  : "Share across Gate wallets"
                : isVi
                  ? "Tỷ trọng theo từng mã & ví"
                  : "Share across holdings & wallets"}
            </p>
          </div>
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-border dark:border-white/[0.08] bg-muted/40 dark:bg-black/48 p-0.5 shrink-0">
            <Button
              type="button"
              size="xs"
              variant={allocMode === "holding" ? "secondary" : "ghost"}
              onClick={() => setAllocMode("holding")}
            >
              {isVi ? "Theo mã" : "Holdings"}
            </Button>
            <Button
              type="button"
              size="xs"
              variant={allocMode === "wallet" ? "secondary" : "ghost"}
              onClick={() => setAllocMode("wallet")}
            >
              {isVi ? "Theo ví" : "Wallets"}
            </Button>
          </div>
        </div>

        {pieData.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-6 text-xs text-muted-foreground">
            {isVi ? "Chưa có dữ liệu phân bổ." : "No allocation data."}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-[172px_minmax(0,1fr)] items-center gap-3 flex-1 min-h-0">
            <div className="flex items-center justify-center">
              <PieChart
                data={pieData}
                size={164}
                innerRadius={0.64}
                padAngle={2}
                activeIndex={activeSliceIdx}
                onActiveIndexChange={setActiveSliceIdx}
                label={isVi ? "Phân bổ tài sản Gate" : "Gate Asset Allocation"}
              >
                <PieChart.Slices cornerRadius={4} popOut={4} />
                <PieChart.Center>
                  {(slice) => {
                    const matched =
                      slice && activeSliceIdx >= 0 ? visibleSlices[activeSliceIdx] : null;
                    return (
                      <div className="flex flex-col items-center justify-center text-center leading-tight px-1">
                        <span className="max-w-[84px] truncate text-micro text-muted-foreground">
                          {matched ? matched.label : isVi ? "Tổng NAV" : "Total NAV"}
                        </span>
                        <span className="mt-0.5 font-mono text-[12px] font-semibold tabular-nums text-foreground">
                          {matched
                            ? formatCompactCenter(matched.valueUsdt)
                            : formatCompactCenter(snapshot.metrics.totalNavUsdt)}
                        </span>
                        {matched ? (
                          <span className="text-micro font-mono tabular-nums text-muted-foreground">
                            {matched.sharePct.toFixed(1)}%
                          </span>
                        ) : null}
                      </div>
                    );
                  }}
                </PieChart.Center>
              </PieChart>
            </div>

            <div className="flex flex-col justify-center gap-1.5 min-w-0 overflow-y-auto pr-0.5">
              {visibleSlices.map((slice, idx) => {
                const isActive = activeSliceIdx === idx;
                return (
                  <button
                    key={slice.id}
                    type="button"
                    onMouseEnter={() => setActiveSliceIdx(idx)}
                    onMouseLeave={() => setActiveSliceIdx(-1)}
                    onClick={() => setActiveSliceIdx(isActive ? -1 : idx)}
                    className={`group flex flex-col gap-1 rounded-lg px-2 py-1 text-left transition-colors ${
                      isActive ? "bg-muted/60" : "hover:bg-muted/35"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: PIE_CSS_VARS[idx % PIE_CSS_VARS.length] }}
                        />
                        <span className="truncate font-medium text-foreground">{slice.label}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                        <span className="text-foreground font-medium">
                          {formatMoney(slice.valueUsdt, currency, fx)}
                        </span>
                        <span className="w-11 text-right text-micro text-muted-foreground">
                          {slice.sharePct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-muted/70">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(2, slice.sharePct))}%`,
                          backgroundColor: PIE_CSS_VARS[idx % PIE_CSS_VARS.length],
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Equity & Dividend Curve + Inline Range Telemetry */}
      <Card className="lg:col-span-7 rounded-2xl p-3 flex flex-col min-h-0 lg:h-full overflow-hidden">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              {curveMode === "equity"
                ? isVi
                  ? "Đường cong tăng trưởng NAV"
                  : "NAV Equity Curve"
                : isVi
                  ? "Cổ tức tích lũy (Dividends)"
                  : "Cumulative Dividends"}
            </h3>
            <p className="text-micro text-muted-foreground">
              {curveMode === "equity"
                ? isVi
                  ? `${history.length} snapshot (5 phút) · Đường nét đứt: Stocks Equity`
                  : `${history.length} 5-minute snapshot(s) · Dashed line: Stocks Equity`
                : isVi
                  ? `Tổng cổ tức: ${formatMoney(snapshot.metrics.totalDividendsUsdt, currency, fx, { decimals: currency === "USDT" ? 4 : undefined })}`
                  : `Total dividends: ${formatMoney(snapshot.metrics.totalDividendsUsdt, currency, fx, { decimals: currency === "USDT" ? 4 : undefined })}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <div className="inline-flex items-center gap-0.5 rounded-lg border border-border dark:border-white/[0.08] bg-muted/40 dark:bg-black/48 p-0.5">
              <Button
                type="button"
                size="xs"
                variant={curveMode === "equity" ? "secondary" : "ghost"}
                onClick={() => setCurveMode("equity")}
              >
                NAV
              </Button>
              <Button
                type="button"
                size="xs"
                variant={curveMode === "dividends" ? "secondary" : "ghost"}
                onClick={() => setCurveMode("dividends")}
              >
                {isVi ? "Cổ tức" : "Dividends"}
              </Button>
            </div>
            {curveMode === "equity" && (
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-border dark:border-white/[0.08] bg-muted/40 dark:bg-black/48 p-0.5">
                {(["24h", "7d", "30d", "all"] as const).map((r) => (
                  <Button
                    key={r}
                    type="button"
                    size="xs"
                    variant={range === r ? "secondary" : "ghost"}
                    onClick={() => onRangeChange(r)}
                    className="uppercase font-mono text-micro px-1.5 sm:px-2"
                  >
                    {r}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Compact Inline Telemetry Strip */}
        <div className="mb-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4 shrink-0">
          {curveMode === "equity" ? (
            <>
              <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">{isVi ? "Cao nhất" : "High"}</span>
                <span className="font-mono text-[11px] xl:text-xs font-semibold tabular-nums">
                  {formatMoney(navStats.highUsdt, currency, fx)}
                </span>
              </div>
              <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">{isVi ? "Thấp nhất" : "Low"}</span>
                <span className="font-mono text-[11px] xl:text-xs font-semibold tabular-nums">
                  {formatMoney(navStats.lowUsdt, currency, fx)}
                </span>
              </div>
              <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">{isVi ? "Giá vốn" : "Cost Basis"}</span>
                <span className="font-mono text-[11px] xl:text-xs font-semibold tabular-nums">
                  {formatMoney(snapshot.metrics.stocksCostBasisUsdt, currency, fx)}
                </span>
              </div>
              <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">{isVi ? "Tiền mặt" : "Cash"}</span>
                <span className="font-mono text-[11px] xl:text-xs font-semibold tabular-nums">
                  {formatMoney(snapshot.metrics.stocksCashUsdt, currency, fx)}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">{isVi ? "Tổng cổ tức" : "Dividends"}</span>
                <span className="font-mono text-xs font-semibold text-[var(--success)] tabular-nums">
                  {formatMoney(snapshot.metrics.totalDividendsUsdt, currency, fx, {
                    decimals: currency === "USDT" ? 4 : undefined,
                  })}
                </span>
              </div>
              <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">{isVi ? "Số lần nhận" : "Payouts"}</span>
                <span className="font-mono text-[11px] xl:text-xs font-semibold tabular-nums">
                  {snapshot.metrics.dividendCurve.length}
                </span>
              </div>
              <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">{isVi ? "Gần nhất" : "Latest"}</span>
                <span className="font-mono text-[11px] xl:text-xs font-semibold tabular-nums">
                  {snapshot.metrics.dividendCurve.length > 0
                    ? formatDate(snapshot.metrics.dividendCurve.at(-1)!.timeMs)
                    : "—"}
                </span>
              </div>
              <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">{isVi ? "Tổng phí" : "Total Fees"}</span>
                <span className="font-mono text-[11px] xl:text-xs font-semibold tabular-nums">
                  {formatMoney(snapshot.metrics.totalStockFeesUsdt, currency, fx)}
                </span>
              </div>
            </>
          )}
        </div>

        <div ref={plotWrapRef} className="flex flex-1 min-h-0 flex-col justify-center">
          {curveMode === "equity" ? (
            equityChartData.length < 2 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/15 px-4 py-4 text-center">
                <div className="font-mono text-lg font-bold tabular-nums text-foreground">
                  {formatMoney(snapshot.metrics.totalNavUsdt, currency, fx)}
                </div>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {isVi
                    ? "Đã ghi nhận snapshot NAV hiện tại vào SQLite. Biểu đồ sẽ tự vẽ khi có từ 2 mốc thời gian trở lên (mỗi 5 phút)."
                    : "Current NAV snapshot saved to SQLite. The curve renders automatically once 2+ 5-minute buckets exist."}
                </p>
              </div>
            ) : (
              <AreaChart
                data={equityChartData}
                xDataKey="timeLabel"
                height={plotHeight}
                yDomain={navDomain}
                curve="monotone"
                label={isVi ? "Đường cong NAV Gate" : "Gate NAV Curve"}
              >
                <AreaChart.Grid />
                <AreaChart.Area dataKey="nav" color="chart-1" fillOpacity={0.3} />
                <AreaChart.Line dataKey="stocks" color="chart-2" dashArray="4 3" />
                <AreaChart.XAxis ticks={4} />
                <AreaChart.YAxis ticks={4} />
                <AreaChart.Tooltip
                  labels={{
                    nav: isVi ? "Tổng NAV" : "Total NAV",
                    stocks: "Stocks Equity",
                  }}
                />
              </AreaChart>
            )
          ) : dividendChartData.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/15 px-4 py-4 text-xs text-muted-foreground">
              {isVi ? "Chưa có sự kiện nhận cổ tức." : "No dividend payouts recorded yet."}
            </div>
          ) : (
            <AreaChart
              data={dividendChartData}
              xDataKey="timeLabel"
              height={plotHeight}
              curve="step"
              label={isVi ? "Cổ tức tích lũy" : "Cumulative Dividends"}
            >
              <AreaChart.Grid />
              <AreaChart.Area dataKey="cumulative" color="success" fillOpacity={0.35} />
              <AreaChart.XAxis ticks={4} />
              <AreaChart.YAxis ticks={4} />
              <AreaChart.Tooltip
                labels={{
                  cumulative: isVi ? "Cổ tức tích lũy" : "Cumulative Dividends",
                }}
              />
            </AreaChart>
          )}
        </div>
      </Card>
    </div>
  );
}
