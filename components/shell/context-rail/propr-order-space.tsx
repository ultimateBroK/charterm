"use client";

import { ProprAmount } from "./propr-amount";
import { ProprOrderSummary } from "./propr-order-summary";
import { ProprOrderDialogs } from "./propr-order-dialogs";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangleIcon, ChevronsUpDownIcon, SettingsIcon, ZapIcon } from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
import { FROSTED_PANEL_CARD, FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Checkbox } from "@/components/panelui/checkbox";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Menu } from "@/components/panelui/menu";
import { TooltipProvider } from "@/components/panelui/tooltip";
import { deskToast } from "@/lib/ui/toaster";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { loadLabSettings, saveLabSettings } from "@/lib/lab-settings";
import { syncMt5ForTrackingMode } from "@/lib/mt5/enabled";
import { buildOrderIntentSignature, resolveOrderIntentKey, type PendingOrderIntent } from "@/lib/propr/idempotency";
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
import { isProprSupportedSymbol, resolveMaxLeverage, resolveProprAsset } from "@/lib/propr/symbol-map";
import type {
  ProprMarginMode,
  ProprOrderSide,
  ProprPortfolioSnapshot,
  ProprTimeInForce,
  ProprWsEvent,
} from "@/lib/propr/types";
import { DottedMetricLabel } from "@/components/trading/propr-tpsl-editor";
import { signalLinkStatus } from "@/lib/propr/signal-link";
import {
  computeOrderEstimatedBreachPrice,
  computeOrderSizing,
  roundToStep,
  sanitizeDecimalInput,
  type SizeDenomination,
} from "./propr-order-math";

import { ProprAccountFooter } from "./propr-account-footer";
import { areConditionalLegsEqual, ProprTpSlSection } from "./propr-tpsl-section";
import { formatUsd, formatPrice } from "@charterm/ui/format";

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

