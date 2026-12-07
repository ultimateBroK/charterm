"use client";

import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  ArrowUpDownIcon,
  CheckIcon,
  ChevronsUpDownIcon,
  GaugeIcon,
  PencilIcon,
  SettingsIcon,
  ZapIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/ui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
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
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Slider } from "@/components/panelui/slider";
import { Switch } from "@/components/panelui/switch";
import { TooltipProvider } from "@/components/panelui/tooltip";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { loadLabSettings, saveLabSettings } from "@/lib/lab-settings";
import { emitProprOrdersChanged } from "@/lib/propr/optimistic-sync";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import {
  deriveProprLiveMetrics,
  PROPR_MAKER_FEE_RATE,
  PROPR_TAKER_FEE_RATE,
  resolveProprLocalizedText,
  toFiniteNumber,
} from "@/lib/propr/metrics";
import { type ProprUiOrderKind } from "@/lib/propr/order-builder";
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
} from "@/components/trading/propr-tpsl-editor";
import { ProprMarginDialog } from "./propr-margin-dialog";
import {
  computeOrderEstimatedBreachPrice,
  computeOrderSizing,
  roundToStep,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
  type SizeDenomination,
} from "./propr-order-math";

export type ProprOrderSpaceProps = {
  symbol: string;
  account: Mt5AccountSummary | null;
  risk: RiskGuardCalculation | null;
  proprSnapshot?: ProprPortfolioSnapshot | null;
  onRefreshPropr?: () => void;
};

type OrderFeedback =
  | { tone: "success"; message: string }
  | { tone: "error"; message: string }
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

