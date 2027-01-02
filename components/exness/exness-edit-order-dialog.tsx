"use client";

import { useId, useMemo, useState } from "react";
import { PencilIcon, XIcon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Tabs } from "@/components/panelui/tabs";
import { DirectionBadge } from "@/components/trading/trading-atoms";
import { useExness } from "@/lib/exness/use-exness";
import { deskToast } from "@/lib/ui/toaster";
import {
  fmtExnessMoney,
  fmtExnessPrice,
  type ExnessInstrumentConditions,
} from "@/lib/exness/types";
import type { Mt5PendingOrder } from "@/lib/mt5/types";
import { cn } from "@/lib/utils";
import { decimalPlaces, exnessNotional, exnessPnl, numOr } from "./exness-calc";

type ProtectionMode = "price" | "points";

function inferOrderDigits(
  order: Mt5PendingOrder,
  cond: ExnessInstrumentConditions | undefined,
): number {
  if (cond && Number.isFinite(cond.pointDigits) && cond.pointDigits >= 0) {
    return cond.pointDigits;
  }
  const priceDigits = decimalPlaces(String(order.price));
  return Math.max(2, Math.min(6, priceDigits || 3));
}

function fmtEditablePrice(val: number | undefined, digits: number): string {
  if (val === undefined || !Number.isFinite(val) || val <= 0) return "";
  return val.toFixed(Math.max(0, Math.min(8, digits)));
}

