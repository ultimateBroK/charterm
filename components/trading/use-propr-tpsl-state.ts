"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ProprConditionalLegInput, ProprTpSlMode } from "@/lib/propr/order-builder";
import type { ProprOrder, ProprOrderSide } from "@/lib/propr/types";
import { toFiniteNumber } from "@/lib/propr/metrics";
import {
  computeRiskRewardTriggers,
  computeTpSlEstimatedPnl,
  offsetToTrigger,
  roundToStep,
  syncTriggerOffsetPair,
  triggerToOffset,
  type OffsetUnit,
  type PartialTpSlRow,
  type RrRewardUnit,
} from "@/components/shell/context-rail/propr-order-math";

type PartialSizeUnit = "percent" | "base";

export interface PartialDraftState {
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