export const ProprOrderSpace = memo(function ProprOrderSpace({
  symbol,
  account,
  risk,
  proprSnapshot,
  onRefreshPropr,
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
    if (typeof window === "undefined" || typeof EventSource === "undefined") return;
    if (!proprSnapshot?.configured) return;

    const es = new EventSource("/api/propr/stream");
    const onMessage = (evt: MessageEvent) => {
      try {
        const parsed = JSON.parse(evt.data) as ProprWsEvent;
        if (parsed.type === "mark.updated" && parsed.data?.marks) {
          const marksMap = parsed.data.marks as Record<string, Record<string, unknown>>;
          const hlMarks = marksMap.hyperliquid ?? marksMap;
          const batch: Record<string, number> = {};
          for (const [k, v] of Object.entries(hlMarks)) {
            const num = typeof v === "number" ? v : Number(v);
            if (Number.isFinite(num) && num > 0) batch[k] = num;
          }
          if (Object.keys(batch).length > 0) {
            setLiveMarks((prev) => ({ ...prev, ...batch }));
          }
        }
      } catch {
        /* ignore malformed SSE */
      }
    };
    es.addEventListener("message", onMessage);
    es.onmessage = onMessage;
    return () => {
      es.removeEventListener("message", onMessage);
      es.close();
    };
  }, [proprSnapshot?.configured]);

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
  const [denomination, setDenomination] = useState<SizeDenomination>("quote");
  const [amountInput, setAmountInput] = useState<string>("");
  const [limitPriceInput, setLimitPriceInput] = useState<string>("");
  const [reduceOnly, setReduceOnly] = useState<boolean>(false);
  const [tpSlEnabled, setTpSlEnabled] = useState<boolean>(false);

  // Settings & Slippage state
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [timeInForce, setTimeInForce] = useState<ProprTimeInForce>("GTC");
  const [maxSlippagePct, setMaxSlippagePct] = useState<number>(8.0);
  const [editingSlippage, setEditingSlippage] = useState<boolean>(false);
  const [slippageDraft, setSlippageDraft] = useState<string>("8.00");
  const [confirmBeforeOrder, setConfirmBeforeOrder] = useState<boolean>(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<OrderFeedback>(null);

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

  const [sliderPctDraft, setSliderPctDraft] = useState<string>("0");
  useEffect(() => {
    setSliderPctDraft(String(Math.round(sizing.utilizationPct)));
  }, [sizing.utilizationPct]);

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

  const tpSlState = useProprTpSlState({
    enabled: tpSlEnabled,
    side,
    refPrice,
    quantityBase: sizing.quantityBase,
    priceDecimals: assetMeta.priceDecimals,
    qtyStep: assetMeta.qtyStep,
  });
  const activeConditionalLegs = tpSlState.activeConditionalLegs;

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

    setSubmitting(true);
    setFeedback(null);
    unlockTradingAudio();
    try {
      const res = await fetch("/api/propr/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      setFeedback(null);
      setAmountInput("");
      emitProprOrdersChanged({
        kind: "orders_created",
        accountId: activeAccountId,
        createdOrders: Array.isArray(json.orders) ? json.orders : [],
        reduceOnly,
        closePosition: shouldClosePosition,
        positionId: currentSymbolPosition?.positionId ?? null,
        symbol,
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

  // Account footer metrics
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
        className="flex flex-col gap-2 p-2.5 text-card-foreground"
      >
        {/* Optional compact Propr Account Selector when multiple Propr accounts exist */}
        {proprSnapshot && proprSnapshot.accounts.length > 1 && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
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
                    <span className="font-mono text-muted-foreground shrink-0">
                      ({formatUsd(derivedRisk.equity, 0)})
                    </span>
                    <ChevronsUpDownIcon className="size-3 text-muted-foreground shrink-0" />
                  </Button>
                }
              />
              <Menu.Content side="bottom" align="end" className="min-w-[210px]">
                {proprSnapshot.accounts.map((acc) => {
                  const accLabel = resolveProprLocalizedText(acc.label, "Propr");
                  const isActive = acc.accountId === activeAccountId;
                  return (
                    <Menu.Item
                      key={acc.accountId}
                      onClick={() => {
                        const current = loadLabSettings();
                        saveLabSettings({
                          ...current,
                          trackingAccount: {
                            mode: "propr",
                            proprAccountId: acc.accountId,
                          },
                        });
                        onRefreshPropr?.();
                      }}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate">
                        {accLabel} · ${acc.balance.toFixed(0)}
                      </span>
                      {isActive && <CheckIcon className="size-3.5 text-primary shrink-0" />}
                    </Menu.Item>
                  );
                })}
              </Menu.Content>
            </Menu>
          </div>
        )}

        {/* Unsupported symbol notice */}
        {!symbolSupported && (
          <Alert variant="plain" tone="warning" className="text-[11px]">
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
        <div className="flex items-center gap-1.5 min-w-0">
          <Menu>
            <Menu.Trigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 w-auto min-w-[84px] shrink-0 justify-between gap-1.5 px-2.5 rounded-md text-xs font-semibold"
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
            <Menu.Content side="bottom" align="start" className="min-w-[160px]">
              {(
                [
                  { id: "market", label: "Market" },
                  { id: "limit", label: "Limit" },
                  { id: "chase", label: "Chase", beta: true },
                ] as const
              ).map((item) => (
                <Menu.Item
                  key={item.id}
                  onClick={() => setOrderKind(item.id)}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>{item.label}</span>
                    {"beta" in item && item.beta && (
                      <Badge variant="warning" size="sm" className="h-4 px-1 text-[9px] font-bold">
                        BETA
                      </Badge>
                    )}
                  </span>
                  {orderKind === item.id && <CheckIcon className="size-3.5 text-primary" />}
                </Menu.Item>
              ))}
            </Menu.Content>
          </Menu>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMarginDialogOpen(true)}
            className="h-7 flex-1 min-w-0 justify-between gap-1.5 px-2.5 rounded-md text-xs font-semibold"
            title={isVi ? "Cấu hình Margin & Đòn bẩy" : "Margin & Leverage settings"}
          >
            <span className="inline-flex items-center gap-1 min-w-0 truncate">
              <span className="capitalize truncate">{marginMode}</span>
              <span className="font-mono font-semibold shrink-0">{leverage}x</span>
              {autoMaxLeverage && (
                <Badge
                  variant="success"
                  size="sm"
                  className="h-4 px-1 text-[9px] font-bold tracking-tight shrink-0 whitespace-nowrap"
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
            className="size-7 rounded-md shrink-0 text-muted-foreground hover:text-foreground"
          >
            <SettingsIcon className="size-3.5" />
          </Button>
        </div>

        {/* 2. Side Segmented Switch via PanelUI ButtonGroup */}
        <ButtonGroup
          role="radiogroup"
          aria-label={isVi ? "Hướng lệnh" : "Order side"}
          className="w-full p-1 rounded-xl bg-muted/40 border border-border-subtle"
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            role="radio"
            aria-checked={isBuy}
            data-active={isBuy || undefined}
            onClick={() => setSide("buy")}
            className={cn(
              "flex-1 min-w-0 rounded-lg! text-xs font-semibold",
              isBuy && "font-bold text-bull! bg-bull/14! inset-ring-bull/30!",
            )}
          >
            Buy / Long
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            role="radio"
            aria-checked={!isBuy}
            data-active={!isBuy || undefined}
            onClick={() => setSide("sell")}
            className={cn(
              "flex-1 min-w-0 rounded-lg! text-xs font-semibold",
              !isBuy && "font-bold text-bear! bg-bear/14! inset-ring-bear/30!",
            )}
          >
            Sell / Short
          </Button>
        </ButtonGroup>

        {/* 2b. Chase Runtime Notice Banner */}
        {orderKind === "chase" && (
          <Alert variant="plain" tone="warning" className="text-[11px] rounded-lg px-2.5 py-2">
            <Alert.Description className="text-[11px] leading-snug font-medium">
              {isVi
                ? "Chase chạy trên trình duyệt — giữ tab này mở ở đúng thị trường và tài khoản, nếu không lệnh sẽ ngừng tự đuổi giá."
                : "Chase runs in your browser — keep this tab open on this market and account, or your orders will stop being chased."}
            </Alert.Description>
          </Alert>
        )}

        {/* 3. Amount Well (Hero in Market/Limit, compact inline Value row in Chase) + Slider */}
        <div className="flex flex-col gap-2.5 py-1">
          {orderKind === "chase" ? (
            <div className="flex flex-col gap-1.5">
              <Input.Group size="md" className="h-9 rounded-lg bg-muted/25">
                <Input.Addon align="start" className="me-0! ps-3! pe-2! text-xs font-medium text-muted-foreground">
                  Value
                </Input.Addon>
                <Input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={amountInput}
                  onChange={(e) => setAmountInput(sanitizeDecimalInput(e.target.value, 6))}
                  aria-label={isVi ? "Khối lượng lệnh" : "Order amount"}
                  className="px-2! text-right font-mono text-sm font-semibold tabular-nums"
                />
                <Input.Addon align="end" className="ms-0! ps-0! pe-2!">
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
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-1">
              <div className="flex items-center justify-center gap-1.5 w-full min-w-0">
                <div className="inline-grid items-center justify-items-end min-w-0 max-w-[calc(100%-7.5rem)]">
                  <span
                    aria-hidden="true"
                    className="invisible col-start-1 row-start-1 whitespace-pre font-mono text-[30px] leading-9 font-semibold tabular-nums select-none pointer-events-none"
                  >
                    {amountInput || "0"}
                  </span>
                  <input
                    type="text"
                    size={1}
                    inputMode="decimal"
                    placeholder="0"
                    value={amountInput}
                    onChange={(e) => setAmountInput(sanitizeDecimalInput(e.target.value, 6))}
                    aria-label={isVi ? "Khối lượng lệnh" : "Order amount"}
                    className="col-start-1 row-start-1 w-0 min-w-full p-0 border-0 bg-transparent text-right font-mono text-[30px] leading-9 font-semibold tabular-nums text-foreground placeholder:text-foreground/40 outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleToggleDenomination}
                  aria-label={isVi ? "Đổi đơn vị USDC / Base" : "Toggle USDC / Base unit"}
                  title={
                    denomination === "quote"
                      ? `Switch to ${assetMeta.base}`
                      : `Switch to ${assetMeta.quote}`
                  }
                  className="inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-muted-foreground hover:text-foreground transition-colors cursor-pointer select-none"
                >
                  <span>{denomination === "quote" ? assetMeta.quote : assetMeta.base}</span>
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-secondary/80 border border-border-subtle">
                    <ArrowUpDownIcon className="size-3" />
                  </span>
                </button>
              </div>
              <Button
                type="button"
                variant="link"
                size="xs"
                onClick={handleToggleDenomination}
                className="h-auto p-0 text-sm leading-5 font-mono font-medium text-muted-foreground hover:text-foreground tabular-nums no-underline!"
              >
                {denomination === "quote"
                  ? `${sizing.quantityBase > 0 ? sizing.quantityBase : 0} ${assetMeta.base}`
                  : `${sizing.orderValueUsd > 0 ? sizing.orderValueUsd.toFixed(2) : 0} ${assetMeta.quote}`}
              </Button>
            </div>
          )}

          {/* Percentage Slider + PanelUI Input.Group % + MAX */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="relative flex-1 min-w-0 px-2 flex items-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 flex items-center justify-between"
              >
                {[0, 25, 50, 75, 100].map((stop) => (
                  <span
                    key={stop}
                    className={cn(
                      "size-1.5 rounded-full transition-colors",
                      sizing.utilizationPct >= stop
                        ? isBuy
                          ? "bg-bull/80"
                          : "bg-bear/80"
                        : "bg-muted-foreground/45",
                    )}
                  />
                ))}
              </div>
              <Slider
                variant="line"
                color={isBuy ? "success" : "destructive"}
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

            <Input.Group size="sm" className="w-[74px] h-7 shrink-0 rounded-lg">
              <Input
                type="text"
                inputMode="numeric"
                value={sliderPctDraft}
                onChange={(e) => {
                  const clean = sanitizeIntegerInput(e.target.value, 100);
                  setSliderPctDraft(clean);
                  const n = Number(clean);
                  if (clean !== "" && Number.isFinite(n)) {
                    applyBuyingPowerPct(n);
                  } else if (clean === "") {
                    applyBuyingPowerPct(0);
                  }
                }}
                aria-label={isVi ? "Phần trăm vị thế" : "Position percentage"}
                className="ps-2! pe-1! text-right font-mono text-xs tabular-nums"
              />
              <Input.Addon align="end" className="ms-0! ps-0! pe-2! text-[11px] font-mono">
                %
              </Input.Addon>
            </Input.Group>

            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => applyBuyingPowerPct(100)}
              className="h-7 px-2.5 text-[10px] font-bold tracking-wider uppercase shrink-0"
            >
              MAX
            </Button>
          </div>
        </div>

        {/* 4. Order Size (Chase) / Buying Power / Current Position */}
        <div className="flex flex-col gap-1 px-0.5 text-xs">
          {orderKind === "chase" && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Order Size</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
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
            <span className="font-mono font-semibold tabular-nums text-foreground">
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
                  "font-mono font-semibold tabular-nums underline decoration-dotted underline-offset-4 cursor-pointer",
                  currentSymbolPosition.positionSide === "long" ? "text-bull" : "text-bear",
                )}
              >
                {`${currentSymbolPosition.positionSide === "short" ? "-" : ""}${currentSymbolPosition.quantity} ${assetMeta.base}`}
              </button>
            ) : (
              <span className="font-mono font-semibold tabular-nums text-foreground">
                0 {assetMeta.base}
              </span>
            )}
          </div>
        </div>

        {/* 4b. Limit Price + Immediate-Fill Warning OR Chase Target Row */}
        {orderKind === "limit" && (
          <div className="flex flex-col gap-1">
            <Input.Group size="md" className="h-9 rounded-lg bg-muted/25">
              <Input.Addon align="start" className="me-0! ps-3! pe-2! text-xs font-medium text-muted-foreground">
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
                className="px-2! text-right font-mono text-sm font-semibold tabular-nums"
              />
              <Input.Addon align="end" className="ms-0! ps-0! pe-2!">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    if (liveMarkPrice > 0) {
                      setLimitPriceInput(liveMarkPrice.toFixed(assetMeta.priceDecimals));
                    }
                  }}
                  className="h-6 px-1.5 text-xs font-semibold text-bull"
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
          </div>
        )}

        {orderKind === "chase" && (
          <div className="flex items-center justify-between px-0.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <ZapIcon className="size-3.5 text-warn" />
              <span>Chase Price ({isBuy ? "Bid" : "Ask"})</span>
            </span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {liveMarkPrice > 0 ? formatPrice(liveMarkPrice, assetMeta.priceDecimals) : "Mark"}
            </span>
          </div>
        )}

        {/* 5. Reduce Only PanelUI Frame Row */}
        <Frame variant="plain">
          <Frame.Panel className="rounded-xl border border-border bg-muted/25">
            <Frame.Row
              onClick={() => setReduceOnly((prev) => !prev)}
              className="h-9 px-3 py-0 gap-2.5"
            >
              <Checkbox
                size="md"
                color="info"
                checked={reduceOnly}
                onCheckedChange={(checked) => setReduceOnly(Boolean(checked))}
                onClick={(e) => e.stopPropagation()}
                label="Reduce Only"
                className="rounded-full"
              />
              <Frame.Content>
                <span className="text-xs font-semibold text-foreground">Reduce Only</span>
              </Frame.Content>
            </Frame.Row>
          </Frame.Panel>
        </Frame>

        {/* 6. Take Profit / Stop Loss PanelUI Frame Card */}
        <Frame variant="plain">
          <Frame.Panel
            className={cn(
              "rounded-xl border divide-y-0 transition-colors",
              tpSlEnabled ? "border-info/45 bg-muted/20" : "border-border bg-muted/25",
            )}
          >
            <Frame.Row
              onClick={() => setTpSlEnabled((prev) => !prev)}
              aria-expanded={tpSlEnabled}
              className="h-9 px-3 py-0 gap-2.5"
            >
              <Checkbox
                size="md"
                color="info"
                checked={tpSlEnabled}
                onCheckedChange={(checked) => setTpSlEnabled(Boolean(checked))}
                onClick={(e) => e.stopPropagation()}
                label="Take Profit / Stop Loss"
                className="rounded-full"
              />
              <Frame.Content>
                <span className="text-xs font-semibold text-foreground">
                  Take Profit / Stop Loss
                </span>
              </Frame.Content>
              <Frame.Actions>
                <ToggleChevron open={tpSlEnabled} className="size-3.5 text-muted-foreground" />
              </Frame.Actions>
            </Frame.Row>

            <CollapsibleContent
              open={tpSlEnabled}
              innerClassName="px-2.5 pb-2.5 pt-0.5 flex flex-col gap-2"
            >
              <ProprTpSlEditor
                state={tpSlState}
                variant="order"
                side={side}
                refPrice={refPrice}
                quantityBase={sizing.quantityBase}
                assetMeta={assetMeta}
                isVi={isVi}
              />
            </CollapsibleContent>
          </Frame.Panel>
        </Frame>

        {/* 7. Primary Execute Button */}
        <Button
          type="button"
          fullWidth
          size="md"
          loading={submitting}
          disabled={!symbolSupported}
          onClick={handlePrimarySubmit}
          className={cn(
            "text-xs font-bold tracking-tight",
            isBuy
              ? "bg-bull border-bull/50 text-black hover:not-disabled:bg-bull/90"
              : "bg-bear border-bear/50 text-white hover:not-disabled:bg-bear/90",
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
            tone={feedback.tone === "success" ? "success" : "destructive"}
            className="text-[11px]"
          >
            <Alert.Description className="text-[11px] leading-snug">
              {feedback.message}
            </Alert.Description>
          </Alert>
        )}

        {/* 8. Order Telemetry Summary */}
        <div className="flex flex-col gap-1 px-0.5 pt-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <DottedMetricLabel
              label="Estimated Breach Price"
              tooltip={
                isVi
                  ? "Mức giá ước tính chạm giới hạn Daily Loss hoặc Max Drawdown với khối lượng lệnh này."
                  : "Estimated mark price where account equity breaches your tighter daily or max drawdown rule."
              }
            />
            <span className="font-mono tabular-nums text-foreground">
              {estimatedBreachPrice != null
                ? formatPrice(estimatedBreachPrice, assetMeta.priceDecimals)
                : "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <DottedMetricLabel
              label="Order Value"
              tooltip={
                isVi
                  ? "Tổng giá trị danh nghĩa (Notional) của lệnh theo giá hiện tại hoặc giá Limit."
                  : "Total notional USD value of this order at mark or limit price."
              }
            />
            <span className="font-mono tabular-nums text-foreground">
              {sizing.orderValueUsd > 0 ? formatUsd(sizing.orderValueUsd) : "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <DottedMetricLabel
              label="Margin Required"
              tooltip={
                isVi
                  ? `Số tiền ký quỹ ban đầu cần thiết (= Order Value / ${leverage}x).`
                  : `Initial margin required for this position (= Order Value / ${leverage}x).`
              }
            />
            <span className="font-mono tabular-nums text-foreground">
              {sizing.marginRequiredUsd > 0 ? formatUsd(sizing.marginRequiredUsd) : "—"}
            </span>
          </div>

          {orderKind === "market" && (
            <div className="flex items-center justify-between gap-2">
              <DottedMetricLabel
                label="Slippage"
                tooltip={
                  isVi
                    ? "Mức trượt giá tối đa cho phép khi khớp lệnh Market."
                    : "Maximum price slippage tolerated when executing this market order."
                }
              />
              <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
                {editingSlippage ? (
                  <Input.Group size="sm" className="w-22 h-6 rounded-md">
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
                      className="ps-2! pe-1! text-right text-xs font-mono tabular-nums"
                      autoFocus
                    />
                    <Input.Addon align="end" className="ms-0! ps-0! pe-2! text-[10px] font-mono">
                      %
                    </Input.Addon>
                  </Input.Group>
                ) : (
                  <>
                    <span className="text-muted-foreground">Est: —</span>
                    <span className="text-border">|</span>
                    <span className="text-foreground">Max: {maxSlippagePct.toFixed(2)} %</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => {
                        setSlippageDraft(maxSlippagePct.toFixed(2));
                        setEditingSlippage(true);
                      }}
                      aria-label={isVi ? "Sửa Max Slippage" : "Edit max slippage"}
                      className="size-5 text-muted-foreground hover:text-foreground"
                    >
                      <PencilIcon className="size-3" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <DottedMetricLabel
              label="Fees"
              tooltip={
                isVi
                  ? "Phí khớp lệnh Taker / Maker trên tài sản đang chọn."
                  : "Taker / Maker execution fee rates for this market."
              }
            />
            <span className="font-mono tabular-nums text-foreground">
              {(feeRates.taker * 100).toFixed(4)}% / {(feeRates.maker * 100).toFixed(4)}%
            </span>
          </div>
        </div>

        {/* 9. Prop Challenge / Funded Account Footer */}
        <div className="flex flex-col gap-2 pt-2.5 mt-0.5 border-t border-border">
          <div className="flex items-end justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <DottedMetricLabel
                label="Account Value"
                tooltip={
                  isVi
                    ? "Tổng Equity tài khoản Propr hiện tại bao gồm lời/lỗ thả nổi."
                    : "Current Propr account equity including open unrealized PnL."
                }
              />
              <span className="font-mono text-base font-bold tabular-nums text-foreground">
                <RollingNumber
                  value={derivedRisk.equity}
                  format={{ style: "currency", currency: "USD" }}
                />
              </span>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-xs text-muted-foreground">Today</span>
              <span
                className={cn(
                  "font-mono text-sm font-semibold tabular-nums",
                  todayPnl > 0 ? "text-bull" : todayPnl < 0 ? "text-bear" : "text-foreground",
                )}
              >
                {formatSignedUsd(todayPnl)}
              </span>
            </div>
          </div>

          {/* Max Loss — Daily Limit — Start — Target gradient bar */}
          <div className="flex flex-col gap-1.5">
            <div className="relative h-2 flex items-center">
              <div
                className="w-full h-1 rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, var(--bear) 0%, var(--warn) 38%, var(--bull) 100%)",
                }}
              />
              {dailyLimitMarkerPct != null && (
                <span
                  className="absolute -top-0.5 h-3 w-0.5 -translate-x-1/2 bg-bear rounded-full"
                  style={{ left: `${dailyLimitMarkerPct}%` }}
                  title={`Daily Limit: ${formatUsd(derivedRisk.dailyLimit)}`}
                  aria-hidden="true"
                />
              )}
              <span
                className="absolute top-0 bottom-0 w-0.5 bg-foreground/40 rounded-full"
                style={{ left: `${startMarkerPct}%` }}
                aria-hidden="true"
              />
              <span
                className="absolute -top-1.5 -translate-x-1/2 text-[10px] leading-none text-foreground"
                style={{ left: `${equityMarkerPct}%` }}
                aria-hidden="true"
              >
                ▼
              </span>
            </div>

            <div className="grid grid-cols-3 text-[11px] leading-tight">
              <div className="flex flex-col">
                <span className="text-muted-foreground">Max Loss</span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatUsd(maxLossVal, 0)}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-muted-foreground">Start</span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatUsd(startVal, 0)}
                </span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-muted-foreground">
                  {derivedRisk.profitTargetEquity != null ? "Target" : "HWM"}
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatUsd(
                    derivedRisk.profitTargetEquity != null ? targetVal : derivedRisk.highWaterMark,
                    0,
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* 5 Prop Telemetry Rows */}
          <div className="flex flex-col gap-0.5 text-xs pt-0.5">
            {profitTargetUsd != null && (
              <div className="flex items-center justify-between -mx-1.5 px-1.5 py-0.5 rounded-md hover:bg-foreground/4 transition-colors">
                <span className="text-muted-foreground">Profit Target</span>
                <span className="font-mono tabular-nums">
                  <span className={profitEarnedUsd >= 0 ? "text-bull font-semibold" : "text-bear font-semibold"}>
                    {profitEarnedUsd < 0 ? `-${formatUsd(profitEarnedUsd)}` : formatUsd(profitEarnedUsd)}
                  </span>
                  <span className="text-muted-foreground"> / {formatUsd(profitTargetUsd)}</span>
                </span>
              </div>
            )}

            {dailyMaxLossUsd > 0 && (
              <div className="flex items-center justify-between -mx-1.5 px-1.5 py-0.5 rounded-md hover:bg-foreground/4 transition-colors">
                <span className="text-muted-foreground">Daily Loss</span>
                <span className="font-mono tabular-nums">
                  <span
                    className={cn(
                      "font-semibold",
                      dailyLossUsedUsd >= dailyMaxLossUsd
                        ? "text-bear"
                        : dailyLossUsedUsd > 0
                          ? "text-warn"
                          : "text-foreground",
                    )}
                  >
                    {formatUsd(dailyLossUsedUsd)}
                  </span>
                  <span className="text-muted-foreground"> / {formatUsd(dailyMaxLossUsd)}</span>
                </span>
              </div>
            )}

            <div className="flex items-center justify-between -mx-1.5 px-1.5 py-0.5 rounded-md hover:bg-foreground/4 transition-colors">
              <span className="text-muted-foreground">Drawdown Used</span>
              <span className="font-mono tabular-nums">
                <span
                  className={cn(
                    "font-semibold",
                    ddUsedUsd >= derivedRisk.ddAmount
                      ? "text-bear"
                      : ddUsedUsd > 0
                        ? "text-warn"
                        : "text-foreground",
                  )}
                >
                  {formatUsd(ddUsedUsd)}
                </span>
                <span className="text-muted-foreground"> / {formatUsd(derivedRisk.ddAmount)}</span>
              </span>
            </div>

            <div className="flex items-center justify-between -mx-1.5 px-1.5 py-0.5 rounded-md hover:bg-foreground/4 transition-colors">
              <span className="text-muted-foreground">Unrealized PnL</span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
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

            <div className="flex items-center justify-between -mx-1.5 px-1.5 py-0.5 rounded-md hover:bg-foreground/4 transition-colors">
              <DottedMetricLabel
                label="Margin Ratio"
                tooltip={
                  isVi
                    ? "Tỷ lệ ký quỹ sử dụng hiện tại so với vốn ròng."
                    : "Percentage of available margin currently utilized by open positions."
                }
              />
              <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-bull">
                <GaugeIcon className="size-3.5" />
                <span>{(derivedRisk.marginRatio * 100).toFixed(2)}%</span>
              </span>
            </div>
          </div>
        </div>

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
                      className="h-6 px-2 text-[11px] font-mono"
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
                  isBuy ? "bg-bull text-black hover:not-disabled:bg-bull/90" : "bg-bear text-white hover:not-disabled:bg-bear/90",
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