export function EditExnessOrderDialog({
  order,
  isVi,
  compact = false,
}: {
  order: Mt5PendingOrder;
  isVi: boolean;
  compact?: boolean;
}) {
  const exn = useExness();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ProtectionMode>("price");
  const [draft, setDraft] = useState({ price: "", sl: "", tp: "" });
  const [error, setError] = useState("");

  const snap = exn?.snapshot;
  const inst = order.symbol.toUpperCase();
  const cond =
    snap?.positionConditions?.[inst] ??
    (snap?.conditions?.instrument?.toUpperCase() === inst
      ? snap.conditions
      : undefined);
  const digits = inferOrderDigits(order, cond);
  const pointSize = 10 ** -Math.max(0, digits);
  const currency = snap?.account?.currency || "USD";
  const equity = numOr(snap?.accountState?.equity, 0);
  const isBuy = order.side === "BUY";
  const isStop = order.orderType === "stop_market" || order.orderType === "stop_limit";
  const dir = isBuy ? 1 : -1;

  const crossTicks = useMemo(
    () => ({ ...(snap?.ticks ?? {}), ...(exn?.liveTicks ?? {}) }),
    [snap?.ticks, exn?.liveTicks],
  );
  const liveTick =
    crossTicks[inst] ??
    (exn?.liveTick?.instrument?.toUpperCase() === inst ? exn.liveTick : null) ??
    (snap?.tick?.instrument?.toUpperCase() === inst ? snap.tick : null);

  const marketEntry = liveTick ? (isBuy ? liveTick.ask : liveTick.bid) : 0;
  const parsedPrice = draft.price.trim() ? numOr(draft.price, NaN) : NaN;

  const draftToPrice = (raw: string, kind: "sl" | "tp"): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const val = numOr(trimmed, NaN);
    if (!Number.isFinite(val) || val <= 0) return NaN;
    if (mode === "price") return val;
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return NaN;
    const sign = kind === "tp" ? dir : -dir;
    const next = parsedPrice + sign * val * pointSize;
    return next > 0 ? next : NaN;
  };

  const priceToDraft = (target: number | null, nextMode: ProtectionMode): string => {
    if (target === null || !Number.isFinite(target) || target <= 0) return "";
    if (nextMode === "price") return fmtEditablePrice(target, digits);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return "";
    return String(Math.round(Math.abs(target - parsedPrice) / pointSize));
  };

  const slPrice = draftToPrice(draft.sl, "sl");
  const tpPrice = draftToPrice(draft.tp, "tp");

  const validPrice = Number.isFinite(parsedPrice) && parsedPrice > 0;
  const priceIssue =
    !validPrice ||
    (marketEntry > 0 && (marketEntry - parsedPrice) * dir * (isStop ? -1 : 1) <= 0);
  const slIssue =
    draft.sl.trim() !== "" &&
    (slPrice === null ||
      !Number.isFinite(slPrice) ||
      slPrice <= 0 ||
      (validPrice && (parsedPrice - slPrice) * dir <= 0));
  const tpIssue =
    draft.tp.trim() !== "" &&
    (tpPrice === null ||
      !Number.isFinite(tpPrice) ||
      tpPrice <= 0 ||
      (validPrice && (tpPrice - parsedPrice) * dir <= 0));

  const clearingExistingSl = Boolean(order.sl && order.sl > 0 && !draft.sl.trim());
  const clearingExistingTp = Boolean(order.tp && order.tp > 0 && !draft.tp.trim());
  const hasMarketClosed = Boolean(cond && cond.tradeMode !== "enabled");

  const priceChanged =
    validPrice && Math.abs(parsedPrice - order.price) > pointSize * 0.25;
  const slChanged =
    slPrice !== null &&
    Number.isFinite(slPrice) &&
    slPrice > 0 &&
    (!order.sl || Math.abs(slPrice - order.sl) > pointSize * 0.25);
  const tpChanged =
    tpPrice !== null &&
    Number.isFinite(tpPrice) &&
    tpPrice > 0 &&
    (!order.tp || Math.abs(tpPrice - order.tp) > pointSize * 0.25);
  const hasChanges = priceChanged || slChanged || tpChanged;

  const orderValue = validPrice
    ? exnessNotional(cond, parsedPrice, order.volume, currency, crossTicks)
    : null;
  const estSlPnl =
    validPrice && slPrice !== null && Number.isFinite(slPrice) && !slIssue
      ? exnessPnl(cond, parsedPrice, slPrice, order.volume, isBuy ? "buy" : "sell", currency, crossTicks)
      : null;
  const estTpPnl =
    validPrice && tpPrice !== null && Number.isFinite(tpPrice) && !tpIssue
      ? exnessPnl(cond, parsedPrice, tpPrice, order.volume, isBuy ? "buy" : "sell", currency, crossTicks)
      : null;
  const rrRatio =
    estSlPnl !== null && estTpPnl !== null && estSlPnl < 0 && estTpPnl > 0
      ? estTpPnl / -estSlPnl
      : null;

  const spreadPts =
    liveTick && liveTick.spread >= 0 ? Math.round(liveTick.spread / pointSize) : null;

  const priceHint =
    marketEntry > 0
      ? isStop
        ? isBuy
          ? `> ${fmtExnessPrice(marketEntry, digits)}`
          : `< ${fmtExnessPrice(marketEntry, digits)}`
        : isBuy
          ? `< ${fmtExnessPrice(marketEntry, digits)}`
          : `> ${fmtExnessPrice(marketEntry, digits)}`
      : null;

  const slHint = validPrice
    ? isBuy
      ? `< ${fmtExnessPrice(parsedPrice, digits)}`
      : `> ${fmtExnessPrice(parsedPrice, digits)}`
    : null;
  const tpHint = validPrice
    ? isBuy
      ? `> ${fmtExnessPrice(parsedPrice, digits)}`
      : `< ${fmtExnessPrice(parsedPrice, digits)}`
    : null;

  const switchMode = (nextMode: ProtectionMode) => {
    if (nextMode === mode) return;
    if (
      (draft.sl.trim() && (slPrice === null || !Number.isFinite(slPrice))) ||
      (draft.tp.trim() && (tpPrice === null || !Number.isFinite(tpPrice)))
    ) {
      setError(
        isVi
          ? "Kiểm tra lại giá cắt lỗ và chốt lời trước khi đổi đơn vị."
          : "Check stop loss and take profit values before switching units.",
      );
      return;
    }
    setDraft((prev) => ({
      ...prev,
      sl: priceToDraft(slPrice, nextMode),
      tp: priceToDraft(tpPrice, nextMode),
    }));
    setMode(nextMode);
    setError("");
  };

  const applyRMultipleTp = (multiple: number) => {
    if (!validPrice || slPrice === null || !Number.isFinite(slPrice) || slPrice <= 0) return;
    const riskDist = (parsedPrice - slPrice) * dir;
    if (riskDist <= 0) return;
    const targetTp = parsedPrice + dir * riskDist * multiple;
    setDraft((prev) => ({
      ...prev,
      tp: priceToDraft(targetTp, mode),
    }));
    setError("");
  };

  const submitDisabled =
    !exn ||
    exn.pending ||
    exn.offline ||
    hasMarketClosed ||
    priceIssue ||
    slIssue ||
    tpIssue ||
    !hasChanges;

  if (!exn) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setMode("price");
          setDraft({
            price: fmtEditablePrice(order.price, digits),
            sl: fmtEditablePrice(order.sl, digits),
            tp: fmtEditablePrice(order.tp, digits),
          });
          setError("");
        }
        setOpen(next);
      }}
    >
      <Dialog.Trigger
        render={
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={exn.offline || exn.pending}
            onClick={(e) => e.stopPropagation()}
            aria-label={isVi ? `Sửa lệnh ${order.symbol}` : `Edit order ${order.symbol}`}
            className={cn(
              "h-6 px-2 gap-1 text-micro font-medium border-border/70 bg-background hover:bg-muted/60 whitespace-nowrap",
              compact && "px-1.5",
            )}
          />
        }
      >
        <PencilIcon className="size-3 text-muted-foreground" />
        <span>{isVi ? "Sửa" : "Edit"}</span>
      </Dialog.Trigger>

      <Dialog.Content
        variant="plain"
        size="md"
        aria-label={isVi ? "Sửa lệnh chờ" : "Edit pending order"}
        onClick={(e) => e.stopPropagation()}
      >
        <Dialog.Header
          className="border-b border-border/60"
          title={
            <span className="inline-flex items-baseline gap-2 font-sans text-heading font-semibold tracking-tight text-foreground">
              <span>{isVi ? "Sửa lệnh chờ" : "Edit pending order"}</span>
              <span className="font-mono text-caption font-normal text-muted-foreground tabular-nums">
                #{order.id}
              </span>
            </span>
          }
          description={
            <span className="mt-1.5 inline-flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-caption text-muted-foreground">
              <span className="font-mono font-semibold text-foreground tracking-tight">
                {order.symbol}
              </span>
              <DirectionBadge type={isBuy ? "LONG" : "SHORT"} size="xs" />
              <span className="text-border-strong/70" aria-hidden="true">·</span>
              <span className="inline-flex items-baseline gap-1 font-mono tabular-nums text-foreground/90">
                <span>{order.volume}</span>
                <span className="font-sans text-micro text-muted-foreground">lot</span>
              </span>
              <span className="text-border-strong/70" aria-hidden="true">·</span>
              <span className="font-sans text-micro text-muted-foreground">
                {isStop ? (isVi ? "Stop" : "Stop") : "Limit"}
              </span>
            </span>
          }
        />

        <Dialog.Body className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 rounded-xl border border-border/65 bg-muted/25 dark:bg-white/[0.02] overflow-hidden">
            <div className="flex flex-col gap-0.5 px-2.5 py-2 min-w-0 border-r border-b sm:border-b-0 border-border/55">
              <span className="font-sans text-micro text-muted-foreground truncate">
                {isStop
                  ? isVi ? "Giá kích hoạt" : "Trigger price"
                  : isVi ? "Giá giới hạn" : "Limit price"}
              </span>
              <span className="font-mono text-caption font-semibold tabular-nums text-foreground whitespace-nowrap">
                {fmtExnessPrice(order.price, digits)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 px-2.5 py-2 min-w-0 border-b sm:border-b-0 sm:border-r border-border/55">
              <span className="font-sans text-micro text-muted-foreground truncate">
                {isVi ? "Giá thị trường" : "Market price"}
              </span>
              <span className="font-mono text-caption font-semibold tabular-nums text-foreground whitespace-nowrap">
                {marketEntry > 0 ? fmtExnessPrice(marketEntry, digits) : "—"}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 px-2.5 py-2 min-w-0 border-r border-border/55">
              <span className="font-sans text-micro text-muted-foreground truncate">
                {isVi ? "Giá trị lệnh" : "Order value"}
              </span>
              <span className="font-mono text-caption font-semibold tabular-nums text-foreground whitespace-nowrap">
                {orderValue !== null ? fmtExnessMoney(orderValue, currency) : "—"}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 px-2.5 py-2 min-w-0">
              <span className="font-sans text-micro text-muted-foreground truncate">
                Spread
              </span>
              <span className="font-mono text-caption font-semibold tabular-nums text-foreground whitespace-nowrap">
                {spreadPts !== null ? `${spreadPts} points` : "—"}
              </span>
            </div>
          </div>

          <form
            id={formId}
            className="flex flex-col gap-3.5 w-full min-w-0"
            onSubmit={async (e) => {
              e.preventDefault();
              if (submitDisabled) return;
              const res = await exn.sendOrder({
                action: "modify_order",
                order_id: order.id,
                symbol: order.symbol,
                price: priceChanged ? parsedPrice : undefined,
                stop_loss_price: slChanged && slPrice !== null ? slPrice : undefined,
                take_profit_price: tpChanged && tpPrice !== null ? tpPrice : undefined,
              });
              if (res.ok) {
                deskToast.success(
                  isVi
                    ? `Đã lưu thay đổi lệnh ${order.symbol}`
                    : `Saved changes for ${order.symbol} order`,
                  {
                    description: `#${order.id}`,
                    duration: 3000,
                  },
                );
                setOpen(false);
              } else {
                setError(
                  res.error ||
                    (isVi
                      ? "Chưa lưu được thay đổi. Kiểm tra lại mức giá và phiên giao dịch."
                      : "Changes were not saved. Check prices and session status."),
                );
              }
            }}
          >
            <div className="space-y-1.5">
              <Label
                htmlFor={`${formId}-price`}
                className="flex items-center justify-between gap-2 text-caption font-medium text-foreground/85"
              >
                <span>
                  {isStop
                    ? isVi ? "Giá kích hoạt (Stop)" : "Trigger price (Stop)"
                    : isVi ? "Giá giới hạn (Limit)" : "Limit price"}
                </span>
                {priceHint && (
                  <span className="font-mono text-micro tabular-nums text-muted-foreground">
                    {priceHint}
                  </span>
                )}
              </Label>
              <Input.Group
                size="md"
                className={cn("h-10", priceIssue && "border-bear/70 ring-bear/15")}
              >
                <Input
                  id={`${formId}-price`}
                  inputMode="decimal"
                  placeholder={isVi ? "Nhập mức giá" : "Enter price"}
                  className="font-mono text-body font-medium tabular-nums placeholder:font-sans placeholder:text-caption placeholder:font-normal placeholder:text-muted-foreground/70"
                  value={draft.price}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, price: e.target.value }));
                    setError("");
                  }}
                />
                <Input.Addon align="end" className="font-mono text-micro text-muted-foreground">
                  {cond?.quoteCurrency || currency}
                </Input.Addon>
              </Input.Group>
            </div>

            <Tabs
              variant="segmented"
              value={mode}
              onValueChange={(next) => {
                if (next) switchMode(next as ProtectionMode);
              }}
              className="gap-0"
            >
              <Tabs.List
                aria-label={isVi ? "Chế độ nhập cắt lỗ và chốt lời" : "Stop loss and take profit unit"}
                className="grid w-full grid-cols-2"
              >
                <Tabs.Trigger value="price" className="h-8 px-2 font-sans text-caption font-medium">
                  {isVi ? "Giá" : "Price"}
                </Tabs.Trigger>
                <Tabs.Trigger value="points" className="h-8 px-2 font-sans text-caption font-medium">
                  {isVi ? "Điểm" : "Points"}
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs>

            <div className="space-y-1.5">
              <Label
                htmlFor={`${formId}-sl`}
                className="flex items-center justify-between gap-2 text-caption font-medium text-foreground/90"
              >
                <span>{isVi ? "Cắt lỗ" : "Stop loss"}</span>
                {estSlPnl !== null ? (
                  <span
                    className={cn(
                      "font-mono text-micro font-semibold tabular-nums",
                      estSlPnl >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {fmtExnessMoney(estSlPnl, currency)}
                    {equity > 0 ? ` (${((estSlPnl / equity) * 100).toFixed(2)}%)` : ""}
                  </span>
                ) : slHint ? (
                  <span className="font-mono text-micro tabular-nums text-muted-foreground">
                    {slHint}
                  </span>
                ) : null}
              </Label>
              <Input.Group
                size="md"
                className={cn(
                  "h-10",
                  slIssue
                    ? "border-bear/75 has-[input:focus-visible]:border-bear has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-bear/25"
                    : "has-[input:focus-visible]:border-bear/65 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-bear/15",
                )}
              >
                <Input
                  id={`${formId}-sl`}
                  inputMode="decimal"
                  placeholder={
                    mode === "price"
                      ? isVi ? "Nhập giá cắt lỗ" : "Enter stop loss price"
                      : isVi ? "Số điểm từ giá đặt" : "Points from order price"
                  }
                  className="font-mono text-body font-medium tabular-nums placeholder:font-sans placeholder:text-caption placeholder:font-normal placeholder:text-muted-foreground/70"
                  value={draft.sl}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, sl: e.target.value }));
                    setError("");
                  }}
                />
                <Input.Addon align="end" className="gap-1.5 pe-2">
                  {mode === "points" && slPrice !== null && Number.isFinite(slPrice) && (
                    <span className="font-mono text-micro tabular-nums text-muted-foreground">
                      ≈ {fmtExnessPrice(slPrice, digits)}
                    </span>
                  )}
                  {draft.sl ? (
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={isVi ? "Xoá cắt lỗ" : "Clear stop loss"}
                      onClick={() => {
                        setDraft((prev) => ({ ...prev, sl: "" }));
                        setError("");
                      }}
                      className="size-6 rounded-md text-muted-foreground hover:text-foreground"
                    >
                      <XIcon className="size-3.5" />
                    </Button>
                  ) : (
                    <span className="font-mono text-micro text-muted-foreground pe-1">
                      {mode === "price" ? cond?.quoteCurrency || currency : "points"}
                    </span>
                  )}
                </Input.Addon>
              </Input.Group>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor={`${formId}-tp`}
                className="flex items-center justify-between gap-2 text-caption font-medium text-foreground/90"
              >
                <span>{isVi ? "Chốt lời" : "Take profit"}</span>
                {estTpPnl !== null ? (
                  <span
                    className={cn(
                      "font-mono text-micro font-semibold tabular-nums",
                      estTpPnl >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {fmtExnessMoney(estTpPnl, currency)}
                    {equity > 0 ? ` (${((estTpPnl / equity) * 100).toFixed(2)}%)` : ""}
                  </span>
                ) : tpHint ? (
                  <span className="font-mono text-micro tabular-nums text-muted-foreground">
                    {tpHint}
                  </span>
                ) : null}
              </Label>
              <Input.Group
                size="md"
                className={cn(
                  "h-10",
                  tpIssue
                    ? "border-bear/75 has-[input:focus-visible]:border-bear has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-bear/25"
                    : "has-[input:focus-visible]:border-bull/65 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-bull/15",
                )}
              >
                <Input
                  id={`${formId}-tp`}
                  inputMode="decimal"
                  placeholder={
                    mode === "price"
                      ? isVi ? "Nhập giá chốt lời" : "Enter take profit price"
                      : isVi ? "Số điểm từ giá đặt" : "Points from order price"
                  }
                  className="font-mono text-body font-medium tabular-nums placeholder:font-sans placeholder:text-caption placeholder:font-normal placeholder:text-muted-foreground/70"
                  value={draft.tp}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, tp: e.target.value }));
                    setError("");
                  }}
                />
                <Input.Addon align="end" className="gap-1.5 pe-2">
                  {mode === "points" && tpPrice !== null && Number.isFinite(tpPrice) && (
                    <span className="font-mono text-micro tabular-nums text-muted-foreground">
                      ≈ {fmtExnessPrice(tpPrice, digits)}
                    </span>
                  )}
                  {draft.tp ? (
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={isVi ? "Xoá chốt lời" : "Clear take profit"}
                      onClick={() => {
                        setDraft((prev) => ({ ...prev, tp: "" }));
                        setError("");
                      }}
                      className="size-6 rounded-md text-muted-foreground hover:text-foreground"
                    >
                      <XIcon className="size-3.5" />
                    </Button>
                  ) : (
                    <span className="font-mono text-micro text-muted-foreground pe-1">
                      {mode === "price" ? cond?.quoteCurrency || currency : "points"}
                    </span>
                  )}
                </Input.Addon>
              </Input.Group>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[1, 2, 3].map((mult) => {
                    const canApply =
                      validPrice &&
                      slPrice !== null &&
                      Number.isFinite(slPrice) &&
                      (parsedPrice - slPrice) * dir > 0;
                    return (
                      <Button
                        key={mult}
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={!canApply}
                        onClick={() => applyRMultipleTp(mult)}
                        className="h-6 px-2 font-mono text-micro tabular-nums text-muted-foreground hover:text-foreground"
                      >
                        {mult}R
                      </Button>
                    );
                  })}
                </div>
                {rrRatio !== null && (
                  <span className="font-mono text-micro font-semibold tabular-nums text-bull">
                    {isVi ? "Tỷ lệ R:R" : "Risk / reward"} 1 : {rrRatio.toFixed(2)}
                  </span>
                )}
              </div>
            </div>

            {(clearingExistingSl || clearingExistingTp) && (
              <Alert tone="info" variant="plain">
                <Alert.Icon />
                <Alert.Description className="text-caption">
                  {isVi
                    ? "Trường để trống sẽ giữ nguyên mức cũ trên Broker API. Hãy nhập mức giá mới nếu muốn thay đổi."
                    : "Blank fields keep the existing level on Broker API. Enter a new price to change it."}
                </Alert.Description>
              </Alert>
            )}

            {hasMarketClosed && (
              <Alert tone="warning" variant="plain">
                <Alert.Icon />
                <Alert.Description className="text-caption">
                  {isVi
                    ? "Phiên đang đóng, chưa thể sửa lệnh chờ."
                    : "Market is closed. Pending orders cannot be modified."}
                </Alert.Description>
              </Alert>
            )}

            {error && (
              <Alert tone="destructive" variant="plain">
                <Alert.Icon />
                <Alert.Description className="text-caption break-words">
                  {error}
                </Alert.Description>
              </Alert>
            )}
          </form>
        </Dialog.Body>

        <Dialog.Footer>
          <Dialog.Close render={<Button variant="secondary" size="sm" className="font-sans" />}>
            {isVi ? "Huỷ" : "Cancel"}
          </Dialog.Close>
          <Button
            type="submit"
            form={formId}
            size="sm"
            loading={exn.pending}
            disabled={submitDisabled}
            className="font-sans font-semibold"
          >
            {isVi ? "Lưu thay đổi" : "Save changes"}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
