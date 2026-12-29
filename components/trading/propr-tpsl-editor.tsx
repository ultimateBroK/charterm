"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronsUpDownIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import type { ProprConditionalLegInput, ProprTpSlMode } from "@/lib/propr/order-builder";
import type { ProprOrder, ProprOrderSide } from "@/lib/propr/types";
import { toFiniteNumber } from "@/lib/propr/metrics";
import {
  computeRiskRewardTriggers,
  computeTpSlEstimatedPnl,
  offsetToTrigger,
  roundToStep,
  sanitizeDecimalInput,
  syncTriggerOffsetPair,
  triggerToOffset,
  type OffsetUnit,
  type PartialTpSlRow,
  type RrRewardUnit,
} from "@/components/shell/context-rail/propr-order-math";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Field } from "@/components/panelui/field";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Table } from "@/components/panelui/table";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";
import { cn } from "@/lib/utils";

type PartialSizeUnit = "percent" | "base";

interface PartialDraftState {
  kind: "tp" | "sl";
  triggerPrice: string;
  offsetValue: string;
  offsetUnit: OffsetUnit;
  sizeValue: string;
  sizeUnit: PartialSizeUnit;
  limitPrice: string;
}

export interface ExtendedPartialRow extends PartialTpSlRow {
  limitPrice?: string;
}

export interface ProprTpSlAssetMeta {
  base: string;
  quote: string;
  priceDecimals: number;
  qtyStep: number;
}

function formatSignedUsd(val: number, decimals = 2): string {
  if (!Number.isFinite(val) || Math.abs(val) < 0.005) return "$0.00";
  return val < 0
    ? `-$${Math.abs(val).toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}`
    : `+$${Math.abs(val).toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}`;
}

