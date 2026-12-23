"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangleIcon,
  ArrowUpDownIcon,
  ChevronsUpDownIcon,
  GaugeIcon,
  PencilIcon,
  SettingsIcon,
  ZapIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
import { FROSTED_PANEL_CARD, FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Checkbox } from "@/components/panelui/checkbox";
import { Dialog } from "@/components/panelui/dialog";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Menu } from "@/components/panelui/menu";
import { Slider } from "@/components/panelui/slider";
import { Switch } from "@/components/panelui/switch";
import { TooltipProvider } from "@/components/panelui/tooltip";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { loadLabSettings, saveLabSettings } from "@/lib/lab-settings";
import {
  buildOrderIntentSignature,
  resolveOrderIntentKey,
  type PendingOrderIntent,
} from "@/lib/propr/idempotency";
import { emitProprOrdersChanged } from "@/lib/propr/optimistic-sync";
import { subscribeProprStream } from "@/lib/propr/stream-client";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import {
  deriveProprLiveMetrics,
  PROPR_MAKER_FEE_RATE,
  PROPR_TAKER_FEE_RATE,
  resolveProprLocalizedText,
  toFiniteNumber,
} from "@/lib/propr/metrics";
import { type ProprConditionalLegInput, type ProprUiOrderKind } from "@/lib/propr/order-builder";
import {
  isProprSupportedSymbol,
  resolveMaxLeverage,
  resolveProprAsset,
} from "@/lib/propr/symbol-map";
import type {
  ProprMarginMode,
  ProprOrderSide,
  ProprPortfolioSnapshot,
  ProprTimeInForce,
  ProprWsEvent,
} from "@/lib/propr/types";
import {
  DottedMetricLabel,
  ProprTpSlEditor,
  useProprTpSlState,
  type ProprTpSlAssetMeta,
} from "@/components/trading/propr-tpsl-editor";
import { signalLinkStatus } from "@/lib/propr/signal-link";
import { ProprMarginDialog } from "./propr-margin-dialog";
import {
  computeOrderEstimatedBreachPrice,
  computeOrderSizing,
  roundToStep,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
  type SizeDenomination,
} from "./propr-order-math";

const PROPR_EXEC_SETTINGS_STORAGE_KEY = "charterm:propr-exec-settings:v1";
const VALID_PROPR_TIF = new Set<ProprTimeInForce>(["GTC", "IOC", "FOK", "GTX"]);

export type ProprOrderSpaceProps = {
  symbol: string;
  account: Mt5AccountSummary | null;
  risk: RiskGuardCalculation | null;
  proprSnapshot?: ProprPortfolioSnapshot | null;
  onRefreshPropr?: () => void;
  active?: boolean;
  /** Optional tracked signal ID attached to the next opening order for broker-verified auto-linking. */
  attachedSignalId?: string | null;
  attachedDirection?: "BUY" | "SELL";
  onSignalConsumed?: (signalId: string) => void;
};

type OrderFeedback =
  | { tone: "success"; message: string }
  | { tone: "error" | "warning"; message: string }
  | null;