function useProprOrderModel({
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
      const modeLabel = next.marginMode === "cross" ? "Cross" : "Isolated";
      deskToast.success(
        isVi
          ? `Đã lưu đòn bẩy ${symbol}`
          : `Saved leverage for ${symbol}`,
        {
          description: `${modeLabel} · ${next.leverage}x`,
          duration: 3000,
        },
      );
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

  return {
    orderKind, amountInput, setAmountInput, isVi, handleToggleDenomination, denomination,
    assetMeta, sizing, applyBuyingPowerPct, displayedPct, setPctDraft, setPctFocused,
    estimatedBreachPrice, leverage, editingSlippage, slippageDraft, setSlippageDraft,
    setMaxSlippagePct, setEditingSlippage, maxSlippagePct, feeRates, marginDialogOpen,
    setMarginDialogOpen, isHip3, marginMode, maxLeverage, autoMaxLeverage, savingMargin,
    handleConfirmMargin, settingsOpen, setSettingsOpen, timeInForce, setTimeInForce,
    confirmBeforeOrder, setConfirmBeforeOrder, confirmDialogOpen, setConfirmDialogOpen, isBuy,
    side, activeConditionalLegs, submitting, executeOrderSubmit, attachedSignalId, reduceOnly,
    onSignalConsumed, proprSnapshot, selectedProprAccount, derivedRisk, activeAccountId,
    onRefreshPropr, symbolSupported, symbol, setOrderKind, setSide, currentSymbolPosition,
    setReduceOnly, setDenomination, liveMarkPrice, limitPriceInput, setLimitPriceInput,
    showLimitCrossWarning, tpSlEnabled, setTpSlEnabled, refPrice, handleConditionalLegsChange,
    handlePrimarySubmit, feedback,
  } as const;
}

export type ProprOrderModel = ReturnType<typeof useProprOrderModel>;

export const ProprOrderSpace = memo(function ProprOrderSpace(props: ProprOrderSpaceProps) {
  const model = useProprOrderModel(props);
  const {
    attachedSignalId, reduceOnly, isVi, onSignalConsumed, proprSnapshot, selectedProprAccount,
    derivedRisk, activeAccountId, onRefreshPropr, symbolSupported, symbol, orderKind, setOrderKind,
    setMarginDialogOpen, marginMode, leverage, autoMaxLeverage, setSettingsOpen, isBuy, setSide,
    sizing, assetMeta, currentSymbolPosition, setReduceOnly, setDenomination, setAmountInput,
    liveMarkPrice, limitPriceInput, setLimitPriceInput, showLimitCrossWarning, tpSlEnabled,
    setTpSlEnabled, side, refPrice, handleConditionalLegsChange, submitting, handlePrimarySubmit,
    feedback,
  } = model;

  return (
    <TooltipProvider>
      <div
        data-slot="propr-order-space"
        className="flex flex-col flex-1 min-h-0 h-full overflow-hidden text-card-foreground"
      >
        {/* Top/Middle: Flexible Order Entry Area (fits without scroll even with TP/SL open on standard screens) */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 pt-2 pb-1.5 flex flex-col gap-1.5 overscroll-contain touch-pan-y scrollbar-thin">
          {attachedSignalId && !reduceOnly && (
            <div
              data-slot="propr-attached-signal"
              className="flex items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/10 px-2 py-1 text-micro shrink-0"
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
            <div className="flex items-center justify-between gap-2 text-micro shrink-0">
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
                      className="h-6 px-2 gap-1 text-micro font-medium min-w-0 max-w-[215px]"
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
                      void syncMt5ForTrackingMode("propr");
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
            <Alert variant="plain" tone="warning" className="text-micro shrink-0">
              <Alert.Icon>
                <AlertTriangleIcon className="size-3.5" />
              </Alert.Icon>
              <Alert.Description className="text-micro leading-snug">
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
                        <Badge variant="warning" size="sm" className="h-4 px-1 text-micro font-bold">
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
                        <Menu.Badge className="bg-warning/15 text-warning text-micro font-bold">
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
                    className="h-4 px-1 text-micro font-semibold tracking-tight text-muted-foreground shrink-0 whitespace-nowrap"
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
                "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-md transition-[transform,background-color,box-shadow] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                isBuy
                  ? "bg-bull/14 ring-1 ring-bull/45 dark:bg-bull/14 dark:ring-bull/55 dark:shadow-(--active-edge-glow)"
                  : "bg-bear/14 ring-1 ring-bear/45 dark:bg-bear/14 dark:ring-bear/55",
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
            <Alert variant="plain" tone="warning" className="text-micro rounded-lg px-2.5 py-1.5">
              <Alert.Description className="text-micro leading-snug font-medium">
                {isVi
                  ? "Chase chạy trên trình duyệt: giữ tab này mở ở đúng thị trường và tài khoản, nếu không lệnh sẽ ngừng tự đuổi giá."
                  : "Chase runs in your browser: keep this tab open on this market and account, or your orders will stop being chased."}
              </Alert.Description>
            </Alert>
          </CollapsibleContent>

          <ProprAmount model={model} />
          {/* 4. Order Size (Chase) / Buying Power / Current Position */}
          <div className="flex flex-col gap-0.5 px-0.5 text-micro leading-4 shrink-0">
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
                className="px-2! text-right font-sans text-body font-bold tabular-nums lining-nums text-foreground"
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
              <p className="text-micro leading-snug text-warn px-0.5">
                {isVi
                  ? `Giá đặt đang ${isBuy ? "cao hơn" : "thấp hơn"} giá thị trường, lệnh có thể khớp ngay quanh ${formatPrice(liveMarkPrice, assetMeta.priceDecimals)}.`
                  : `Your target is ${isBuy ? "above" : "below"} the last price, so this fills immediately at about ${formatPrice(liveMarkPrice, assetMeta.priceDecimals)}, not at your target.`}
              </p>
            )}
          </CollapsibleContent>

          <CollapsibleContent open={orderKind === "chase"} keepMountedAfterOpen fast className="shrink-0">
            <div className="flex items-center justify-between px-0.5 text-micro leading-4">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <ZapIcon className="size-3.5" />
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
                  <span className="text-micro font-semibold text-foreground truncate">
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
                  <span className="text-micro font-semibold text-foreground truncate">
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
              "h-10 rounded-xl text-xs font-extrabold tracking-[0.01em] shrink-0 backdrop-blur-none transition-[background-color,color,border-color,box-shadow,transform] duration-200 active:scale-[0.99]",
              isBuy
                ? "bg-bull border border-bull/85 text-bull-foreground hover:not-disabled:bg-bull/90 dark:bg-bull dark:border-bull/85 dark:text-bull-foreground dark:shadow-[0_0_18px_rgba(0,212,143,0.32),0_0_6px_rgba(0,212,143,0.20)] dark:hover:not-disabled:shadow-[0_0_24px_rgba(0,212,143,0.44),0_0_8px_rgba(0,212,143,0.28)]"
                : "bg-bear border border-bear/85 text-bear-foreground hover:not-disabled:bg-bear/90 dark:bg-bear dark:border-bear/85 dark:text-bear-foreground dark:shadow-[0_0_16px_rgba(255,77,106,0.30),0_0_6px_rgba(255,77,106,0.18)] dark:hover:not-disabled:shadow-[0_0_22px_rgba(255,77,106,0.42)]",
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
              className="text-micro shrink-0"
            >
              <Alert.Description className="text-micro leading-snug">
                {feedback.message}
              </Alert.Description>
            </Alert>
          )}

          <ProprOrderSummary model={model} />
        </div>

        {/* Bottom: Fixed/Pinned Prop Challenge / Funded Account Telemetry Footer */}
        <ProprAccountFooter derivedRisk={derivedRisk} isVi={isVi} />

        <ProprOrderDialogs model={model} />
      </div>
    </TooltipProvider>
  );
});