function formatPrice(val: number, decimals: number): string {
  if (!Number.isFinite(val) || val <= 0) return "—";
  return val.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatUsd(val: number, decimals = 2): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `$${Math.abs(safe).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** Shared dotted-underline label with PanelUI tooltip explanation. */
export const DottedMetricLabel = memo(function DottedMetricLabel({
  label,
  tooltip,
  className,
}: {
  label: string;
  tooltip: string;
  className?: string;
}) {
  return (
    <Tooltip>
      <Tooltip.Trigger
        render={
          <span
            className={cn(
              "text-muted-foreground underline decoration-dotted decoration-muted-foreground/50 underline-offset-4 cursor-help",
              className,
            )}
          >
            {label}
          </span>
        }
      />
      <Tooltip.Content side="left" className="max-w-[240px]">
        <Tooltip.Description>{tooltip}</Tooltip.Description>
      </Tooltip.Content>
    </Tooltip>
  );
});

/** PanelUI two-row compact well with in-box header (label/hint/action) and bottom input/addon row. */
export function StackedInputBox({
  label,
  hint,
  headerAction,
  addonEnd,
  compact = false,
  className,
  children,
}: {
  label: string;
  hint?: string;
  headerAction?: React.ReactNode;
  addonEnd: React.ReactNode;
  compact?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const focusChildInput = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea, label")) return;
    const input = event.currentTarget.querySelector("input");
    if (!input) return;
    event.preventDefault();
    input.focus();
  };

  return (
    <Field className="gap-0 w-full min-w-0">
      <Input.Group
        size="sm"
        onMouseDown={focusChildInput}
        className={cn(
          "flex-col items-stretch justify-between h-auto! w-full min-w-0 rounded-lg cursor-text transition-colors",
          compact
            ? "min-h-[42px] px-2.5 py-1 gap-0.5 border-0! shadow-none! bg-background/60 hover:bg-background/80 focus-within:bg-background/95 has-[input:focus-visible]:border-transparent! has-[input:focus-visible]:ring-1! has-[input:focus-visible]:ring-inset! has-[input:focus-visible]:ring-ring/55!"
            : "min-h-[54px] px-2.5 py-1.5 gap-1 border-border/85 bg-background/60 hover:bg-muted/35 has-[input:focus-visible]:ring-1! has-[input:focus-visible]:ring-inset! has-[input:focus-visible]:ring-ring/55!",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-1.5 w-full min-w-0 leading-3.5">
          <Field.Label className="w-auto! min-w-0 overflow-hidden text-micro font-medium text-muted-foreground gap-1 leading-3.5">
            <Label.Text className="shrink-0">{label}</Label.Text>
            {hint && <Label.Hint className="text-micro text-muted-foreground/80 truncate">{hint}</Label.Hint>}
          </Field.Label>
          {headerAction && <div className="shrink-0 flex items-center">{headerAction}</div>}
        </div>
        <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
          {children}
          {addonEnd}
        </div>
      </Input.Group>
    </Field>
  );
}

/**
 * Shared reactive state and leg builder for Propr TP/SL (Entire / Risk-Reward / Partial)
 * used by both ProprOrderSpace and the position TP/SL editor modal.
 */
export function useProprTpSlState(params: {
  enabled: boolean;
  side: ProprOrderSide;
  refPrice: number;
  quantityBase: number;
  priceDecimals: number;
  qtyStep: number;
}) {
  const { enabled, side, refPrice, quantityBase, priceDecimals, qtyStep } = params;

  const [mode, setMode] = useState<ProprTpSlMode>("entire");

  // Entire TP/SL state
  const [tpTriggerInput, setTpTriggerInput] = useState<string>("");
  const [tpOffsetInput, setTpOffsetInput] = useState<string>("");
  const [tpOffsetUnit, setTpOffsetUnit] = useState<OffsetUnit>("percent");
  const [tpAddLimit, setTpAddLimit] = useState<boolean>(false);
  const [tpLimitInput, setTpLimitInput] = useState<string>("");

  const [slTriggerInput, setSlTriggerInput] = useState<string>("");
  const [slOffsetInput, setSlOffsetInput] = useState<string>("");
  const [slOffsetUnit, setSlOffsetUnit] = useState<OffsetUnit>("percent");
  const [slAddLimit, setSlAddLimit] = useState<boolean>(false);
  const [slLimitInput, setSlLimitInput] = useState<string>("");

  // Risk/Reward TP/SL state
  const [rrSlUsdInput, setRrSlUsdInput] = useState<string>("");
  const [rrTpInput, setRrTpInput] = useState<string>("");
  const [rrRewardUnit, setRrRewardUnit] = useState<RrRewardUnit>("usd");

  // Partial TP/SL state (up to 5 each) + inline draft editor
  const [partialTps, setPartialTps] = useState<ExtendedPartialRow[]>([]);
  const [partialSls, setPartialSls] = useState<ExtendedPartialRow[]>([]);
  const [partialDraft, setPartialDraft] = useState<PartialDraftState | null>(null);

  const tpOffsetFocusedRef = useRef(false);
  const slOffsetFocusedRef = useRef(false);
  const partialOffsetFocusedRef = useRef(false);

  const setTpOffsetFocused = useCallback((focused: boolean) => {
    tpOffsetFocusedRef.current = focused;
  }, []);
  const setSlOffsetFocused = useCallback((focused: boolean) => {
    slOffsetFocusedRef.current = focused;
  }, []);
  const setPartialOffsetFocused = useCallback((focused: boolean) => {
    partialOffsetFocusedRef.current = focused;
  }, []);

  const latestEntireRef = useRef({
    tpTriggerInput,
    tpOffsetInput,
    tpOffsetUnit,
    slTriggerInput,
    slOffsetInput,
    slOffsetUnit,
  });
  latestEntireRef.current = {
    tpTriggerInput,
    tpOffsetInput,
    tpOffsetUnit,
    slTriggerInput,
    slOffsetInput,
    slOffsetUnit,
  };

  const prevSyncDepsRef = useRef({ refPrice, side, quantityBase });

  useEffect(() => {
    const prev = prevSyncDepsRef.current;
    const refOrSideChanged = prev.refPrice !== refPrice || prev.side !== side;
    const qtyChanged = prev.quantityBase !== quantityBase;
    prevSyncDepsRef.current = { refPrice, side, quantityBase };
    if (!refOrSideChanged && !qtyChanged) return;

    const cur = latestEntireRef.current;

    const nextTp = syncTriggerOffsetPair({
      kind: "tp",
      side,
      entryPrice: refPrice,
      quantityBase,
      priceDecimals,
      triggerInput: cur.tpTriggerInput,
      offsetInput: cur.tpOffsetInput,
      offsetUnit: cur.tpOffsetUnit,
      offsetFocused: tpOffsetFocusedRef.current,
      refOrSideChanged,
      qtyChanged,
    });
    if (nextTp.triggerInput !== cur.tpTriggerInput) {
      setTpTriggerInput(nextTp.triggerInput);
    }
    if (nextTp.offsetInput !== cur.tpOffsetInput) {
      setTpOffsetInput(nextTp.offsetInput);
    }

    const nextSl = syncTriggerOffsetPair({
      kind: "sl",
      side,
      entryPrice: refPrice,
      quantityBase,
      priceDecimals,
      triggerInput: cur.slTriggerInput,
      offsetInput: cur.slOffsetInput,
      offsetUnit: cur.slOffsetUnit,
      offsetFocused: slOffsetFocusedRef.current,
      refOrSideChanged,
      qtyChanged,
    });
    if (nextSl.triggerInput !== cur.slTriggerInput) {
      setSlTriggerInput(nextSl.triggerInput);
    }
    if (nextSl.offsetInput !== cur.slOffsetInput) {
      setSlOffsetInput(nextSl.offsetInput);
    }

    setPartialDraft((prevDraft) => {
      if (!prevDraft) return prevDraft;
      const synced = syncTriggerOffsetPair({
        kind: prevDraft.kind,
        side,
        entryPrice: refPrice,
        quantityBase,
        priceDecimals,
        triggerInput: prevDraft.triggerPrice,
        offsetInput: prevDraft.offsetValue,
        offsetUnit: prevDraft.offsetUnit,
        offsetFocused: partialOffsetFocusedRef.current,
        refOrSideChanged,
        qtyChanged,
      });
      if (
        synced.triggerInput === prevDraft.triggerPrice &&
        synced.offsetInput === prevDraft.offsetValue
      ) {
        return prevDraft;
      }
      return {
        ...prevDraft,
        triggerPrice: synced.triggerInput,
        offsetValue: synced.offsetInput,
      };
    });
  }, [refPrice, side, quantityBase, priceDecimals]);

  const handleTpTriggerChange = useCallback(
    (val: string) => {
      setTpTriggerInput(val);
      const num = Number(val);
      const offset = triggerToOffset({
        kind: "tp",
        side,
        entryPrice: refPrice,
        triggerPrice: num,
        quantityBase,
        unit: tpOffsetUnit,
      });
      setTpOffsetInput(offset != null && offset > 0 ? offset.toFixed(2) : "");
    },
    [side, refPrice, quantityBase, tpOffsetUnit],
  );

  const handleTpOffsetChange = useCallback(
    (val: string) => {
      setTpOffsetInput(val);
      const num = Number(val);
      const trigger = offsetToTrigger({
        kind: "tp",
        side,
        entryPrice: refPrice,
        offsetValue: num,
        quantityBase,
        unit: tpOffsetUnit,
      });
      setTpTriggerInput(
        trigger != null && trigger > 0 ? trigger.toFixed(priceDecimals) : "",
      );
    },
    [side, refPrice, quantityBase, tpOffsetUnit, priceDecimals],
  );

  const handleSlTriggerChange = useCallback(
    (val: string) => {
      setSlTriggerInput(val);
      const num = Number(val);
      const offset = triggerToOffset({
        kind: "sl",
        side,
        entryPrice: refPrice,
        triggerPrice: num,
        quantityBase,
        unit: slOffsetUnit,
      });
      setSlOffsetInput(offset != null && offset > 0 ? offset.toFixed(2) : "");
    },
    [side, refPrice, quantityBase, slOffsetUnit],
  );

  const handleSlOffsetChange = useCallback(
    (val: string) => {
      setSlOffsetInput(val);
      const num = Number(val);
      const trigger = offsetToTrigger({
        kind: "sl",
        side,
        entryPrice: refPrice,
        offsetValue: num,
        quantityBase,
        unit: slOffsetUnit,
      });
      setSlTriggerInput(
        trigger != null && trigger > 0 ? trigger.toFixed(priceDecimals) : "",
      );
    },
    [side, refPrice, quantityBase, slOffsetUnit, priceDecimals],
  );

  const toggleTpOffsetUnit = useCallback(() => {
    setTpOffsetUnit((prevUnit) => {
      const nextUnit: OffsetUnit = prevUnit === "percent" ? "usd" : "percent";
      const trig = Number(tpTriggerInput);
      if (Number.isFinite(trig) && trig > 0) {
        const off = triggerToOffset({
          kind: "tp",
          side,
          entryPrice: refPrice,
          triggerPrice: trig,
          quantityBase,
          unit: nextUnit,
        });
        setTpOffsetInput(off != null && off > 0 ? off.toFixed(2) : "");
      }
      return nextUnit;
    });
  }, [tpTriggerInput, side, refPrice, quantityBase]);

  const toggleSlOffsetUnit = useCallback(() => {
    setSlOffsetUnit((prevUnit) => {
      const nextUnit: OffsetUnit = prevUnit === "percent" ? "usd" : "percent";
      const trig = Number(slTriggerInput);
      if (Number.isFinite(trig) && trig > 0) {
        const off = triggerToOffset({
          kind: "sl",
          side,
          entryPrice: refPrice,
          triggerPrice: trig,
          quantityBase,
          unit: nextUnit,
        });
        setSlOffsetInput(off != null && off > 0 ? off.toFixed(2) : "");
      }
      return nextUnit;
    });
  }, [slTriggerInput, side, refPrice, quantityBase]);

  const openPartialDraft = useCallback(
    (kind: "tp" | "sl") => {
      const defaultPct = kind === "tp" ? 2 : 1;
      const defaultTrigger =
        refPrice > 0
          ? offsetToTrigger({
              kind,
              side,
              entryPrice: refPrice,
              offsetValue: defaultPct,
              quantityBase,
              unit: "percent",
            })
          : null;
      setPartialDraft({
        kind,
        triggerPrice:
          defaultTrigger != null ? defaultTrigger.toFixed(priceDecimals) : "",
        offsetValue: defaultTrigger != null ? String(defaultPct) : "",
        offsetUnit: "percent",
        sizeValue: "50",
        sizeUnit: "percent",
        limitPrice: "",
      });
    },
    [refPrice, side, quantityBase, priceDecimals],
  );

  const partialDraftComputed = useMemo(() => {
    if (!partialDraft) {
      return {
        qtyBase: 0,
        distancePct: null as number | null,
        estPnl: null as number | null,
      };
    }
    const px = Number(partialDraft.triggerPrice) || 0;
    const rawSz = Number(partialDraft.sizeValue) || 0;
    const qtyBase =
      partialDraft.sizeUnit === "percent"
        ? roundToStep(quantityBase * (Math.min(100, Math.max(0, rawSz)) / 100), qtyStep)
        : roundToStep(rawSz, qtyStep);
    const metrics = computeTpSlEstimatedPnl({
      side,
      entryPrice: refPrice,
      triggerPrice: px,
      quantityBase: qtyBase,
    });
    const distancePct =
      metrics?.distancePct ??
      (refPrice > 0 && px > 0
        ? (((side === "buy" ? px - refPrice : refPrice - px) / refPrice) * 100)
        : null);
    const estPnl = metrics?.estPnl ?? null;
    return { qtyBase, distancePct, estPnl };
  }, [partialDraft, quantityBase, qtyStep, refPrice, side]);

  const savePartialDraft = useCallback(() => {
    if (!partialDraft) return;
    const px = Number(partialDraft.triggerPrice);
    const qty = partialDraftComputed.qtyBase;
    if (!Number.isFinite(px) || px <= 0 || !Number.isFinite(qty) || qty <= 0) {
      return;
    }
    const newRow: ExtendedPartialRow = {
      id: `${partialDraft.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      triggerPrice: px.toFixed(priceDecimals),
      qtyBase: String(qty),
      ...(partialDraft.limitPrice.trim() ? { limitPrice: partialDraft.limitPrice.trim() } : {}),
    };
    if (partialDraft.kind === "tp") {
      setPartialTps((prev) => (prev.length < 5 ? [...prev, newRow] : prev));
    } else {
      setPartialSls((prev) => (prev.length < 5 ? [...prev, newRow] : prev));
    }
    setPartialDraft(null);
  }, [partialDraft, partialDraftComputed.qtyBase, priceDecimals]);

  const rrComputed = useMemo(
    () =>
      computeRiskRewardTriggers({
        side,
        entryPrice: refPrice,
        quantityBase,
        riskUsd: Number(rrSlUsdInput) || 0,
        rewardInput: Number(rrTpInput) || 0,
        rewardUnit: rrRewardUnit,
      }),
    [side, refPrice, quantityBase, rrSlUsdInput, rrTpInput, rrRewardUnit],
  );

  const activeConditionalLegs = useMemo<ProprConditionalLegInput[]>(() => {
    if (!enabled) return [];
    const legs: ProprConditionalLegInput[] = [];

    if (mode === "entire" && quantityBase > 0) {
      const tpPx = Number(tpTriggerInput);
      if (Number.isFinite(tpPx) && tpPx > 0) {
        const tpLim = tpAddLimit ? Number(tpLimitInput) : null;
        legs.push({
          kind: "tp",
          triggerPrice: tpPx,
          limitPrice: tpLim && Number.isFinite(tpLim) && tpLim > 0 ? tpLim : null,
          quantity: quantityBase,
        });
      }
      const slPx = Number(slTriggerInput);
      if (Number.isFinite(slPx) && slPx > 0) {
        const slLim = slAddLimit ? Number(slLimitInput) : null;
        legs.push({
          kind: "sl",
          triggerPrice: slPx,
          limitPrice: slLim && Number.isFinite(slLim) && slLim > 0 ? slLim : null,
          quantity: quantityBase,
        });
      }
    } else if (mode === "risk_reward" && quantityBase > 0) {
      if (rrComputed.tpTrigger && rrComputed.tpTrigger > 0) {
        legs.push({
          kind: "tp",
          triggerPrice: rrComputed.tpTrigger,
          quantity: quantityBase,
        });
      }
      if (rrComputed.slTrigger && rrComputed.slTrigger > 0) {
        legs.push({
          kind: "sl",
          triggerPrice: rrComputed.slTrigger,
          quantity: quantityBase,
        });
      }
    } else if (mode === "partial") {
      for (const row of partialTps) {
        const px = Number(row.triggerPrice);
        const qty = Number(row.qtyBase);
        const lim = row.limitPrice ? Number(row.limitPrice) : null;
        if (Number.isFinite(px) && px > 0 && Number.isFinite(qty) && qty > 0) {
          legs.push({
            kind: "tp",
            triggerPrice: px,
            limitPrice: lim && Number.isFinite(lim) && lim > 0 ? lim : null,
            quantity: qty,
          });
        }
      }
      for (const row of partialSls) {
        const px = Number(row.triggerPrice);
        const qty = Number(row.qtyBase);
        const lim = row.limitPrice ? Number(row.limitPrice) : null;
        if (Number.isFinite(px) && px > 0 && Number.isFinite(qty) && qty > 0) {
          legs.push({
            kind: "sl",
            triggerPrice: px,
            limitPrice: lim && Number.isFinite(lim) && lim > 0 ? lim : null,
            quantity: qty,
          });
        }
      }
    }
    return legs;
  }, [
    enabled,
    mode,
    quantityBase,
    tpTriggerInput,
    tpAddLimit,
    tpLimitInput,
    slTriggerInput,
    slAddLimit,
    slLimitInput,
    rrComputed,
    partialTps,
    partialSls,
  ]);

  /** Hydrates state from an open position's existing Propr conditional orders. */
  const resetFromOrders = useCallback(
    (orders: readonly ProprOrder[], fallbackTp = 0, fallbackSl = 0) => {
      const tpOrders = orders.filter((o) => {
        const t = String(o.type || "").toLowerCase();
        return t === "take_profit_market" || t === "take_profit_limit";
      });
      const slOrders = orders.filter((o) => {
        const t = String(o.type || "").toLowerCase();
        return t === "stop_market" || t === "stop_limit";
      });

      const toRows = (arr: readonly ProprOrder[], prefix: "tp" | "sl"): ExtendedPartialRow[] =>
        arr.slice(0, 5).map((ord, idx) => {
          const trig = toFiniteNumber(ord.triggerPrice ?? ord.price, 0);
          const lim =
            ord.type === "take_profit_limit" || ord.type === "stop_limit"
              ? toFiniteNumber(ord.price, 0)
              : 0;
          const q = toFiniteNumber(ord.quantity, quantityBase);
          return {
            id: `${prefix}-${ord.orderId || idx}`,
            triggerPrice: trig > 0 ? trig.toFixed(priceDecimals) : "",
            qtyBase: String(q > 0 ? q : quantityBase),
            ...(lim > 0 ? { limitPrice: lim.toFixed(priceDecimals) } : {}),
          };
        });

      const nextPartialTps = toRows(tpOrders, "tp");
      const nextPartialSls = toRows(slOrders, "sl");
      setPartialTps(nextPartialTps);
      setPartialSls(nextPartialSls);
      setPartialDraft(null);

      const primaryTp = tpOrders[0];
      const tpTrigNum = primaryTp
        ? toFiniteNumber(primaryTp.triggerPrice ?? primaryTp.price, 0)
        : fallbackTp > 0
          ? fallbackTp
          : 0;
      const tpLimNum =
        primaryTp?.type === "take_profit_limit" ? toFiniteNumber(primaryTp.price, 0) : 0;

      if (tpTrigNum > 0) {
        setTpTriggerInput(tpTrigNum.toFixed(priceDecimals));
        const off = triggerToOffset({
          kind: "tp",
          side,
          entryPrice: refPrice,
          triggerPrice: tpTrigNum,
          quantityBase,
          unit: "percent",
        });
        setTpOffsetUnit("percent");
        setTpOffsetInput(off != null && off > 0 ? off.toFixed(2) : "");
        setTpAddLimit(tpLimNum > 0);
        setTpLimitInput(tpLimNum > 0 ? tpLimNum.toFixed(priceDecimals) : "");
      } else {
        setTpTriggerInput("");
        setTpOffsetInput("");
        setTpAddLimit(false);
        setTpLimitInput("");
      }

      const primarySl = slOrders[0];
      const slTrigNum = primarySl
        ? toFiniteNumber(primarySl.triggerPrice ?? primarySl.price, 0)
        : fallbackSl > 0
          ? fallbackSl
          : 0;
      const slLimNum =
        primarySl?.type === "stop_limit" ? toFiniteNumber(primarySl.price, 0) : 0;

      if (slTrigNum > 0) {
        setSlTriggerInput(slTrigNum.toFixed(priceDecimals));
        const off = triggerToOffset({
          kind: "sl",
          side,
          entryPrice: refPrice,
          triggerPrice: slTrigNum,
          quantityBase,
          unit: "percent",
        });
        setSlOffsetUnit("percent");
        setSlOffsetInput(off != null && off > 0 ? off.toFixed(2) : "");
        setSlAddLimit(slLimNum > 0);
        setSlLimitInput(slLimNum > 0 ? slLimNum.toFixed(priceDecimals) : "");
      } else {
        setSlTriggerInput("");
        setSlOffsetInput("");
        setSlAddLimit(false);
        setSlLimitInput("");
      }

      setRrSlUsdInput("");
      setRrTpInput("");
      setMode(tpOrders.length > 1 || slOrders.length > 1 ? "partial" : "entire");
    },
    [priceDecimals, quantityBase, refPrice, side],
  );

  return {
    mode,
    setMode,
    tpTriggerInput,
    tpOffsetInput,
    tpOffsetUnit,
    tpAddLimit,
    setTpAddLimit,
    tpLimitInput,
    setTpLimitInput,
    slTriggerInput,
    slOffsetInput,
    slOffsetUnit,
    slAddLimit,
    setSlAddLimit,
    slLimitInput,
    setSlLimitInput,
    rrSlUsdInput,
    setRrSlUsdInput,
    rrTpInput,
    setRrTpInput,
    rrRewardUnit,
    setRrRewardUnit,
    partialTps,
    setPartialTps,
    partialSls,
    setPartialSls,
    partialDraft,
    setPartialDraft,
    handleTpTriggerChange,
    handleTpOffsetChange,
    handleSlTriggerChange,
    handleSlOffsetChange,
    toggleTpOffsetUnit,
    toggleSlOffsetUnit,
    openPartialDraft,
    partialDraftComputed,
    savePartialDraft,
    rrComputed,
    activeConditionalLegs,
    resetFromOrders,
    setTpOffsetFocused,
    setSlOffsetFocused,
    setPartialOffsetFocused,
  };
}