function formatUsd(val: number, decimals = 2): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `$${Math.abs(safe).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function formatSignedUsd(val: number, decimals = 2): string {
  if (!Number.isFinite(val) || Math.abs(val) < 0.005) return "$0.00";
  return val < 0 ? `-${formatUsd(val, decimals)}` : `+${formatUsd(val, decimals)}`;
}

function formatPrice(val: number, decimals: number): string {
  if (!Number.isFinite(val) || val <= 0) return "—";
  return val.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function makeFallbackAccountSummary(
  account: Mt5AccountSummary | null,
  risk: RiskGuardCalculation | null,
) {
  const initialBalance =
    account?.initialBalance ?? risk?.config?.initialBalance ?? 5000;
  const balance = account?.balance ?? risk?.currentBalance ?? initialBalance;
  const maxDdPct = risk?.config?.maxTotalLossPercent ?? 6;
  const maxDailyPct = risk?.config?.maxDailyLossPercent ?? 3;
  const profitTargetPct =
    risk?.config?.phase === "funded" ? null : (risk?.config?.profitTargetPercent ?? 10);

  return {
    accountId: account?.login ? String(account.login) : "propr-preview",
    kind: (risk?.config?.phase === "funded" ? "funded_b_book" : "challenge") as
      | "challenge"
      | "funded_b_book",
    status: "active",
    label: account?.name || "Propr Live",
    exchange: "hyperliquid",
    currency: account?.currency || "USDC",
    initialBalance,
    phaseStartingBalance: initialBalance,
    balance,
    highWaterMark: Math.max(initialBalance, balance),
    crossPositionMargin: 0,
    crossOrderMargin: 0,
    isolatedPositionMargin: account?.margin ?? 0,
    isolatedOrderMargin: 0,
    drawdownType: (risk?.config?.drawdownType && risk.config.drawdownType !== "static"
      ? "trailing"
      : "static") as "static" | "trailing",
    maxDrawdownPercent: maxDdPct,
    maxDailyLossPercent: maxDailyPct,
    profitTargetPercent: profitTargetPct,
    profitSplitPercent: null,
    kycRequired: false,
  };
}

function areConditionalLegsEqual(
  a: readonly ProprConditionalLegInput[],
  b: readonly ProprConditionalLegInput[],
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (
      x.kind !== y.kind ||
      x.triggerPrice !== y.triggerPrice ||
      (x.limitPrice ?? null) !== (y.limitPrice ?? null) ||
      x.quantity !== y.quantity
    ) {
      return false;
    }
  }
  return true;
}

const ProprTpSlSection = memo(function ProprTpSlSection({
  enabled,
  side,
  refPrice,
  quantityBase,
  assetMeta,
  isVi,
  onLegsChange,
}: {
  enabled: boolean;
  side: ProprOrderSide;
  refPrice: number;
  quantityBase: number;
  assetMeta: ProprTpSlAssetMeta;
  isVi: boolean;
  onLegsChange: (legs: ProprConditionalLegInput[]) => void;
}) {
  const tpSlState = useProprTpSlState({
    enabled,
    side,
    refPrice,
    quantityBase,
    priceDecimals: assetMeta.priceDecimals,
    qtyStep: assetMeta.qtyStep,
  });

  const prevLegsRef = useRef<ProprConditionalLegInput[]>([]);
  useEffect(() => {
    if (areConditionalLegsEqual(prevLegsRef.current, tpSlState.activeConditionalLegs)) {
      return;
    }
    prevLegsRef.current = tpSlState.activeConditionalLegs;
    onLegsChange(tpSlState.activeConditionalLegs);
  }, [tpSlState.activeConditionalLegs, onLegsChange]);

  return (
    <CollapsibleContent
      open={enabled}
      keepMountedAfterOpen
      fast
      innerClassName="px-2 pb-2 pt-1 flex flex-col gap-1.5"
    >
      <ProprTpSlEditor
        state={tpSlState}
        variant="order"
        side={side}
        refPrice={refPrice}
        quantityBase={quantityBase}
        assetMeta={assetMeta}
        isVi={isVi}
      />
    </CollapsibleContent>
  );
});

const ProprAccountFooter = memo(function ProprAccountFooter({
  derivedRisk,
  isVi,
}: {
  derivedRisk: ReturnType<typeof deriveProprLiveMetrics>["risk"];
  isVi: boolean;
}) {
  const todayPnl = derivedRisk.equity - derivedRisk.dailyLossBase;
  const maxLossVal = derivedRisk.ddLimit;
  const startVal = derivedRisk.phaseStartingBalance;
  const targetVal = derivedRisk.profitTargetEquity ?? startVal * 1.1;
  const rangeSpan = Math.max(1, targetVal - maxLossVal);
  const equityMarkerPct = Math.min(
    100,
    Math.max(0, ((derivedRisk.equity - maxLossVal) / rangeSpan) * 100),
  );
  const startMarkerPct = Math.min(
    100,
    Math.max(0, ((startVal - maxLossVal) / rangeSpan) * 100),
  );

  const profitTargetUsd =
    derivedRisk.profitTargetEquity != null
      ? Math.max(0, derivedRisk.profitTargetEquity - derivedRisk.phaseStartingBalance)
      : null;
  const profitEarnedUsd = derivedRisk.equity - derivedRisk.phaseStartingBalance;

  const dailyMaxLossUsd =
    derivedRisk.maxDailyLossPercent > 0
      ? derivedRisk.dailyLossBase - derivedRisk.dailyLimit
      : 0;
  const dailyLossUsedUsd =
    derivedRisk.maxDailyLossPercent > 0
      ? Math.max(0, derivedRisk.dailyLossBase - derivedRisk.equity)
      : 0;

  const ddRef =
    derivedRisk.drawdownType === "trailing"
      ? derivedRisk.highWaterMark
      : derivedRisk.phaseStartingBalance;
  const ddUsedUsd = Math.max(0, ddRef - derivedRisk.equity);

  const dailyLimitMarkerPct =
    dailyMaxLossUsd > 0 && derivedRisk.dailyLimit > 0
      ? Math.min(100, Math.max(0, ((derivedRisk.dailyLimit - maxLossVal) / rangeSpan) * 100))
      : null;

  return (
    <div
      data-slot="propr-account-footer"
      className="shrink-0 mt-auto flex flex-col gap-1 px-2.5 py-1.5 border-t border-border/65 dark:border-white/[0.075] bg-card/50 dark:bg-black/55 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]"
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <DottedMetricLabel
            label="Account Value"
            className="text-[11px] leading-4 shrink-0"
            tooltip={
              isVi
                ? "Tổng Equity tài khoản Propr hiện tại bao gồm lời/lỗ thả nổi."
                : "Current Propr account equity including open unrealized PnL."
            }
          />
          <span className="font-sans text-[15px] leading-5 font-bold tabular-nums lining-nums tracking-tight text-foreground truncate">
            {formatUsd(derivedRisk.equity)}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5 shrink-0">
          <span className="text-[10px] leading-4 text-muted-foreground">Today</span>
          <span
            className={cn(
              "font-sans text-xs leading-4 font-bold tabular-nums lining-nums",
              todayPnl > 0 ? "text-bull" : todayPnl < 0 ? "text-bear" : "text-foreground",
            )}
          >
            {formatSignedUsd(todayPnl)}
          </span>
        </div>
      </div>

      {/* Max Loss — Daily Limit — Start — Target neutral corridor bar with floor danger zone */}
      <div className="flex flex-col gap-0.5">
        <div className="relative h-2 flex items-center">
          <div className="relative w-full h-1 rounded-full bg-muted-foreground/25 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-bear/45 rounded-l-full"
              style={{
                width: `${dailyLimitMarkerPct ?? Math.min(35, startMarkerPct * 0.5)}%`,
              }}
              aria-hidden="true"
            />
          </div>
          {dailyLimitMarkerPct != null && (
            <span
              className="absolute -top-0.5 h-2.5 w-0.5 -translate-x-1/2 bg-bear/85 rounded-full"
              style={{ left: `${dailyLimitMarkerPct}%` }}
              title={`Daily Limit: ${formatUsd(derivedRisk.dailyLimit)}`}
              aria-hidden="true"
            />
          )}
          <span
            className="absolute top-0 bottom-0 w-0.5 bg-foreground/45 rounded-full"
            style={{ left: `${startMarkerPct}%` }}
            aria-hidden="true"
          />
          <span
            className="absolute -top-1.5 -translate-x-1/2 text-[9px] leading-none text-foreground"
            style={{ left: `${equityMarkerPct}%` }}
            aria-hidden="true"
          >
            ▼
          </span>
        </div>

        <div className="grid grid-cols-3 text-[10px] leading-tight">
          <div className="flex items-center gap-1">
            <span className="text-muted-foreground">Max Loss</span>
            <span className="font-sans font-semibold tabular-nums text-foreground">
              {formatUsd(maxLossVal, 0)}
            </span>
          </div>
          <div className="flex items-center justify-center gap-1">
            <span className="text-muted-foreground">Start</span>
            <span className="font-sans font-semibold tabular-nums text-foreground">
              {formatUsd(startVal, 0)}
            </span>
          </div>
          <div className="flex items-center justify-end gap-1">
            <span className="text-muted-foreground">
              {derivedRisk.profitTargetEquity != null ? "Target" : "HWM"}
            </span>
            <span className="font-sans font-semibold tabular-nums text-foreground">
              {formatUsd(
                derivedRisk.profitTargetEquity != null ? targetVal : derivedRisk.highWaterMark,
                0,
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Always-Visible 2-Row Compact Bento Telemetry Grid (Borderless, Zero Collapse) */}
      <div className="flex flex-col gap-1 pt-0.5">
        {(profitTargetUsd != null || dailyMaxLossUsd > 0) && (
          <div className="grid grid-cols-2 gap-1">
            {profitTargetUsd != null && (
              <div className="flex flex-col gap-0.5 px-2 py-1 rounded-md bg-muted/25 min-w-0">
                <span className="text-[10px] leading-3 text-muted-foreground truncate">
                  Profit Target
                </span>
                <span className="font-sans text-[11px] leading-3.5 tabular-nums lining-nums truncate">
                  <span className={profitEarnedUsd >= 0 ? "text-bull font-semibold" : "text-bear font-semibold"}>
                    {profitEarnedUsd < 0 ? `-${formatUsd(profitEarnedUsd)}` : formatUsd(profitEarnedUsd)}
                  </span>
                  <span className="text-muted-foreground"> / {formatUsd(profitTargetUsd, 0)}</span>
                </span>
              </div>
            )}

            {dailyMaxLossUsd > 0 && (
              <div className="flex flex-col gap-0.5 px-2 py-1 rounded-md bg-muted/25 min-w-0">
                <span className="text-[10px] leading-3 text-muted-foreground truncate">
                  Daily Loss
                </span>
                <span className="font-sans text-[11px] leading-3.5 tabular-nums lining-nums truncate">
                  <span
                    className={cn(
                      "font-semibold",
                      dailyLossUsedUsd >= dailyMaxLossUsd
                        ? "text-bear"
                        : dailyMaxLossUsd > 0 && dailyLossUsedUsd >= dailyMaxLossUsd * 0.5
                          ? "text-warn"
                          : "text-foreground",
                    )}
                  >
                    {formatUsd(dailyLossUsedUsd)}
                  </span>
                  <span className="text-muted-foreground"> / {formatUsd(dailyMaxLossUsd, 0)}</span>
                </span>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1">
          <div className="flex flex-col gap-0.5 px-1.5 py-1 rounded-md bg-muted/25 min-w-0">
            <span className="text-[10px] leading-3 text-muted-foreground truncate">
              Drawdown Used
            </span>
            <span className="font-sans text-[11px] leading-3.5 tabular-nums lining-nums truncate">
              <span
                className={cn(
                  "font-semibold",
                  ddUsedUsd >= derivedRisk.ddAmount
                    ? "text-bear"
                    : derivedRisk.ddAmount > 0 && ddUsedUsd >= derivedRisk.ddAmount * 0.5
                      ? "text-warn"
                      : "text-foreground",
                )}
              >
                {formatUsd(ddUsedUsd, 0)}
              </span>
              <span className="text-muted-foreground"> / {formatUsd(derivedRisk.ddAmount, 0)}</span>
            </span>
          </div>

          <div className="flex flex-col gap-0.5 px-1.5 py-1 rounded-md bg-muted/25 min-w-0">
            <span className="text-[10px] leading-3 text-muted-foreground truncate">
              Unrealized PnL
            </span>
            <span
              className={cn(
                "font-sans text-[11px] leading-3.5 font-semibold tabular-nums lining-nums truncate",
                derivedRisk.totalUnrealizedPnl > 0
                  ? "text-bull"
                  : derivedRisk.totalUnrealizedPnl < 0
                    ? "text-bear"
                    : "text-foreground",
              )}
            >
              {formatSignedUsd(derivedRisk.totalUnrealizedPnl)}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 px-1.5 py-1 rounded-md bg-muted/25 min-w-0">
            <DottedMetricLabel
              label="Margin Ratio"
              className="text-[10px] leading-3 truncate"
              tooltip={
                isVi
                  ? "Tỷ lệ ký quỹ sử dụng hiện tại so với vốn ròng."
                  : "Percentage of available margin currently utilized by open positions."
              }
            />
            <span
              className={cn(
                "inline-flex items-center gap-1 font-sans text-[11px] leading-3.5 font-semibold tabular-nums lining-nums truncate",
                derivedRisk.marginRatio >= 0.8
                  ? "text-bear"
                  : derivedRisk.marginRatio >= 0.5
                    ? "text-warn"
                    : derivedRisk.marginRatio > 0
                      ? "text-foreground"
                      : "text-muted-foreground",
              )}
            >
              <GaugeIcon className="size-3 shrink-0" />
              <span>{(derivedRisk.marginRatio * 100).toFixed(2)}%</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

export const ProprOrderSpace = memo(function ProprOrderSpace({
  symbol,
  account,
  risk,
  proprSnapshot,
  onRefreshPropr,
  active = true,
  attachedSignalId = null,
  attachedDirection,
  onSignalConsumed,
}: ProprOrderSpaceProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const assetMeta = useMemo(() => resolveProprAsset(symbol), [symbol]);
  const symbolSupported = useMemo(() => isProprSupportedSymbol(symbol), [symbol]);
  const isHip3 = assetMeta.asset.includes(":");

  const selectedProprAccount = proprSnapshot?.selectedAccount ?? null;
  const activeAccountId = selectedProprAccount?.accountId ?? null;
  const maxLeverage = useMemo(
    () => resolveMaxLeverage(assetMeta.asset, proprSnapshot?.leverageLimits),
    [assetMeta.asset, proprSnapshot?.leverageLimits],
  );

  // Live mark price from WS stream + snapshot + /api/propr/margin-config fallback
  const [liveMarks, setLiveMarks] = useState<Record<string, number>>({});
  const [fetchedMark, setFetchedMark] = useState<number | null>(null);

  useEffect(() => {
    if (!proprSnapshot?.configured || !active) return;

    return subscribeProprStream((parsed: ProprWsEvent) => {
      if (parsed.type === "mark.updated" && parsed.data?.marks) {
        const marksMap = parsed.data.marks as Record<string, Record<string, unknown>>;
        const hlMarks = marksMap.hyperliquid ?? marksMap;
        const batch: Record<string, number> = {};
        for (const [k, v] of Object.entries(hlMarks)) {
          const num = typeof v === "number" ? v : Number(v);
          if (Number.isFinite(num) && num > 0) batch[k] = num;
        }
        if (Object.keys(batch).length > 0) {
          setLiveMarks((prev) => {
            let changed = false;
            for (const [k, v] of Object.entries(batch)) {
              if (prev[k] !== v) {
                changed = true;
                break;
              }
            }
            return changed ? { ...prev, ...batch } : prev;
          });
        }
      }
    });
  }, [proprSnapshot?.configured, active]);

  // Margin & Leverage + dynamic asset trading meta state
  const [marginMode, setMarginMode] = useState<ProprMarginMode>("isolated");
  const [leverage, setLeverage] = useState<number>(maxLeverage);
  const [autoMaxLeverage, setAutoMaxLeverage] = useState<boolean>(true);
  const [marginConfigId, setMarginConfigId] = useState<string | null>(null);
  const [marginDialogOpen, setMarginDialogOpen] = useState<boolean>(false);
  const [savingMargin, setSavingMargin] = useState<boolean>(false);
  const [feeRates, setFeeRates] = useState<{ taker: number; maker: number }>({
    taker: PROPR_TAKER_FEE_RATE,
    maker: PROPR_MAKER_FEE_RATE,
  });
  const [maxOrderNotionalUsd, setMaxOrderNotionalUsd] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setFetchedMark(null);
    setFeeRates({ taker: PROPR_TAKER_FEE_RATE, maker: PROPR_MAKER_FEE_RATE });
    setMaxOrderNotionalUsd(null);

    if (autoMaxLeverage) {
      setLeverage(maxLeverage);
    } else {
      setLeverage((prev) => Math.min(maxLeverage, Math.max(1, prev)));
    }

    if (!activeAccountId || !symbolSupported || typeof fetch === "undefined") return;

    const url = `/api/propr/margin-config?accountId=${encodeURIComponent(activeAccountId)}&symbol=${encodeURIComponent(symbol)}`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        if (typeof json.markPrice === "number" && json.markPrice > 0) {
          setFetchedMark(json.markPrice);
        }
        if (json.tradingMeta) {
          const taker = Number(json.tradingMeta.takerFeeRate);
          const maker = Number(json.tradingMeta.makerFeeRate);
          if (Number.isFinite(taker) && Number.isFinite(maker)) {
            setFeeRates({ taker, maker });
          }
          const maxNotional = Number(json.tradingMeta.maxOrderNotionalValue);
          if (Number.isFinite(maxNotional) && maxNotional > 0) {
            setMaxOrderNotionalUsd(maxNotional);
          }
        }
        const cfg = json.config;
        if (cfg) {
          setMarginConfigId(cfg.configId ?? null);
          if (cfg.marginMode === "cross" || cfg.marginMode === "isolated") {
            setMarginMode(isHip3 ? "isolated" : cfg.marginMode);
          }
          const lev = Math.round(Number(cfg.leverage));
          if (Number.isFinite(lev) && lev >= 1) {
            const clamped = Math.min(maxLeverage, lev);
            setLeverage(clamped);
            setAutoMaxLeverage(clamped >= maxLeverage);
          }
        }
      })
      .catch(() => {
        /* ignore */
      });

    return () => {
      cancelled = true;
    };
  }, [activeAccountId, symbol, symbolSupported, maxLeverage, autoMaxLeverage, isHip3]);

  const liveMarkPrice = useMemo(() => {
    const wsMark = liveMarks[assetMeta.asset] ?? liveMarks[assetMeta.base];
    if (typeof wsMark === "number" && wsMark > 0) return wsMark;
    const snapMark =
      proprSnapshot?.marks?.[assetMeta.asset] ?? proprSnapshot?.marks?.[assetMeta.base];
    if (typeof snapMark === "number" && snapMark > 0) return snapMark;
    if (typeof fetchedMark === "number" && fetchedMark > 0) return fetchedMark;
    const pos = proprSnapshot?.openPositions?.find(
      (p) => p.asset.toUpperCase() === assetMeta.asset.toUpperCase(),
    );
    if (pos) {
      const mp = toFiniteNumber(pos.markPrice, 0);
      if (mp > 0) return mp;
    }
    return 0;
  }, [liveMarks, assetMeta, proprSnapshot?.marks, proprSnapshot?.openPositions, fetchedMark]);

  const mergedMarks = useMemo(
    () => ({ ...(proprSnapshot?.marks ?? {}), ...liveMarks }),
    [proprSnapshot?.marks, liveMarks],
  );

  const liveMetrics = useMemo(() => {
    if (selectedProprAccount && proprSnapshot) {
      return deriveProprLiveMetrics({
        account: selectedProprAccount,
        positions: proprSnapshot.openPositions,
        dailyMetrics: proprSnapshot.dailyMetrics,
        marks: mergedMarks,
      });
    }
    const fallbackAcc = makeFallbackAccountSummary(account, risk);
    return deriveProprLiveMetrics({
      account: fallbackAcc,
      positions: [],
      dailyMetrics: null,
      marks: mergedMarks,
    });
  }, [selectedProprAccount, proprSnapshot, mergedMarks, account, risk]);

  const derivedRisk = liveMetrics.risk;
  const currentSymbolPosition = useMemo(() => {
    return (
      liveMetrics.positions.find(
        (p) =>
          p.asset.toUpperCase() === assetMeta.asset.toUpperCase() ||
          p.base.toUpperCase() === assetMeta.base.toUpperCase(),
      ) ?? null
    );
  }, [liveMetrics.positions, assetMeta]);

  // Order entry state
  const [orderKind, setOrderKind] = useState<ProprUiOrderKind>("market");
  const [side, setSide] = useState<ProprOrderSide>("buy");
  useEffect(() => {
    if (attachedSignalId && attachedDirection) setSide(attachedDirection === "BUY" ? "buy" : "sell");
  }, [attachedSignalId, attachedDirection]);
  const [denomination, setDenomination] = useState<SizeDenomination>("quote");
  const [amountInput, setAmountInput] = useState<string>("");
  const [limitPriceInput, setLimitPriceInput] = useState<string>("");
  const [reduceOnly, setReduceOnly] = useState<boolean>(false);
  const [tpSlEnabled, setTpSlEnabled] = useState<boolean>(false);

  // Settings & Slippage state (auto-saved to localStorage)
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [timeInForce, setTimeInForce] = useState<ProprTimeInForce>("GTC");
  const [maxSlippagePct, setMaxSlippagePct] = useState<number>(8.0);
  const [editingSlippage, setEditingSlippage] = useState<boolean>(false);
  const [slippageDraft, setSlippageDraft] = useState<string>("8.00");
  const [confirmBeforeOrder, setConfirmBeforeOrder] = useState<boolean>(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState<boolean>(false);
  const execSettingsHydratedRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.localStorage) {
      execSettingsHydratedRef.current = true;
      return;
    }
    try {
      const raw = window.localStorage.getItem(PROPR_EXEC_SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (typeof parsed.timeInForce === "string" && VALID_PROPR_TIF.has(parsed.timeInForce as ProprTimeInForce)) {
          setTimeInForce(parsed.timeInForce as ProprTimeInForce);
        }
        if (
          typeof parsed.maxSlippagePct === "number" &&
          Number.isFinite(parsed.maxSlippagePct) &&
          parsed.maxSlippagePct >= 0.1 &&
          parsed.maxSlippagePct <= 50
        ) {
          setMaxSlippagePct(parsed.maxSlippagePct);
        }
        if (typeof parsed.confirmBeforeOrder === "boolean") {
          setConfirmBeforeOrder(parsed.confirmBeforeOrder);
        }
      }
    } catch {
      /* ignore storage read errors */
    }
    execSettingsHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!execSettingsHydratedRef.current) return;
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      window.localStorage.setItem(
        PROPR_EXEC_SETTINGS_STORAGE_KEY,
        JSON.stringify({ timeInForce, maxSlippagePct, confirmBeforeOrder }),
      );
    } catch {
      /* ignore storage write errors */
    }
  }, [timeInForce, maxSlippagePct, confirmBeforeOrder]);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<OrderFeedback>(null);
  const pendingIntentRef = useRef<PendingOrderIntent | null>(null);

  const parsedLimitPrice = Number(limitPriceInput);
  const refPrice =
    orderKind === "limit" && Number.isFinite(parsedLimitPrice) && parsedLimitPrice > 0
      ? parsedLimitPrice
      : liveMarkPrice;

  const rawAmount = Number(amountInput) || 0;
  const sizing = useMemo(
    () =>
      computeOrderSizing({
        rawAmount,
        denomination,
        refPrice,
        availableBalance: derivedRisk.availableBalance,
        leverage,
        qtyStep: assetMeta.qtyStep,
      }),
    [rawAmount, denomination, refPrice, derivedRisk.availableBalance, leverage, assetMeta.qtyStep],
  );

  const [pctFocused, setPctFocused] = useState<boolean>(false);
  const [pctDraft, setPctDraft] = useState<string>("0");
  const displayedPct = pctFocused ? pctDraft : String(Math.round(sizing.utilizationPct));

  const applyBuyingPowerPct = useCallback(
    (pct: number) => {
      const clamped = Math.min(100, Math.max(0, pct));
      if (clamped <= 0 || sizing.buyingPowerUsd <= 0) {
        setAmountInput("");
        return;
      }
      const targetUsd = sizing.buyingPowerUsd * (clamped / 100);
      if (denomination === "quote") {
        setAmountInput(targetUsd.toFixed(2));
      } else if (refPrice > 0) {
        const qty = roundToStep(targetUsd / refPrice, assetMeta.qtyStep);
        setAmountInput(qty > 0 ? String(qty) : "");
      }
    },
    [sizing.buyingPowerUsd, denomination, refPrice, assetMeta.qtyStep],
  );

  const handleToggleDenomination = useCallback(() => {
    const nextDenom: SizeDenomination = denomination === "quote" ? "base" : "quote";
    if (refPrice > 0 && rawAmount > 0) {
      if (nextDenom === "base") {
        const qty = roundToStep(rawAmount / refPrice, assetMeta.qtyStep);
        setAmountInput(qty > 0 ? String(qty) : "");
      } else {
        const usd = rawAmount * refPrice;
        setAmountInput(usd > 0 ? usd.toFixed(2) : "");
      }
    }
    setDenomination(nextDenom);
  }, [denomination, refPrice, rawAmount, assetMeta.qtyStep]);

  const [activeConditionalLegs, setActiveConditionalLegs] = useState<ProprConditionalLegInput[]>([]);
  const handleConditionalLegsChange = useCallback((next: ProprConditionalLegInput[]) => {
    setActiveConditionalLegs((prev) => (areConditionalLegsEqual(prev, next) ? prev : next));
  }, []);

  const estimatedBreachPrice = useMemo(
    () =>
      computeOrderEstimatedBreachPrice({
        derivedRisk,
        refPrice,
        quantityBase: sizing.quantityBase,
        side,
      }),
    [derivedRisk, refPrice, sizing.quantityBase, side],
  );

  const handleConfirmMargin = async (next: {
    marginMode: ProprMarginMode;
    leverage: number;
    autoMaxLeverage: boolean;
  }) => {
    setMarginMode(next.marginMode);
    setLeverage(next.leverage);
    setAutoMaxLeverage(next.autoMaxLeverage);

    if (!activeAccountId) {
      setMarginDialogOpen(false);
      return;
    }

    setSavingMargin(true);
    try {
      const res = await fetch("/api/propr/margin-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: activeAccountId,
          configId: marginConfigId ?? undefined,
          symbol,
          marginMode: next.marginMode,
          leverage: next.leverage,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      if (json?.config?.configId) {
        setMarginConfigId(json.config.configId);
      }
      setMarginDialogOpen(false);
      onRefreshPropr?.();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to update leverage",
      });
      setMarginDialogOpen(false);
    } finally {
      setSavingMargin(false);
    }
  };

  const executeOrderSubmit = async () => {
    if (!activeAccountId) {
      setFeedback({
        tone: "error",
        message: isVi
          ? "Chưa kết nối tài khoản Propr Live."
          : "No active Propr account selected.",
      });
      return;
    }
    if (!symbolSupported) {
      setFeedback({
        tone: "error",
        message: isVi
          ? `${symbol} chưa hỗ trợ giao dịch trên Propr.`
          : `${symbol} is not supported on Propr.`,
      });
      return;
    }
    if (sizing.quantityBase <= 0) {
      setFeedback({
        tone: "error",
        message: isVi ? "Vui lòng nhập khối lượng lệnh." : "Enter a trade quantity first.",
      });
      return;
    }
    if (sizing.quantityBase < assetMeta.minQuantity - 1e-12) {
      setFeedback({
        tone: "error",
        message: isVi
          ? `Khối lượng tối thiểu cho ${assetMeta.base} là ${assetMeta.minQuantity}.`
          : `Minimum order size for ${assetMeta.base} is ${assetMeta.minQuantity} ${assetMeta.base}.`,
      });
      return;
    }
    if (maxOrderNotionalUsd != null && sizing.orderValueUsd > maxOrderNotionalUsd) {
      setFeedback({
        tone: "error",
        message: isVi
          ? `Giá trị lệnh vượt trần tối đa (${formatUsd(maxOrderNotionalUsd, 0)}).`
          : `Order value exceeds max notional limit (${formatUsd(maxOrderNotionalUsd, 0)}).`,
      });
      return;
    }
    if (!reduceOnly && sizing.marginRequiredUsd > derivedRisk.availableBalance + 0.01) {
      setFeedback({
        tone: "error",
        message: isVi
          ? `Không đủ số dư khả dụng (${formatUsd(derivedRisk.availableBalance)}).`
          : `Insufficient available balance (${formatUsd(derivedRisk.availableBalance)}).`,
      });
      return;
    }
    if (orderKind === "limit" && (!Number.isFinite(parsedLimitPrice) || parsedLimitPrice <= 0)) {
      setFeedback({
        tone: "error",
        message: isVi ? "Vui lòng nhập giá Limit hợp lệ." : "Enter a valid Limit price.",
      });
      return;
    }
    if (tpSlEnabled && refPrice > 0) {
      for (const leg of activeConditionalLegs) {
        if (leg.kind === "tp") {
          const ok = isBuy ? leg.triggerPrice > refPrice : leg.triggerPrice < refPrice;
          if (!ok) {
            setFeedback({
              tone: "error",
              message: isVi
                ? `Take Profit (${leg.triggerPrice}) không hợp lệ so với hướng ${isBuy ? "Long" : "Short"}.`
                : `Take Profit trigger (${leg.triggerPrice}) must be ${isBuy ? "above" : "below"} entry price.`,
            });
            return;
          }
        } else {
          const ok = isBuy ? leg.triggerPrice < refPrice : leg.triggerPrice > refPrice;
          if (!ok) {
            setFeedback({
              tone: "error",
              message: isVi
                ? `Stop Loss (${leg.triggerPrice}) không hợp lệ so với hướng ${isBuy ? "Long" : "Short"}.`
                : `Stop Loss trigger (${leg.triggerPrice}) must be ${isBuy ? "below" : "above"} entry price.`,
            });
            return;
          }
        }
      }
    }

    const shouldClosePosition = Boolean(
      reduceOnly &&
        currentSymbolPosition &&
        sizing.quantityBase >= currentSymbolPosition.quantity - 1e-8,
    );

    if (!reduceOnly && attachedDirection && attachedDirection !== side.toUpperCase()) {
      setFeedback({ tone: "error", message: isVi
        ? "Hướng lệnh khác hướng tín hiệu. Kiểm tra lại hoặc bỏ gắn tín hiệu."
        : "Order side differs from the signal. Check the side or detach the signal." });
      return;
    }
    const intentSig = buildOrderIntentSignature({
      accountId: activeAccountId,
      symbol,
      orderKind,
      side,
      quantity: sizing.quantityBase,
      limitPrice: orderKind === "limit" ? parsedLimitPrice : null,
      reduceOnly,
      closePosition: shouldClosePosition,
      timeInForce,
      positionId: currentSymbolPosition?.positionId ?? null,
      conditionalLegs: activeConditionalLegs,
    });
    const intent = resolveOrderIntentKey(pendingIntentRef.current, intentSig);
    pendingIntentRef.current = intent;

    setSubmitting(true);
    setFeedback(null);
    unlockTradingAudio();
    try {
      const res = await fetch("/api/propr/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": intent.key,
        },
        body: JSON.stringify({
          accountId: activeAccountId,
          symbol,
          orderKind,
          side,
          quantity: sizing.quantityBase,
          limitPrice: orderKind === "limit" ? parsedLimitPrice : null,
          markPrice: liveMarkPrice > 0 ? liveMarkPrice : null,
          timeInForce,
          reduceOnly,
          closePosition: shouldClosePosition,
          positionId: currentSymbolPosition?.positionId ?? null,
          conditionalLegs: activeConditionalLegs,
          idempotencyKey: intent.key,
          ...(attachedSignalId && !reduceOnly ? { signalId: attachedSignalId } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      pendingIntentRef.current = null;
      if (attachedSignalId && !reduceOnly) {
        const status = signalLinkStatus(attachedSignalId, json.signalLink);
        if (status === "linked") {
          onSignalConsumed?.(attachedSignalId);
        } else {
          setFeedback({
            tone: "warning",
            message: status === "pending"
              ? isVi ? "Đã nhận lệnh, đang chờ khớp. Kiểm tra lịch sử trước khi liên kết. Đừng gửi lại lệnh."
                : "Order accepted, awaiting fill. Check history before linking. Do not resubmit."
              : isVi ? "Đã nhận lệnh nhưng chưa gắn được tín hiệu. Kiểm tra lịch sử và liên kết thủ công. Đừng gửi lại lệnh."
                : "Order accepted but not linked. Check history and link manually. Do not resubmit.",
          });
        }
      }
      setAmountInput("");
      emitProprOrdersChanged({
        kind: "orders_created",
        accountId: activeAccountId,
        orderKind,
        createdOrders: Array.isArray(json.orders) ? json.orders : [],
        reduceOnly,
        closePosition: shouldClosePosition,
        positionId: currentSymbolPosition?.positionId ?? null,
        symbol,
        quantity: sizing.quantityBase > 0 ? sizing.quantityBase : undefined,
        markPrice: refPrice > 0 ? refPrice : undefined,
        estimatedPnl: shouldClosePosition ? currentSymbolPosition?.unrealizedPnl : undefined,
      });
      onRefreshPropr?.();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Order failed",
      });
    } finally {
      setSubmitting(false);
      setConfirmDialogOpen(false);
    }
  };

  const handlePrimarySubmit = () => {
    if (confirmBeforeOrder) {
      setConfirmDialogOpen(true);
      return;
    }
    void executeOrderSubmit();
  };

  const isBuy = side === "buy";
  const showLimitCrossWarning =
    orderKind === "limit" &&
    liveMarkPrice > 0 &&
    Number.isFinite(parsedLimitPrice) &&
    parsedLimitPrice > 0 &&
    ((isBuy && parsedLimitPrice > liveMarkPrice) || (!isBuy && parsedLimitPrice < liveMarkPrice));

  return (
    <TooltipProvider>
      <div
        data-slot="propr-order-space"
        className="flex flex-col flex-1 min-h-0 h-full overflow-hidden text-card-foreground"
      >
        {/* Top/Middle: Flexible Order Entry Area (fits without scroll even with TP/SL open on standard screens) */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 pt-2 pb-1.5 flex flex-col gap-1.5 overscroll-contain touch-pan-y scrollbar-thin [scrollbar-color:color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-muted-foreground/35 hover:[&::-webkit-scrollbar-thumb]:bg-primary/80 [&::-webkit-scrollbar-thumb]:rounded-full">
          {attachedSignalId && !reduceOnly && (
            <div
              data-slot="propr-attached-signal"
              className="flex items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/10 px-2 py-1 text-[10.5px] shrink-0"
            >
              <span className="font-mono text-foreground truncate">
                {isVi ? "Gắn tín hiệu:" : "Signal:"} {attachedSignalId}
              </span>
              {onSignalConsumed && (
                <button
                  type="button"
                  onClick={() => onSignalConsumed(attachedSignalId)}
                  aria-label={isVi ? "Bỏ gắn tín hiệu" : "Detach signal"}
                  className="text-muted-foreground hover:text-foreground shrink-0 px-1"
                >
                  ×
                </button>
              )}
            </div>
          )}
          {/* Optional compact Propr Account Selector when multiple Propr accounts exist */}
          {proprSnapshot && proprSnapshot.accounts.length > 1 && (
            <div className="flex items-center justify-between gap-2 text-[11px] shrink-0">
              <span className="text-muted-foreground truncate">
                {isVi ? "Tài khoản:" : "Account:"}
              </span>
              <Menu>
                <Menu.Trigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      data-slot="propr-account-switcher"
                      className="h-6 px-2 gap-1 text-[11px] font-medium min-w-0 max-w-[215px]"
                    >
                      <span className="truncate">
                        {resolveProprLocalizedText(selectedProprAccount?.label, "Propr")}
                      </span>
                      <span className="font-sans tabular-nums text-muted-foreground shrink-0">
                        ({formatUsd(derivedRisk.equity, 0)})
                      </span>
                      <ChevronsUpDownIcon className="size-3 text-muted-foreground shrink-0" />
                    </Button>
                  }
                />
                <Menu.Content side="bottom" align="end" className="min-w-[210px]">
                  <Menu.RadioGroup
                    value={activeAccountId ?? ""}
                    onValueChange={(accountId) => {
                      const current = loadLabSettings();
                      saveLabSettings({
                        ...current,
                        trackingAccount: {
                          mode: "propr",
                          proprAccountId: accountId,
                        },
                      });
                      onRefreshPropr?.();
                    }}
                  >
                    {proprSnapshot.accounts.map((acc) => {
                      const accLabel = resolveProprLocalizedText(acc.label, "Propr");
                      return (
                        <Menu.RadioItem
                          key={acc.accountId}
                          value={acc.accountId}
                          closeOnClick
                        >
                          <span className="truncate font-medium">{accLabel}</span>
                          <Menu.Description className="tabular-nums shrink-0">
                            ${acc.balance.toFixed(0)}
                          </Menu.Description>
                        </Menu.RadioItem>
                      );
                    })}
                  </Menu.RadioGroup>
                </Menu.Content>
              </Menu>
            </div>
          )}

          {/* Unsupported symbol notice */}
          {!symbolSupported && (
            <Alert variant="plain" tone="warning" className="text-[11px] shrink-0">
              <Alert.Icon>
                <AlertTriangleIcon className="size-3.5" />
              </Alert.Icon>
              <Alert.Description className="text-[11px] leading-snug">
                {isVi
                  ? `${symbol} chưa có trên Propr (hỗ trợ XAUUSD, XAGUSD, BTCUSD, ETHUSD, SOLUSD, NAS100...).`
                  : `${symbol} is not listed on Propr (supports XAUUSD, XAGUSD, BTCUSD, ETHUSD, SOLUSD, NAS100...).`}
              </Alert.Description>
            </Alert>
          )}

          {/* 1. Top Control Row: Order Type + Margin/Leverage + Settings */}
          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            <Menu>
              <Menu.Trigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 w-auto min-w-[84px] shrink-0 justify-between gap-1.5 px-2.5 rounded-md text-xs font-semibold backdrop-blur-none"
                  >
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="capitalize">{orderKind}</span>
                      {orderKind === "chase" && (
                        <Badge variant="warning" size="sm" className="h-4 px-1 text-[9px] font-bold">
                          BETA
                        </Badge>
                      )}
                    </span>
                    <ChevronsUpDownIcon className="size-3.5 text-muted-foreground shrink-0" />
                  </Button>
                }
              />
              <Menu.Content side="bottom" align="start" className="min-w-[168px]">
                <Menu.RadioGroup
                  value={orderKind}
                  onValueChange={(value) => setOrderKind(value as ProprUiOrderKind)}
                >
                  {(
                    [
                      { id: "market", label: "Market" },
                      { id: "limit", label: "Limit" },
                      { id: "chase", label: "Chase", beta: true },
                    ] as const
                  ).map((item) => (
                    <Menu.RadioItem
                      key={item.id}
                      value={item.id}
                      closeOnClick
                    >
                      <span>{item.label}</span>
                      {"beta" in item && item.beta && (
                        <Menu.Badge className="bg-warning/15 text-warning text-[10px] font-bold">
                          BETA
                        </Menu.Badge>
                      )}
                    </Menu.RadioItem>
                  ))}
                </Menu.RadioGroup>
              </Menu.Content>
            </Menu>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMarginDialogOpen(true)}
              className="h-7 flex-1 min-w-0 justify-between gap-1.5 px-2.5 rounded-md text-xs font-semibold backdrop-blur-none"
              title={isVi ? "Cấu hình Margin & Đòn bẩy" : "Margin & Leverage settings"}
            >
              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                <span className="capitalize truncate">{marginMode}</span>
                <span className="font-sans font-bold tabular-nums shrink-0">{leverage}x</span>
                {autoMaxLeverage && (
                  <Badge
                    variant="outline"
                    size="sm"
                    className="h-4 px-1 text-[9px] font-semibold tracking-tight text-muted-foreground shrink-0 whitespace-nowrap"
                  >
                    AUTO MAX
                  </Badge>
                )}
              </span>
              <ChevronsUpDownIcon className="size-3.5 text-muted-foreground shrink-0" />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => setSettingsOpen(true)}
              aria-label={isVi ? "Cài đặt lệnh Propr" : "Propr order settings"}
              className="size-7 rounded-md shrink-0 text-muted-foreground hover:text-foreground backdrop-blur-none"
            >
              <SettingsIcon className="size-3.5" />
            </Button>
          </div>

          {/* 2. Side Segmented Switch (GPU-composited gliding pill) */}
          <div
            role="radiogroup"
            aria-label={isVi ? "Hướng lệnh" : "Order side"}
            className={cn("relative grid grid-cols-2 w-full p-0.5 rounded-lg shrink-0", FROSTED_PANEL_SUBCARD)}
          >
            <span
              aria-hidden="true"
              style={{
                transform: isBuy ? "translate3d(0%, 0, 0)" : "translate3d(100%, 0, 0)",
              }}
              className={cn(
                "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-md transition-[transform,background-color] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                isBuy ? "bg-bull/12 ring-1 ring-bull/20" : "bg-bear/12 ring-1 ring-bear/20",
              )}
            />
            <button
              type="button"
              role="radio"
              aria-checked={isBuy}
              data-active={isBuy || undefined}
              onClick={() => setSide("buy")}
              className={cn(
                "relative z-10 flex items-center justify-center h-7 min-w-0 rounded-md text-xs transition-colors duration-150 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                isBuy
                  ? "font-bold text-bull"
                  : "font-semibold text-muted-foreground hover:text-foreground",
              )}
            >
              Buy / Long
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!isBuy}
              data-active={!isBuy || undefined}
              onClick={() => setSide("sell")}
              className={cn(
                "relative z-10 flex items-center justify-center h-7 min-w-0 rounded-md text-xs transition-colors duration-150 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                !isBuy
                  ? "font-bold text-bear"
                  : "font-semibold text-muted-foreground hover:text-foreground",
              )}
            >
              Sell / Short
            </button>
          </div>

          {/* 2b. Chase Runtime Notice Banner */}
          <CollapsibleContent open={orderKind === "chase"} keepMountedAfterOpen fast className="shrink-0">
            <Alert variant="plain" tone="warning" className="text-[11px] rounded-lg px-2.5 py-1.5">
              <Alert.Description className="text-[11px] leading-snug font-medium">
                {isVi
                  ? "Chase chạy trên trình duyệt — giữ tab này mở ở đúng thị trường và tài khoản, nếu không lệnh sẽ ngừng tự đuổi giá."
                  : "Chase runs in your browser — keep this tab open on this market and account, or your orders will stop being chased."}
              </Alert.Description>
            </Alert>
          </CollapsibleContent>

          {/* 3. Crisp Amount Card + Slider (borderless tonal surface, anti-blur tabular numerals) */}
          <div className={cn("flex flex-col gap-1.5 rounded-xl px-2.5 py-1.5 transition-colors shrink-0", FROSTED_PANEL_CARD)}>
            {orderKind === "chase" ? (
              <Input.Group size="sm" className={cn("h-8 rounded-lg border-0! shadow-none!", FROSTED_PANEL_SUBCARD)}>
                <Input.Addon align="start" className="me-0! ps-2.5! pe-2! text-xs font-medium text-muted-foreground">
                  Value
                </Input.Addon>
                <Input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={amountInput}
                  onChange={(e) => setAmountInput(sanitizeDecimalInput(e.target.value, 6))}
                  aria-label={isVi ? "Khối lượng lệnh" : "Order amount"}
                  className="px-2! text-right font-sans text-sm font-bold tabular-nums lining-nums text-foreground"
                />
                <Input.Addon align="end" className="ms-0! ps-0! pe-1.5!">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={handleToggleDenomination}
                    aria-label={isVi ? "Đổi đơn vị USDC / Base" : "Toggle USDC / Base unit"}
                    title={
                      denomination === "quote"
                        ? `Switch to ${assetMeta.base}`
                        : `Switch to ${assetMeta.quote}`
                    }
                    className="h-6 px-1.5 gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <span>{denomination === "quote" ? assetMeta.quote : assetMeta.base}</span>
                    <ArrowUpDownIcon className="size-3" />
                  </Button>
                </Input.Addon>
              </Input.Group>
            ) : (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 leading-none">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {isVi ? "Khối lượng" : "Order Size"}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleDenomination}
                    className="inline-flex items-center gap-1 rounded-sm text-[11px] font-sans font-semibold tabular-nums lining-nums text-muted-foreground hover:text-foreground transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    title={
                      denomination === "quote"
                        ? `Switch to ${assetMeta.base}`
                        : `Switch to ${assetMeta.quote}`
                    }
                  >
                    <span>
                      {denomination === "quote"
                        ? `≈ ${sizing.quantityBase > 0 ? sizing.quantityBase : 0} ${assetMeta.base}`
                        : `≈ ${sizing.orderValueUsd > 0 ? formatUsd(sizing.orderValueUsd) : "$0.00"} ${assetMeta.quote}`}
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 min-w-0">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={amountInput}
                    onChange={(e) => setAmountInput(sanitizeDecimalInput(e.target.value, 6))}
                    aria-label={isVi ? "Khối lượng lệnh" : "Order amount"}
                    className="min-w-0 flex-1 bg-transparent p-0 border-0 outline-none font-sans text-[22px] leading-7 font-bold tabular-nums lining-nums tracking-tight text-foreground placeholder:text-muted-foreground/45"
                  />
                  <button
                    type="button"
                    onClick={handleToggleDenomination}
                    aria-label={isVi ? "Đổi đơn vị USDC / Base" : "Toggle USDC / Base unit"}
                    title={
                      denomination === "quote"
                        ? `Switch to ${assetMeta.base}`
                        : `Switch to ${assetMeta.quote}`
                    }
                    className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-background/70 hover:bg-background text-xs font-bold tracking-tight text-foreground transition-colors cursor-pointer select-none shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>{denomination === "quote" ? assetMeta.quote : assetMeta.base}</span>
                    <ArrowUpDownIcon className="size-3 text-muted-foreground" />
                  </button>
                </div>
              </div>
            )}

            {/* Percentage Slider + Crisp % Input + MAX */}
            <div className="flex items-center gap-1.5 min-w-0 pt-0.5">
              <div className="relative flex-1 min-w-0 px-1.5 flex items-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1.5 flex items-center justify-between"
                >
                  {[0, 25, 50, 75, 100].map((stop) => (
                    <span
                      key={stop}
                      className={cn(
                        "size-1.5 rounded-full transition-colors",
                        sizing.utilizationPct >= stop
                          ? "bg-foreground/75"
                          : "bg-muted-foreground/55",
                      )}
                    />
                  ))}
                </div>
                <Slider
                  variant="line"
                  color="neutral"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(sizing.utilizationPct)}
                  label={isVi ? "Phần trăm sức mua" : "Buying power percent"}
                  onValueChange={(val) => {
                    const next = Array.isArray(val) ? val[0] : val;
                    if (typeof next === "number") applyBuyingPowerPct(next);
                  }}
                />
              </div>

              <Input.Group size="sm" className="w-[62px] h-6 shrink-0 rounded-md border-0! shadow-none! bg-background/65">
                <Input
                  type="text"
                  inputMode="numeric"
                  value={displayedPct}
                  onFocus={() => {
                    setPctDraft(String(Math.round(sizing.utilizationPct)));
                    setPctFocused(true);
                  }}
                  onBlur={() => setPctFocused(false)}
                  onChange={(e) => {
                    const clean = sanitizeIntegerInput(e.target.value, 100);
                    setPctDraft(clean);
                    const n = Number(clean);
                    if (clean !== "" && Number.isFinite(n)) {
                      applyBuyingPowerPct(n);
                    } else if (clean === "") {
                      applyBuyingPowerPct(0);
                    }
                  }}
                  aria-label={isVi ? "Phần trăm vị thế" : "Position percentage"}
                  className="ps-1.5! pe-0.5! text-right font-sans text-xs font-semibold tabular-nums lining-nums"
                />
                <Input.Addon align="end" className="ms-0! ps-0! pe-1.5! text-[10px] font-semibold">
                  %
                </Input.Addon>
              </Input.Group>

              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => applyBuyingPowerPct(100)}
                className="h-6 px-2 text-[10px] font-bold tracking-wider uppercase shrink-0 backdrop-blur-none"
              >
                MAX
              </Button>
            </div>
          </div>

          {/* 4. Order Size (Chase) / Buying Power / Current Position */}
          <div className="flex flex-col gap-0.5 px-0.5 text-[11px] leading-4 shrink-0">
            {orderKind === "chase" && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Order Size</span>
                <span className="font-sans font-semibold tabular-nums lining-nums text-foreground">
                  {sizing.quantityBase > 0 ? sizing.quantityBase : 0} {assetMeta.base}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <DottedMetricLabel
                label={isVi ? "Sức mua (Buying Power)" : "Buying Power"}
                tooltip={
                  isVi
                    ? `Số dư khả dụng (${formatUsd(derivedRisk.availableBalance)}) × đòn bẩy ${leverage}x.`
                    : `Available balance (${formatUsd(derivedRisk.availableBalance)}) × ${leverage}x leverage.`
                }
              />
              <span className="font-sans font-semibold tabular-nums lining-nums text-foreground">
                {sizing.buyingPowerUsd.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                {assetMeta.quote}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {isVi ? "Vị thế hiện tại" : "Current Position"}
              </span>
              {currentSymbolPosition ? (
                <button
                  type="button"
                  onClick={() => {
                    setSide(currentSymbolPosition.positionSide === "long" ? "sell" : "buy");
                    setReduceOnly(true);
                    setDenomination("base");
                    setAmountInput(String(currentSymbolPosition.quantity));
                  }}
                  title={isVi ? "Click để điền lệnh đóng vị thế" : "Click to populate Reduce / Close order"}
                  className={cn(
                    "rounded-sm font-sans font-semibold tabular-nums lining-nums underline decoration-dotted underline-offset-4 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    currentSymbolPosition.positionSide === "long" ? "text-bull" : "text-bear",
                  )}
                >
                  {`${currentSymbolPosition.positionSide === "short" ? "-" : ""}${currentSymbolPosition.quantity} ${assetMeta.base}`}
                </button>
              ) : (
                <span className="font-sans font-semibold tabular-nums lining-nums text-foreground">
                  0 {assetMeta.base}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <DottedMetricLabel
                label={isVi ? "Giá trị vị thế" : "Position Value"}
                tooltip={
                  isVi
                    ? `Tổng giá trị danh nghĩa (Notional) của vị thế ${assetMeta.base} đang mở theo Mark Price hiện tại.`
                    : `Total notional USD value of your current open ${assetMeta.base} position at mark price.`
                }
              />
              <span
                className={cn(
                  "font-sans font-semibold tabular-nums lining-nums",
                  currentSymbolPosition && currentSymbolPosition.notionalValue > 0
                    ? "text-foreground"
                    : "text-muted-foreground",
                )}
              >
                {currentSymbolPosition && currentSymbolPosition.notionalValue > 0
                  ? formatUsd(currentSymbolPosition.notionalValue)
                  : "—"}
              </span>
            </div>
          </div>

          {/* 4b. Limit Price + Immediate-Fill Warning OR Chase Target Row */}
          <CollapsibleContent
            open={orderKind === "limit"}
            keepMountedAfterOpen
            fast
            className="shrink-0"
            innerClassName="flex flex-col gap-1"
          >
            <Input.Group
              size="sm"
              className="h-8 rounded-lg bg-muted/25 has-[input:focus-visible]:ring-1! has-[input:focus-visible]:ring-inset! has-[input:focus-visible]:ring-ring/55!"
            >
              <Input.Addon align="start" className="me-0! ps-2.5! pe-2! text-xs font-medium text-muted-foreground">
                Price
              </Input.Addon>
              <Input
                type="text"
                inputMode="decimal"
                placeholder={liveMarkPrice > 0 ? liveMarkPrice.toFixed(assetMeta.priceDecimals) : "0"}
                value={limitPriceInput}
                onChange={(e) =>
                  setLimitPriceInput(sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2))
                }
                aria-label={isVi ? "Giá Limit (USDC)" : "Limit price (USDC)"}
                className="px-2! text-right font-sans text-[13px] font-bold tabular-nums lining-nums text-foreground"
              />
              <Input.Addon align="end" className="ms-0! ps-0! pe-1.5!">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    if (liveMarkPrice > 0) {
                      setLimitPriceInput(liveMarkPrice.toFixed(assetMeta.priceDecimals));
                    }
                  }}
                  className="h-6 px-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground backdrop-blur-none"
                >
                  Mid
                </Button>
              </Input.Addon>
            </Input.Group>
            {showLimitCrossWarning && (
              <p className="text-[11px] leading-snug text-warn px-0.5">
                {isVi
                  ? `Giá đặt đang ${isBuy ? "cao hơn" : "thấp hơn"} giá thị trường, lệnh có thể khớp ngay quanh ${formatPrice(liveMarkPrice, assetMeta.priceDecimals)}.`
                  : `Your target is ${isBuy ? "above" : "below"} the last price, so this fills immediately at about ${formatPrice(liveMarkPrice, assetMeta.priceDecimals)}, not at your target.`}
              </p>
            )}
          </CollapsibleContent>

          <CollapsibleContent open={orderKind === "chase"} keepMountedAfterOpen fast className="shrink-0">
            <div className="flex items-center justify-between px-0.5 text-[11px] leading-4">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <ZapIcon className="size-3.5 text-warn" />
                <span>Chase Price ({isBuy ? "Bid" : "Ask"})</span>
              </span>
              <span className="font-sans font-semibold tabular-nums lining-nums text-foreground">
                {liveMarkPrice > 0 ? formatPrice(liveMarkPrice, assetMeta.priceDecimals) : "Mark"}
              </span>
            </div>
          </CollapsibleContent>

          {/* 5. Unified Compact Execution Options (Reduce Only | Take Profit / Stop Loss) */}
          <Frame variant="plain" className="shrink-0">
            <Frame.Panel
              className={cn(
                "rounded-xl border border-border/70 dark:border-white/[0.07]! ring-0! shadow-none! divide-y-0 transition-colors duration-150",
                tpSlEnabled ? FROSTED_PANEL_CARD : FROSTED_PANEL_SUBCARD,
              )}
            >
              <div className="grid grid-cols-2 h-8">
                <button
                  type="button"
                  aria-pressed={reduceOnly}
                  onClick={() => setReduceOnly((prev) => !prev)}
                  className={cn(
                    "flex items-center gap-2 px-2.5 h-full text-left rounded-tl-xl hover:bg-foreground/4 transition-colors duration-150 cursor-pointer min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    !tpSlEnabled && "rounded-bl-xl",
                    reduceOnly && "bg-foreground/[0.04]",
                  )}
                >
                  <Checkbox
                    size="sm"
                    color="info"
                    tabIndex={-1}
                    checked={reduceOnly}
                    onCheckedChange={(checked) => setReduceOnly(Boolean(checked))}
                    onClick={(e) => e.stopPropagation()}
                    label="Reduce Only"
                    className="rounded-full shrink-0"
                  />
                  <span className="text-[11px] font-semibold text-foreground truncate">
                    Reduce Only
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTpSlEnabled((prev) => !prev)}
                  aria-expanded={tpSlEnabled}
                  aria-label="Take Profit / Stop Loss"
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 h-full text-left rounded-tr-xl hover:bg-foreground/4 transition-colors duration-150 cursor-pointer min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    !tpSlEnabled && "rounded-br-xl",
                    tpSlEnabled && "bg-foreground/[0.04]",
                  )}
                >
                  <Checkbox
                    size="sm"
                    color="info"
                    tabIndex={-1}
                    checked={tpSlEnabled}
                    onCheckedChange={(checked) => setTpSlEnabled(Boolean(checked))}
                    onClick={(e) => e.stopPropagation()}
                    label="Take Profit / Stop Loss"
                    className="rounded-full shrink-0"
                  />
                  <span className="text-[11px] font-semibold text-foreground truncate">
                    TP / SL
                  </span>
                  <span className="sr-only">Take Profit / Stop Loss</span>
                  <ToggleChevron
                    open={tpSlEnabled}
                    className="size-3.5 text-muted-foreground ml-auto shrink-0"
                  />
                </button>
              </div>

              <ProprTpSlSection
                enabled={tpSlEnabled}
                side={side}
                refPrice={refPrice}
                quantityBase={sizing.quantityBase}
                assetMeta={assetMeta}
                isVi={isVi}
                onLegsChange={handleConditionalLegsChange}
              />
            </Frame.Panel>
          </Frame>

          {/* 6. Primary Execute Button */}
          <Button
            type="button"
            fullWidth
            size="md"
            loading={submitting}
            disabled={!symbolSupported}
            onClick={handlePrimarySubmit}
            className={cn(
              "h-9 text-xs font-bold tracking-tight shrink-0 backdrop-blur-none transition-[background-color,color,border-color,transform] duration-200",
              isBuy
                ? "bg-bull border-bull/50 text-bull-foreground hover:not-disabled:bg-bull/90"
                : "bg-bear border-bear/50 text-bear-foreground hover:not-disabled:bg-bear/90",
            )}
          >
            {submitting
              ? isVi
                ? "Đang gửi lệnh..."
                : "Submitting..."
              : `${isBuy ? "Buy / Long" : "Sell / Short"} ${assetMeta.base}`}
          </Button>

          {feedback && (
            <Alert
              variant="plain"
              tone={feedback.tone === "error" ? "destructive" : feedback.tone}
              className="text-[11px] shrink-0"
            >
              <Alert.Description className="text-[11px] leading-snug">
                {feedback.message}
              </Alert.Description>
            </Alert>
          )}

          {/* 7. Order Telemetry Summary (Compact 4-row grid) */}
          <div className="flex flex-col gap-0.5 px-0.5 pt-0.5 text-[11px] leading-4 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <DottedMetricLabel
                label="Estimated Breach Price"
                tooltip={
                  isVi
                    ? "Mức giá ước tính chạm giới hạn Daily Loss hoặc Max Drawdown với khối lượng lệnh này."
                    : "Estimated mark price where account equity breaches your tighter daily or max drawdown rule."
                }
              />
              <span className="font-sans font-semibold tabular-nums lining-nums text-foreground">
                {estimatedBreachPrice != null
                  ? formatPrice(estimatedBreachPrice, assetMeta.priceDecimals)
                  : "—"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3">
              <div className="flex items-center justify-between gap-1 min-w-0">
                <DottedMetricLabel
                  label="Order Value"
                  className="truncate"
                  tooltip={
                    isVi
                      ? "Tổng giá trị danh nghĩa (Notional) của lệnh theo giá hiện tại hoặc giá Limit."
                      : "Total notional USD value of this order at mark or limit price."
                  }
                />
                <span className="font-sans font-semibold tabular-nums lining-nums text-foreground shrink-0">
                  {sizing.orderValueUsd > 0 ? formatUsd(sizing.orderValueUsd) : "—"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-1 min-w-0">
                <DottedMetricLabel
                  label="Margin Required"
                  className="truncate"
                  tooltip={
                    isVi
                      ? `Số tiền ký quỹ ban đầu cần thiết (= Order Value / ${leverage}x).`
                      : `Initial margin required for this position (= Order Value / ${leverage}x).`
                  }
                />
                <span className="font-sans font-semibold tabular-nums lining-nums text-foreground shrink-0">
                  {sizing.marginRequiredUsd > 0 ? formatUsd(sizing.marginRequiredUsd) : "—"}
                </span>
              </div>
            </div>

            <CollapsibleContent open={orderKind === "market"} keepMountedAfterOpen fast>
              <div className="flex items-center justify-between gap-2">
                <DottedMetricLabel
                  label="Slippage"
                  tooltip={
                    isVi
                      ? "Mức trượt giá tối đa cho phép khi khớp lệnh Market."
                      : "Maximum price slippage tolerated when executing this market order."
                  }
                />
                <div className="flex items-center gap-1.5 font-sans font-semibold text-[11px] tabular-nums lining-nums">
                  {editingSlippage ? (
                    <Input.Group size="sm" className="w-20 h-5.5 rounded-md border-0! shadow-none! bg-muted/40">
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={slippageDraft}
                        onChange={(e) => setSlippageDraft(sanitizeDecimalInput(e.target.value, 2))}
                        onBlur={() => {
                          const n = Number(slippageDraft);
                          if (Number.isFinite(n) && n >= 0.1 && n <= 50) setMaxSlippagePct(n);
                          setEditingSlippage(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            const n = Number(slippageDraft);
                            if (Number.isFinite(n) && n >= 0.1 && n <= 50) setMaxSlippagePct(n);
                            setEditingSlippage(false);
                          }
                        }}
                        className="ps-1.5! pe-0.5! text-right text-[11px] font-sans font-semibold tabular-nums"
                        autoFocus
                      />
                      <Input.Addon align="end" className="ms-0! ps-0! pe-1.5! text-[10px]">
                        %
                      </Input.Addon>
                    </Input.Group>
                  ) : (
                    <>
                      <span className="text-muted-foreground font-normal">Est: —</span>
                      <span className="text-border">|</span>
                      <span className="text-foreground">Max: {maxSlippagePct.toFixed(2)}%</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => {
                          setSlippageDraft(maxSlippagePct.toFixed(2));
                          setEditingSlippage(true);
                        }}
                        aria-label={isVi ? "Sửa Max Slippage" : "Edit max slippage"}
                        className="size-4.5 text-muted-foreground hover:text-foreground backdrop-blur-none"
                      >
                        <PencilIcon className="size-2.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </CollapsibleContent>

            <div className="flex items-center justify-between gap-2">
              <DottedMetricLabel
                label="Fees"
                tooltip={
                  isVi
                    ? "Phí khớp lệnh Taker / Maker trên tài sản đang chọn."
                    : "Taker / Maker execution fee rates for this market."
                }
              />
              <span className="font-sans font-semibold tabular-nums lining-nums text-foreground">
                {(feeRates.taker * 100).toFixed(4)}% / {(feeRates.maker * 100).toFixed(4)}%
              </span>
            </div>
          </div>
        </div>

        {/* Bottom: Fixed/Pinned Prop Challenge / Funded Account Telemetry Footer */}
        <ProprAccountFooter derivedRisk={derivedRisk} isVi={isVi} />

        {/* Margin & Leverage Dialog */}
        <ProprMarginDialog
          open={marginDialogOpen}
          onOpenChange={setMarginDialogOpen}
          assetBase={assetMeta.base}
          isHip3OnlyIsolated={isHip3}
          marginMode={marginMode}
          leverage={leverage}
          maxLeverage={maxLeverage}
          autoMaxLeverage={autoMaxLeverage}
          saving={savingMargin}
          onConfirm={handleConfirmMargin}
        />

        {/* Execution Settings Dialog */}
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <Dialog.Content size="sm" variant="inset">
            <Dialog.Header
              title={isVi ? "Cài Đặt Vào Lệnh Propr" : "Propr Execution Settings"}
              description={
                isVi
                  ? "Tùy chỉnh Time-in-Force, trượt giá tối đa và xác nhận trước khi gửi."
                  : "Configure Time-in-Force, max slippage, and pre-trade confirmation."
              }
            />
            <Dialog.Body className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Time in Force</span>
                <ButtonGroup aria-label="Time in Force">
                  {(["GTC", "IOC", "FOK", "GTX"] as const).map((tif) => (
                    <Button
                      key={tif}
                      type="button"
                      size="xs"
                      variant="ghost"
                      aria-pressed={timeInForce === tif}
                      data-active={timeInForce === tif || undefined}
                      onClick={() => setTimeInForce(tif)}
                      className="h-6 px-2 text-[11px] font-mono backdrop-blur-none"
                    >
                      {tif}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {isVi ? "Xác nhận trước khi vào lệnh" : "Confirm before submitting"}
                </span>
                <Switch
                  size="sm"
                  color="info"
                  checked={confirmBeforeOrder}
                  label={isVi ? "Xác nhận trước khi vào lệnh" : "Confirm before submitting"}
                  onCheckedChange={setConfirmBeforeOrder}
                />
              </div>
            </Dialog.Body>
            <Dialog.Footer>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSettingsOpen(false)}
              >
                {isVi ? "Đóng" : "Done"}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>

        {/* Optional Pre-Order Confirmation Dialog */}
        <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
          <Dialog.Content size="sm" variant="inset">
            <Dialog.Header
              title={isVi ? "Xác Nhận Lệnh Propr" : "Confirm Propr Order"}
            />
            <Dialog.Body className="flex flex-col gap-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Asset</span>
                <span className="font-mono font-semibold">{assetMeta.asset}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Side / Type</span>
                <span className={cn("font-semibold uppercase", isBuy ? "text-bull" : "text-bear")}>
                  {side} · {orderKind}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Quantity</span>
                <span className="font-mono font-semibold">
                  {sizing.quantityBase} {assetMeta.base} ({formatUsd(sizing.orderValueUsd)})
                </span>
              </div>
              {activeConditionalLegs.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">TP / SL Legs</span>
                  <span className="font-mono">{activeConditionalLegs.length}</span>
                </div>
              )}
            </Dialog.Body>
            <Dialog.Footer className="gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDialogOpen(false)}
                className="flex-1"
              >
                {isVi ? "Hủy" : "Cancel"}
              </Button>
              <Button
                type="button"
                size="sm"
                loading={submitting}
                onClick={() => void executeOrderSubmit()}
                className={cn(
                  "flex-1 font-semibold",
                  isBuy ? "bg-bull text-bull-foreground hover:not-disabled:bg-bull/90" : "bg-bear text-bear-foreground hover:not-disabled:bg-bear/90",
                )}
              >
                {submitting ? "..." : isVi ? "Gửi Lệnh" : "Submit Order"}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>
      </div>
    </TooltipProvider>
  );
});