export type ProprTpSlState = ReturnType<typeof useProprTpSlState>;

/**
 * Shared 3-tab PanelUI TP/SL editor supporting Entire, Risk/Reward, and Partial positions.
 */
export const ProprTpSlEditor = memo(function ProprTpSlEditor({
  state,
  variant = "order",
  side,
  refPrice,
  quantityBase,
  assetMeta,
  equityUsd = 0,
  markPrice = 0,
  isVi = false,
}: {
  state: ProprTpSlState;
  variant?: "order" | "position";
  side: ProprOrderSide;
  refPrice: number;
  quantityBase: number;
  assetMeta: ProprTpSlAssetMeta;
  equityUsd?: number;
  markPrice?: number;
  isVi?: boolean;
}) {
  const isBuy = side === "buy";
  const dir = isBuy ? 1 : -1;
  const isPos = variant === "position";
  const isCompact = !isPos;
  const numericInputClass = isCompact
    ? "h-5! px-0! font-sans text-body font-semibold tabular-nums tracking-tight text-foreground placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75"
    : "h-5! px-0! font-mono text-xs font-semibold tabular-nums text-foreground placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75";
  const shouldReduceMotion = useReducedMotion();
  const smoothEase: [number, number, number, number] = [0.22, 1, 0.36, 1];

  const entireTpMetrics = useMemo(
    () =>
      computeTpSlEstimatedPnl({
        side,
        entryPrice: refPrice,
        triggerPrice: Number(state.tpTriggerInput),
        quantityBase,
      }),
    [side, refPrice, state.tpTriggerInput, quantityBase],
  );

  const entireSlMetrics = useMemo(
    () =>
      computeTpSlEstimatedPnl({
        side,
        entryPrice: refPrice,
        triggerPrice: Number(state.slTriggerInput),
        quantityBase,
      }),
    [side, refPrice, state.slTriggerInput, quantityBase],
  );

  const activeSlNum = Number(state.slTriggerInput);
  const activeTpNum = Number(state.tpTriggerInput);
  const hasValidSlRisk =
    refPrice > 0 &&
    Number.isFinite(activeSlNum) &&
    activeSlNum > 0 &&
    (refPrice - activeSlNum) * dir > 0;
  const canBreakEven =
    isPos &&
    refPrice > 0 &&
    markPrice > 0 &&
    (markPrice - refPrice) * dir > Math.pow(10, -assetMeta.priceDecimals);

  const entireRrRatio =
    entireSlMetrics &&
    entireTpMetrics &&
    entireSlMetrics.estPnl < 0 &&
    entireTpMetrics.estPnl > 0
      ? entireTpMetrics.estPnl / -entireSlMetrics.estPnl
      : null;

  const applyEquityPreset = (kind: "sl" | "tp", equityPct: number) => {
    if (refPrice <= 0 || quantityBase <= 0 || equityUsd <= 0) return;
    const budgetUsd = (equityUsd * equityPct) / 100;
    const deltaPx = budgetUsd / quantityBase;
    const target = refPrice + (kind === "tp" ? dir : -dir) * deltaPx;
    if (!Number.isFinite(target) || target <= 0) return;
    const formatted = target.toFixed(assetMeta.priceDecimals);
    if (kind === "sl") state.handleSlTriggerChange(formatted);
    else state.handleTpTriggerChange(formatted);
  };

  const applyRMultiplePreset = (multiple: number) => {
    if (!hasValidSlRisk) return;
    const riskDist = (refPrice - activeSlNum) * dir;
    const target = refPrice + dir * riskDist * multiple;
    if (!Number.isFinite(target) || target <= 0) return;
    state.handleTpTriggerChange(target.toFixed(assetMeta.priceDecimals));
  };

  const renderRiskRewardLadder = (
    slPx: number | null,
    tpPx: number | null,
    rr: number | null,
  ) => {
    const validSl = slPx !== null && Number.isFinite(slPx) && slPx > 0 ? slPx : null;
    const validTp = tpPx !== null && Number.isFinite(tpPx) && tpPx > 0 ? tpPx : null;
    if (refPrice <= 0 || (validSl === null && validTp === null)) return null;
    const pts = [refPrice];
    if (validSl !== null) pts.push(validSl);
    if (validTp !== null) pts.push(validTp);
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(max - min, Math.pow(10, -assetMeta.priceDecimals) * 10);
    const pad = span * 0.08;
    const lo = min - pad;
    const hi = max + pad;
    const pct = (v: number) => Math.max(2, Math.min(98, ((v - lo) / (hi - lo)) * 100));
    const entryPct = pct(refPrice);
    const slPct = validSl !== null ? pct(validSl) : null;
    const tpPct = validTp !== null ? pct(validTp) : null;
    const rrRounded = rr !== null && Number.isFinite(rr) ? Math.round(rr * 100) : null;
    return (
      <div className="space-y-1.5 rounded-xl border border-border/60 bg-muted/25 dark:bg-white/[0.02] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2 text-micro">
          <span className="font-sans font-medium text-muted-foreground">
            {isVi ? "Tỷ lệ Rủi ro / Lợi nhuận" : "Risk / Reward"}
          </span>
          {rr !== null && rrRounded !== null ? (
            <Badge
              variant={
                rrRounded >= 200
                  ? "success"
                  : rrRounded >= 100
                    ? "secondary"
                    : "warning"
              }
              size="sm"
              className="h-4.5 px-1.5 font-mono tabular-nums text-micro"
            >
              1:{rr.toFixed(2)}
            </Badge>
          ) : (
            <span className="font-mono text-muted-foreground">—</span>
          )}
        </div>
        <div className="relative flex h-3 items-center" aria-hidden="true">
          <div className="relative h-1.5 w-full rounded-full bg-border/60 overflow-hidden">
            {slPct !== null && (
              <div
                className="absolute inset-y-0 bg-bear/70"
                style={{
                  left: `${Math.min(slPct, entryPct)}%`,
                  width: `${Math.abs(entryPct - slPct)}%`,
                }}
              />
            )}
            {tpPct !== null && (
              <div
                className="absolute inset-y-0 bg-bull/75"
                style={{
                  left: `${Math.min(tpPct, entryPct)}%`,
                  width: `${Math.abs(tpPct - entryPct)}%`,
                }}
              />
            )}
          </div>
          <span
            className="absolute h-3 w-0.5 -translate-x-1/2 rounded-full bg-foreground/80"
            style={{ left: `${entryPct}%` }}
            title="Entry"
          />
          {slPct !== null && (
            <span
              className="absolute size-2.5 -translate-x-1/2 rounded-full border-2 border-card bg-bear"
              style={{ left: `${slPct}%` }}
            />
          )}
          {tpPct !== null && (
            <span
              className="absolute size-2.5 -translate-x-1/2 rounded-full border-2 border-card bg-bull"
              style={{ left: `${tpPct}%` }}
            />
          )}
        </div>
        <div className="flex items-center justify-between gap-2 font-mono text-micro tabular-nums text-muted-foreground">
          {isBuy ? (
            <>
              <span className={cn(validSl !== null && "text-bear/90")}>
                SL {validSl !== null ? formatPrice(validSl, assetMeta.priceDecimals) : "—"}
              </span>
              <span className="text-foreground/75">
                {isVi ? "Vào" : "Entry"} {formatPrice(refPrice, assetMeta.priceDecimals)}
              </span>
              <span className={cn(validTp !== null && "text-bull/90")}>
                TP {validTp !== null ? formatPrice(validTp, assetMeta.priceDecimals) : "—"}
              </span>
            </>
          ) : (
            <>
              <span className={cn(validTp !== null && "text-bull/90")}>
                TP {validTp !== null ? formatPrice(validTp, assetMeta.priceDecimals) : "—"}
              </span>
              <span className="text-foreground/75">
                {isVi ? "Vào" : "Entry"} {formatPrice(refPrice, assetMeta.priceDecimals)}
              </span>
              <span className={cn(validSl !== null && "text-bear/90")}>
                SL {validSl !== null ? formatPrice(validSl, assetMeta.priceDecimals) : "—"}
              </span>
            </>
          )}
        </div>
      </div>
    );
  };
  const [cachedPartialDrafts, setCachedPartialDrafts] = useState<{
    tp: PartialDraftState | null;
    sl: PartialDraftState | null;
  }>({ tp: null, sl: null });

  useEffect(() => {
    if (!state.partialDraft) return;
    const d = state.partialDraft;
    setCachedPartialDrafts((prev) =>
      prev[d.kind] === d ? prev : { ...prev, [d.kind]: d },
    );
  }, [state.partialDraft]);

  const renderPartialEditorCard = (kind: "tp" | "sl") => {
    const draft =
      state.partialDraft?.kind === kind
        ? state.partialDraft
        : cachedPartialDrafts[kind];
    if (!draft) return null;
    const isTp = kind === "tp";

    return (
      <Frame variant="plain" className="mt-0">
        <Frame.Panel
          className={cn(
            "rounded-xl flex flex-col divide-y-0",
            isCompact
              ? "border-0! shadow-none! bg-background/50 p-1.5 gap-1"
              : "border border-border bg-card/85 p-2.5 gap-2",
          )}
        >
          <div className={cn("grid grid-cols-2 min-w-0", isCompact ? "gap-1.5" : "gap-2")}>
            <StackedInputBox
              compact={isCompact}
              label="Trigger"
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder=""
                value={draft.triggerPrice}
                onChange={(e) => {
                  const val = sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2);
                  const num = Number(val);
                  const off = triggerToOffset({
                    kind,
                    side,
                    entryPrice: refPrice,
                    triggerPrice: num,
                    quantityBase,
                    unit: draft.offsetUnit,
                  });
                  state.setPartialDraft((prev) =>
                    prev
                      ? {
                          ...prev,
                          triggerPrice: val,
                          offsetValue: off != null && off > 0 ? off.toFixed(2) : "",
                        }
                      : null,
                  );
                }}
                aria-label={`${isTp ? "Take profit" : "Stop loss"} trigger price`}
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label={isTp ? "Gain" : "Loss"}
              hint="Offset"
              headerAction={
                draft.offsetUnit === "percent" && state.partialDraftComputed.estPnl != null ? (
                  <span
                    className={cn(
                      "text-micro font-semibold tabular-nums leading-none",
                      state.partialDraftComputed.estPnl >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {formatSignedUsd(state.partialDraftComputed.estPnl)}
                  </span>
                ) : draft.offsetUnit === "usd" && state.partialDraftComputed.distancePct != null ? (
                  <span
                    className={cn(
                      "text-micro font-semibold tabular-nums leading-none",
                      state.partialDraftComputed.distancePct >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {`${state.partialDraftComputed.distancePct >= 0 ? "+" : ""}${state.partialDraftComputed.distancePct.toFixed(2)}%`}
                  </span>
                ) : undefined
              }
              addonEnd={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    state.setPartialDraft((prev) => {
                      if (!prev) return null;
                      const nextUnit: OffsetUnit = prev.offsetUnit === "percent" ? "usd" : "percent";
                      const trig = Number(prev.triggerPrice);
                      const nextOff =
                        Number.isFinite(trig) && trig > 0
                          ? triggerToOffset({
                              kind,
                              side,
                              entryPrice: refPrice,
                              triggerPrice: trig,
                              quantityBase,
                              unit: nextUnit,
                            })
                          : null;
                      return {
                        ...prev,
                        offsetUnit: nextUnit,
                        offsetValue: nextOff != null && nextOff > 0 ? nextOff.toFixed(2) : prev.offsetValue,
                      };
                    })
                  }
                  className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                >
                  <span>{draft.offsetUnit === "percent" ? "%" : "$"}</span>
                  <ChevronsUpDownIcon className="size-2.5" />
                </Button>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder=""
                value={draft.offsetValue}
                onFocus={() => state.setPartialOffsetFocused(true)}
                onBlur={() => state.setPartialOffsetFocused(false)}
                onChange={(e) => {
                  const val = sanitizeDecimalInput(e.target.value, 2);
                  const num = Number(val);
                  const trig = offsetToTrigger({
                    kind,
                    side,
                    entryPrice: refPrice,
                    offsetValue: num,
                    quantityBase,
                    unit: draft.offsetUnit,
                  });
                  state.setPartialDraft((prev) =>
                    prev
                      ? {
                          ...prev,
                          offsetValue: val,
                          triggerPrice:
                            trig != null && trig > 0
                              ? trig.toFixed(assetMeta.priceDecimals)
                              : prev.triggerPrice,
                        }
                      : null,
                  );
                }}
                aria-label={`${isTp ? "Gain" : "Loss"} offset`}
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label="Size"
              hint={
                state.partialDraftComputed.qtyBase > 0
                  ? `${state.partialDraftComputed.qtyBase} ${assetMeta.base}`
                  : undefined
              }
              addonEnd={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    state.setPartialDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            sizeUnit: prev.sizeUnit === "percent" ? "base" : "percent",
                          }
                        : null,
                    )
                  }
                  className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                >
                  <span>{draft.sizeUnit === "percent" ? "%" : assetMeta.base}</span>
                  <ChevronsUpDownIcon className="size-2.5" />
                </Button>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder=""
                value={draft.sizeValue}
                onChange={(e) => {
                  const val = sanitizeDecimalInput(
                    e.target.value,
                    draft.sizeUnit === "percent" ? 2 : 6,
                  );
                  state.setPartialDraft((prev) => (prev ? { ...prev, sizeValue: val } : null));
                }}
                aria-label="Partial level size"
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label="Limit"
              hint="(optional)"
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={draft.limitPrice}
                onChange={(e) => {
                  const val = sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2);
                  state.setPartialDraft((prev) => (prev ? { ...prev, limitPrice: val } : null));
                }}
                aria-label="Optional limit price"
                className={numericInputClass}
              />
            </StackedInputBox>
          </div>

          {isCompact ? (
            <div className="flex items-center justify-between gap-2 text-micro px-0.5 tabular-nums">
              <span className="text-muted-foreground">
                Dist:{" "}
                <strong className="font-semibold text-foreground">
                  {state.partialDraftComputed.distancePct != null
                    ? `${state.partialDraftComputed.distancePct >= 0 ? "+" : ""}${state.partialDraftComputed.distancePct.toFixed(2)}%`
                    : "—"}
                </strong>
              </span>
              <span className="text-muted-foreground">
                {isTp ? "Est. PnL:" : "Est. Loss:"}{" "}
                <strong
                  className={cn(
                    "font-semibold",
                    state.partialDraftComputed.estPnl == null
                      ? "text-foreground"
                      : state.partialDraftComputed.estPnl >= 0
                        ? "text-bull"
                        : "text-bear",
                  )}
                >
                  {state.partialDraftComputed.estPnl != null
                    ? formatSignedUsd(state.partialDraftComputed.estPnl)
                    : "—"}
                </strong>
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5 text-micro px-0.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Distance</span>
                <span className="font-mono tabular-nums text-foreground">
                  {state.partialDraftComputed.distancePct != null
                    ? `${state.partialDraftComputed.distancePct >= 0 ? "+" : ""}${state.partialDraftComputed.distancePct.toFixed(2)}%`
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  {isTp ? "Est. profit" : "Est. loss"}
                </span>
                <span
                  className={cn(
                    "font-mono tabular-nums font-medium",
                    state.partialDraftComputed.estPnl == null
                      ? "text-foreground"
                      : state.partialDraftComputed.estPnl >= 0
                        ? "text-bull"
                        : "text-bear",
                  )}
                >
                  {state.partialDraftComputed.estPnl != null
                    ? formatSignedUsd(state.partialDraftComputed.estPnl)
                    : "—"}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size={isCompact ? "xs" : "sm"}
              onClick={() => state.setPartialDraft(null)}
            >
              {isVi ? "Hủy" : "Cancel"}
            </Button>
            <Button
              type="button"
              variant="default"
              size={isCompact ? "xs" : "sm"}
              disabled={
                !draft.triggerPrice ||
                Number(draft.triggerPrice) <= 0 ||
                state.partialDraftComputed.qtyBase <= 0
              }
              onClick={state.savePartialDraft}
              className="bg-bull text-bull-foreground border-bull/50 hover:not-disabled:bg-bull/90 font-semibold"
            >
              {isVi ? "Lưu" : "Save"}
            </Button>
          </div>
        </Frame.Panel>
      </Frame>
    );
  };

  const renderPartialSection = (kind: "tp" | "sl") => {
    const isTp = kind === "tp";
    const rows = isTp ? state.partialTps : state.partialSls;
    const setRows = isTp ? state.setPartialTps : state.setPartialSls;
    const hasRows = rows.length > 0;
    const headCellClass =
"h-7 px-2 first:ps-3! last:pe-3! text-micro font-medium text-foreground/70";
    const dataCellClass = "py-1.5 px-2 first:ps-3! last:pe-3! tabular-nums whitespace-nowrap";

    const isDraftOpen = state.partialDraft?.kind === kind;

    if (isCompact) {
      return (
        <div className="flex flex-col gap-1 w-full min-w-0">
          {/* Persistent single-row header */}
          <div className="flex items-center justify-between gap-2 px-2 h-7 rounded-lg bg-background/45">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={cn("text-micro font-semibold", isTp ? "text-bull" : "text-bear")}>
                {isTp ? "Take Profit" : "Stop Loss"}
              </span>
              <span className="text-micro font-sans tabular-nums text-muted-foreground">
                ({rows.length}/5)
              </span>
            </div>
            <div
              className={cn(
                "transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                isDraftOpen ? "opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100",
              )}
              aria-hidden={isDraftOpen || undefined}
            >
              <Button
                type="button"
                variant="ghost"
                size="xs"
                tabIndex={isDraftOpen ? -1 : undefined}
                disabled={rows.length >= 5}
                onClick={() => state.openPartialDraft(kind)}
                className="h-5.5 px-2 gap-1 text-micro font-semibold text-foreground backdrop-blur-none hover:bg-muted/60 transition-colors"
              >
                <PlusIcon className="size-3" />
                <span>{isTp ? "Add TP" : "Add SL"}</span>
              </Button>
            </div>
          </div>

          <CollapsibleContent open={hasRows} keepMountedAfterOpen fast>
            <Table
              density="compact"
              containerClassName={cn(
                "w-full overflow-x-auto rounded-lg bg-background/40",
                rows.length > 2 && "max-h-[108px] overflow-y-auto scrollbar-thin",
              )}
            >
                  <Table.Header>
                    <Table.Row className="bg-muted/35 border-b-0 hover:bg-muted/35">
                      <Table.Head className={headCellClass}>Trigger</Table.Head>
                      <Table.Head align="end" className={headCellClass}>
                        Δ%
                      </Table.Head>
                      <Table.Head align="end" className={headCellClass}>
                        Qty {assetMeta.base}
                      </Table.Head>
                      <Table.Head align="end" className={headCellClass}>
                        Size
                      </Table.Head>
                      <Table.Head align="end" className={cn(headCellClass, "pe-1.5!")}>
                        {isTp ? "Est. PnL" : "Est. Loss"}
                      </Table.Head>
                      <Table.Head className="h-7 w-7 ps-0! last:pe-2.5!" aria-label="Actions" />
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    <AnimatePresence initial={false}>
                      {rows.map((row) => {
                        const px = Number(row.triggerPrice) || 0;
                        const qty = Number(row.qtyBase) || 0;
                        const deltaPct =
                          refPrice > 0 && px > 0
                            ? (((isBuy ? px - refPrice : refPrice - px) / refPrice) * 100)
                            : 0;
                        const sizeUsd = px * qty;
                        const estPnl =
                          refPrice > 0 && px > 0 && qty > 0
                            ? (isBuy ? px - refPrice : refPrice - px) * qty
                            : 0;
                        return (
                          <Table.Row
                            key={row.id}
                            render={
                              <motion.tr
                                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -8 }}
                                transition={{
                                  duration: shouldReduceMotion ? 0 : 0.16,
                                  ease: smoothEase,
                                }}
                              />
                            }
                            className="text-micro font-sans tabular-nums border-border/40"
                          >
                            <Table.Cell className={dataCellClass}>
                              <div className="flex flex-col leading-tight">
                                <span>${row.triggerPrice}</span>
                                {row.limitPrice ? (
                                  <span className="text-micro text-muted-foreground">
                                    Lim ${row.limitPrice}
                                  </span>
                                ) : null}
                              </div>
                            </Table.Cell>
                            <Table.Cell align="end" className={cn(dataCellClass, "text-muted-foreground")}>
                              {refPrice > 0 ? `${deltaPct >= 0 ? "+" : ""}${deltaPct.toFixed(1)}%` : "—"}
                            </Table.Cell>
                            <Table.Cell align="end" className={dataCellClass}>
                              {row.qtyBase}
                            </Table.Cell>
                            <Table.Cell align="end" className={cn(dataCellClass, "text-muted-foreground")}>
                              ${sizeUsd.toFixed(0)}
                            </Table.Cell>
                            <Table.Cell
                              align="end"
                              className={cn(
                                dataCellClass,
                                "pe-1.5!",
                                isTp ? "text-bull" : "text-bear",
                              )}
                            >
                              {estPnl !== 0 ? formatSignedUsd(estPnl, 1) : "—"}
                            </Table.Cell>
                            <Table.Cell className="py-1 ps-0! last:pe-2! text-end">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                                aria-label={isTp ? "Remove take profit level" : "Remove stop loss level"}
                                className="size-6 text-muted-foreground hover:text-bear"
                              >
                                <Trash2Icon className="size-3" />
                              </Button>
                            </Table.Cell>
                          </Table.Row>
                        );
                      })}
                    </AnimatePresence>
                  </Table.Body>
                </Table>
          </CollapsibleContent>

          <CollapsibleContent open={isDraftOpen} keepMountedAfterOpen fast innerClassName="pt-1 pb-0.5">
            {renderPartialEditorCard(kind)}
          </CollapsibleContent>
        </div>
      );
    }

    const showTable = hasRows || !(isCompact && isDraftOpen);

    return (
      <div className={cn("flex flex-col w-full min-w-0", isCompact ? "gap-1.5" : "gap-2")}>
        <span className={cn("text-micro font-semibold", isTp ? "text-bull" : "text-bear")}>
          {isTp ? "Take Profit" : "Stop Loss"}
        </span>
        {showTable && (
          <Table
            density="compact"
            containerClassName="w-full overflow-x-auto rounded-lg border border-border/75 bg-muted/20"
          >
            <Table.Header>
              <Table.Row className="bg-muted/35 border-b-0 hover:bg-muted/35">
                <Table.Head className={headCellClass}>Trigger</Table.Head>
                <Table.Head align="end" className={headCellClass}>
                  Δ%
                </Table.Head>
                <Table.Head align="end" className={headCellClass}>
                  Qty {assetMeta.base}
                </Table.Head>
                <Table.Head align="end" className={headCellClass}>
                  Size
                </Table.Head>
                <Table.Head
                  align="end"
                  className={cn(headCellClass, hasRows && "pe-1.5!")}
                >
                  {isTp ? "Est. PnL" : "Est. Loss"}
                </Table.Head>
                {hasRows && <Table.Head className="h-7 w-7 ps-0! last:pe-2.5!" aria-label="Actions" />}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {!hasRows ? (
                <Table.Row className="hover:bg-transparent">
                  <Table.Cell
                    colSpan={5}
                    className={cn(
                      "px-3! text-center text-micro text-muted-foreground",
                      isCompact ? "py-2" : "py-3.5",
                    )}
                  >
                    {isTp ? "No take profit levels yet" : "No stop loss levels yet"}
                  </Table.Cell>
                </Table.Row>
              ) : (
                rows.map((row) => {
                  const px = Number(row.triggerPrice) || 0;
                  const qty = Number(row.qtyBase) || 0;
                  const deltaPct =
                    refPrice > 0 && px > 0
                      ? (((isBuy ? px - refPrice : refPrice - px) / refPrice) * 100)
                      : 0;
                  const sizeUsd = px * qty;
                  const estPnl =
                    refPrice > 0 && px > 0 && qty > 0
                      ? (isBuy ? px - refPrice : refPrice - px) * qty
                      : 0;
                  return (
                    <Table.Row
                      key={row.id}
                      render={
                        <motion.tr
                          initial={shouldReduceMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.16,
                            ease: smoothEase,
                          }}
                        />
                      }
                      className="text-micro font-sans tabular-nums border-border/60"
                    >
                      <Table.Cell className={dataCellClass}>
                        <div className="flex flex-col leading-tight">
                          <span>${row.triggerPrice}</span>
                          {row.limitPrice ? (
                            <span className="text-micro text-muted-foreground">
                              Lim ${row.limitPrice}
                            </span>
                          ) : null}
                        </div>
                      </Table.Cell>
                      <Table.Cell align="end" className={cn(dataCellClass, "text-muted-foreground")}>
                        {refPrice > 0 ? `${deltaPct >= 0 ? "+" : ""}${deltaPct.toFixed(1)}%` : "—"}
                      </Table.Cell>
                      <Table.Cell align="end" className={dataCellClass}>
                        {row.qtyBase}
                      </Table.Cell>
                      <Table.Cell align="end" className={cn(dataCellClass, "text-muted-foreground")}>
                        ${sizeUsd.toFixed(0)}
                      </Table.Cell>
                      <Table.Cell
                        align="end"
                        className={cn(
                          dataCellClass,
                          "pe-1.5!",
                          isTp ? "text-bull" : "text-bear",
                        )}
                      >
                        {estPnl !== 0 ? formatSignedUsd(estPnl, 1) : "—"}
                      </Table.Cell>
                      <Table.Cell className="py-1.5 ps-0! last:pe-2.5! text-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                          aria-label={isTp ? "Remove take profit level" : "Remove stop loss level"}
                          className="size-6 text-muted-foreground hover:text-bear"
                        >
                          <Trash2Icon className="size-3" />
                        </Button>
                      </Table.Cell>
                    </Table.Row>
                  );
                })
              )}
            </Table.Body>
          </Table>
        )}

        <div className="relative w-full min-w-0 min-h-8">
          <motion.div
            initial={false}
            animate={{ opacity: state.partialDraft?.kind === kind ? 0 : 1 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.14, ease: smoothEase }}
            className={cn(
              "absolute inset-x-0 top-0 w-full",
              state.partialDraft?.kind === kind && "pointer-events-none select-none",
            )}
            aria-hidden={state.partialDraft?.kind === kind}
          >
            <Button
              type="button"
              variant="secondary"
              size="sm"
              fullWidth
              tabIndex={state.partialDraft?.kind === kind ? -1 : undefined}
              disabled={rows.length >= 5}
              onClick={() => state.openPartialDraft(kind)}
              className="h-8 border-dashed border-border bg-muted/40 hover:not-disabled:bg-muted/60 transition-colors duration-150 text-foreground text-xs font-medium"
            >
              <PlusIcon className="size-3.5" />
              <span>{isTp ? "Add take profit" : "Add stop loss"}</span>
              <span className="text-foreground/65 font-mono">({rows.length}/5)</span>
            </Button>
          </motion.div>

          <CollapsibleContent open={state.partialDraft?.kind === kind} keepMountedAfterOpen fast className="relative z-10">
            {renderPartialEditorCard(kind)}
          </CollapsibleContent>
        </div>
      </div>
    );
  };

  const tabContentClass = cn(
    "flex flex-col focus-visible:ring-0! focus-visible:ring-offset-0! outline-none!",
    "duration-[180ms]! ease-[cubic-bezier(0.22,1,0.36,1)]!",
    "data-[activation-direction=right]:data-starting-style:translate-x-2! data-[activation-direction=left]:data-starting-style:-translate-x-2!",
    isCompact ? "gap-1.5" : "gap-2.5",
  );

  return (
    <Tabs
      variant="segmented"
      value={state.mode}
      onValueChange={(v) => state.setMode(v as ProprTpSlMode)}
      className={cn("w-full min-w-0", isCompact ? "gap-1.5" : "gap-3")}
    >
      <Tabs.List
        className={cn(
          "grid w-full grid-cols-3 overflow-x-visible! [mask-image:none]!",
          isCompact
            ? "gap-0.5 p-0.5 rounded-lg border-0! shadow-none! bg-muted/45 [&_[data-slot=tabs-indicator]]:bg-foreground! [&_[data-slot=tabs-indicator]]:ring-0! [&_[data-slot=tabs-indicator]]:duration-[180ms]! [&_[data-slot=tabs-indicator]]:ease-[cubic-bezier(0.22,1,0.36,1)]!"
            : "rounded-xl",
        )}
      >
        <Tabs.Trigger
          value="entire"
          className={cn(
            "w-full min-w-0 px-2 truncate transition-colors duration-150",
            isCompact
              ? "h-6 text-micro font-semibold rounded-md text-foreground/70 hover:text-foreground data-active:text-background!"
              : "h-7 rounded-lg font-sans text-caption font-medium",
          )}
        >
          {isPos ? (isVi ? "Toàn bộ" : "Entire") : "Entire"}
        </Tabs.Trigger>
        <Tabs.Trigger
          value="risk_reward"
          className={cn(
            "w-full min-w-0 px-2 truncate transition-colors duration-150",
            isCompact
              ? "h-6 text-micro font-semibold rounded-md text-foreground/70 hover:text-foreground data-active:text-background!"
              : "h-7 rounded-lg font-sans text-caption font-medium",
          )}
        >
          Risk/Reward
        </Tabs.Trigger>
        <Tabs.Trigger
          value="partial"
          className={cn(
            "w-full min-w-0 px-2 truncate transition-colors duration-150",
            isCompact
              ? "h-6 text-micro font-semibold rounded-md text-foreground/70 hover:text-foreground data-active:text-background!"
              : "h-7 rounded-lg font-sans text-caption font-medium",
          )}
        >
          {isPos ? (isVi ? "Từng phần" : "Partial") : "Partial"}
        </Tabs.Trigger>
      </Tabs.List>

      {/* Tab 1: Entire / Entire Position */}
      <Tabs.Content
        keepMounted
        value="entire"
        className={tabContentClass}
      >
        <div className="flex flex-col">
          <div className={cn("flex items-center justify-between gap-2", isCompact ? "mb-1" : "mb-1.5")}>
            <span className="text-micro font-semibold text-bull">Take Profit</span>
            <div className="inline-flex items-center gap-1.5">
              {state.tpTriggerInput && (
                <button
                  type="button"
                  onClick={() => state.handleTpTriggerChange("")}
                  aria-label="Clear Take Profit"
                  className="rounded-sm text-muted-foreground hover:text-foreground cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <XIcon className="size-3" />
                </button>
              )}
              {!state.tpAddLimit && (
                <button
                  type="button"
                  onClick={() => state.setTpAddLimit(true)}
                  className="rounded-sm text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  + Limit
                </button>
              )}
            </div>
          </div>
          <div className={cn("grid grid-cols-2 min-w-0", isCompact ? "gap-1.5" : "gap-2")}>
            <StackedInputBox
              compact={isCompact}
              label="Trigger"
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.tpTriggerInput}
                onChange={(e) =>
                  state.handleTpTriggerChange(
                    sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2),
                  )
                }
                aria-label="Take profit trigger price"
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label="Gain"
              hint="Offset"
              headerAction={
                entireTpMetrics ? (
                  <span
                    data-slot="tp-est-pnl"
                    className={cn(
                      "text-micro font-semibold tabular-nums leading-none",
                      entireTpMetrics.estPnl >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {state.tpOffsetUnit === "percent"
                      ? formatSignedUsd(entireTpMetrics.estPnl)
                      : `${entireTpMetrics.distancePct >= 0 ? "+" : ""}${entireTpMetrics.distancePct.toFixed(2)}%`}
                  </span>
                ) : undefined
              }
              addonEnd={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={state.toggleTpOffsetUnit}
                  className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                  title="Toggle % / $"
                >
                  <span>{state.tpOffsetUnit === "percent" ? "%" : "$"}</span>
                  <ChevronsUpDownIcon className="size-2.5" />
                </Button>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.tpOffsetInput}
                onFocus={() => state.setTpOffsetFocused(true)}
                onBlur={() => state.setTpOffsetFocused(false)}
                onChange={(e) => state.handleTpOffsetChange(sanitizeDecimalInput(e.target.value, 2))}
                aria-label="Take profit offset"
                className={numericInputClass}
              />
            </StackedInputBox>
          </div>
          <CollapsibleContent open={state.tpAddLimit} keepMountedAfterOpen fast innerClassName="pt-1.5 pb-0.5">
            <StackedInputBox
              compact={isCompact}
              label="Limit"
              hint="(optional)"
              headerAction={
                <button
                  type="button"
                  onClick={() => {
                    state.setTpAddLimit(false);
                    state.setTpLimitInput("");
                  }}
                  className="rounded-sm text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Remove
                </button>
              }
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.tpLimitInput}
                onChange={(e) =>
                  state.setTpLimitInput(
                    sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2),
                  )
                }
                aria-label="Take profit limit price"
                className={numericInputClass}
              />
            </StackedInputBox>
          </CollapsibleContent>
          {isPos && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {hasValidSlRisk
                ? [1, 2, 3].map((r) => {
                    const matches =
                      entireRrRatio !== null && Math.abs(entireRrRatio - r) < 0.03;
                    return (
                      <Button
                        key={`propr-tp-${r}r`}
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => applyRMultiplePreset(r)}
                        className={cn(
                          "h-6 rounded-md px-2 font-mono text-micro tabular-nums",
                          matches
                            ? "border-bull/50 bg-bull/12 text-bull font-semibold"
                            : "text-muted-foreground hover:text-bull hover:border-bull/40",
                        )}
                      >
                        {r}R
                      </Button>
                    );
                  })
                : [1, 2, 3].map((pct) => (
                    <Button
                      key={`propr-tp-${pct}p`}
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={refPrice <= 0 || quantityBase <= 0 || equityUsd <= 0}
                      onClick={() => applyEquityPreset("tp", pct)}
                      className="h-6 rounded-md px-2 font-mono text-micro tabular-nums text-muted-foreground hover:text-bull hover:border-bull/40"
                    >
                      +{pct}%
                    </Button>
                  ))}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <div className={cn("flex items-center justify-between gap-2", isCompact ? "mb-1" : "mb-1.5")}>
            <span className="text-micro font-semibold text-bear">Stop Loss</span>
            <div className="inline-flex items-center gap-1.5">
              {state.slTriggerInput && (
                <button
                  type="button"
                  onClick={() => state.handleSlTriggerChange("")}
                  aria-label="Clear Stop Loss"
                  className="rounded-sm text-muted-foreground hover:text-foreground cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <XIcon className="size-3" />
                </button>
              )}
              {!state.slAddLimit && (
                <button
                  type="button"
                  onClick={() => state.setSlAddLimit(true)}
                  className="rounded-sm text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  + Limit
                </button>
              )}
            </div>
          </div>
          <div className={cn("grid grid-cols-2 min-w-0", isCompact ? "gap-1.5" : "gap-2")}>
            <StackedInputBox
              compact={isCompact}
              label="Trigger"
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.slTriggerInput}
                onChange={(e) =>
                  state.handleSlTriggerChange(
                    sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2),
                  )
                }
                aria-label="Stop loss trigger price"
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label="Loss"
              hint="Offset"
              headerAction={
                entireSlMetrics ? (
                  <span
                    data-slot="sl-est-pnl"
                    className={cn(
                      "text-micro font-semibold tabular-nums leading-none",
                      entireSlMetrics.estPnl > 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {state.slOffsetUnit === "percent"
                      ? formatSignedUsd(entireSlMetrics.estPnl)
                      : `${entireSlMetrics.distancePct >= 0 ? "+" : ""}${entireSlMetrics.distancePct.toFixed(2)}%`}
                  </span>
                ) : undefined
              }
              addonEnd={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={state.toggleSlOffsetUnit}
                  className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                  title="Toggle % / $"
                >
                  <span>{state.slOffsetUnit === "percent" ? "%" : "$"}</span>
                  <ChevronsUpDownIcon className="size-2.5" />
                </Button>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.slOffsetInput}
                onFocus={() => state.setSlOffsetFocused(true)}
                onBlur={() => state.setSlOffsetFocused(false)}
                onChange={(e) => state.handleSlOffsetChange(sanitizeDecimalInput(e.target.value, 2))}
                aria-label="Stop loss offset"
                className={numericInputClass}
              />
            </StackedInputBox>
          </div>
          <CollapsibleContent open={state.slAddLimit} keepMountedAfterOpen fast innerClassName="pt-1.5 pb-0.5">
            <StackedInputBox
              compact={isCompact}
              label="Limit"
              hint="(optional)"
              headerAction={
                <button
                  type="button"
                  onClick={() => {
                    state.setSlAddLimit(false);
                    state.setSlLimitInput("");
                  }}
                  className="rounded-sm text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Remove
                </button>
              }
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.slLimitInput}
                onChange={(e) =>
                  state.setSlLimitInput(
                    sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2),
                  )
                }
                aria-label="Stop loss limit price"
                className={numericInputClass}
              />
            </StackedInputBox>
          </CollapsibleContent>
          {isPos && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={!canBreakEven}
                onClick={() =>
                  state.handleSlTriggerChange(refPrice.toFixed(assetMeta.priceDecimals))
                }
                title={
                  canBreakEven
                    ? isVi
                      ? "Dời SL về hòa vốn"
                      : "Move SL to break-even"
                    : isVi
                      ? "Chỉ khả dụng khi lệnh đang có lãi"
                      : "Available when trade is in profit"
                }
                className="h-6 rounded-md px-2 font-mono text-micro text-muted-foreground hover:text-foreground"
              >
                BE
              </Button>
              {[0.5, 1, 2].map((pct) => {
                const matches =
                  equityUsd > 0 &&
                  entireSlMetrics !== null &&
                  entireSlMetrics.estPnl < 0 &&
                  Math.abs(((-entireSlMetrics.estPnl / equityUsd) * 100) - pct) < 0.04;
                return (
                  <Button
                    key={`propr-sl-${pct}`}
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={refPrice <= 0 || quantityBase <= 0 || equityUsd <= 0}
                    onClick={() => applyEquityPreset("sl", pct)}
                    className={cn(
                      "h-6 rounded-md px-2 font-mono text-micro tabular-nums",
                      matches
                        ? "border-bear/50 bg-bear/12 text-bear font-semibold"
                        : "text-muted-foreground hover:text-bear hover:border-bear/40",
                    )}
                  >
                    -{pct}%
                  </Button>
                );
              })}
            </div>
          )}
        </div>
        {isPos &&
          renderRiskRewardLadder(
            Number.isFinite(activeSlNum) && activeSlNum > 0 ? activeSlNum : null,
            Number.isFinite(activeTpNum) && activeTpNum > 0 ? activeTpNum : null,
            entireRrRatio,
          )}
      </Tabs.Content>

      {/* Tab 2: Risk/Reward */}
      <Tabs.Content
        keepMounted
        value="risk_reward"
        className={tabContentClass}
      >
        {quantityBase <= 0 && (
          <p className="text-micro font-medium text-warn">
            {isVi ? "Hãy nhập khối lượng lệnh trước" : "Set a trade quantity first"}
          </p>
        )}
        <div className={cn("grid grid-cols-2", isCompact ? "gap-1.5" : "gap-2")}>
          <StackedInputBox
            compact={isCompact}
            label="Stop Loss"
            addonEnd={
              <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                {assetMeta.quote}
              </span>
            }
          >
            <Input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={state.rrSlUsdInput}
              onChange={(e) => state.setRrSlUsdInput(sanitizeDecimalInput(e.target.value, 2))}
              aria-label="Stop loss risk USDC"
              className={cn(numericInputClass, "text-right")}
            />
          </StackedInputBox>

          <StackedInputBox
            compact={isCompact}
            label="Take Profit"
            addonEnd={
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => state.setRrRewardUnit((u) => (u === "usd" ? "rr" : "usd"))}
                className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                title="Toggle USDC / R:R"
              >
                <span>{state.rrRewardUnit === "usd" ? assetMeta.quote : "R"}</span>
                <ChevronsUpDownIcon className="size-2.5" />
              </Button>
            }
          >
            <Input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={state.rrTpInput}
              onChange={(e) => state.setRrTpInput(sanitizeDecimalInput(e.target.value, 2))}
              aria-label="Take profit reward"
              className={cn(numericInputClass, "text-right")}
            />
          </StackedInputBox>
        </div>

        <div className={cn("grid grid-cols-2 gap-x-3 text-micro pt-0.5", isCompact ? "gap-y-1" : "gap-y-1.5")}>
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground">TP Trig</span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {state.rrComputed.tpTrigger
                ? formatPrice(state.rrComputed.tpTrigger, assetMeta.priceDecimals)
                : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground">TP PnL</span>
            <span className="font-mono font-semibold tabular-nums text-bull">
              {state.rrComputed.tpGainUsd ? `+${formatUsd(state.rrComputed.tpGainUsd)}` : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground">SL Trig</span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {state.rrComputed.slTrigger
                ? formatPrice(state.rrComputed.slTrigger, assetMeta.priceDecimals)
                : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground">SL Loss</span>
            <span className="font-mono font-semibold tabular-nums text-bear">
              {state.rrComputed.slLossUsd ? `-${formatUsd(state.rrComputed.slLossUsd)}` : "—"}
            </span>
          </div>
        </div>
        {isPos &&
          renderRiskRewardLadder(
            state.rrComputed.slTrigger ?? null,
            state.rrComputed.tpTrigger ?? null,
            state.rrComputed.slLossUsd != null &&
              state.rrComputed.tpGainUsd != null &&
              state.rrComputed.slLossUsd > 0 &&
              state.rrComputed.tpGainUsd > 0
              ? state.rrComputed.tpGainUsd / state.rrComputed.slLossUsd
              : null,
          )}
      </Tabs.Content>

      {/* Tab 3: Partial / Partial Position */}
      <Tabs.Content
        keepMounted
        value="partial"
        className={tabContentClass}
      >
        {renderPartialSection("tp")}
        {renderPartialSection("sl")}
      </Tabs.Content>
    </Tabs>
  );
});
