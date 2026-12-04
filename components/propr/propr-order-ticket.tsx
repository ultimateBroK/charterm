"use client";

import { useMemo, useState } from "react";
import { AlertTriangleIcon, LockIcon, ShieldAlertIcon, ZapIcon } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Switch } from "@/components/panelui/switch";
import { useI18n } from "@/lib/i18n";
import { PROPR_MAKER_FEE_RATE, PROPR_TAKER_FEE_RATE } from "@/lib/propr/metrics";
import {
  PROPR_ASSET_PRESETS,
  resolveMaxLeverage,
  resolveProprAsset,
} from "@/lib/propr/symbol-map";
import type {
  ProprAccountSummary,
  ProprLeverageLimits,
  ProprMarginMode,
} from "@/lib/propr/types";
import type { PlaceProprOrderPayload } from "@/lib/propr/use-propr-account";
import { cn } from "@/lib/utils";

type ProprOrderTicketProps = {
  account: ProprAccountSummary | null;
  leverageLimits: ProprLeverageLimits;
  liveMarks: Record<string, number>;
  liveArmed: boolean;
  onLiveArmedChange: (armed: boolean) => void;
  onPlaceOrder: (payload: PlaceProprOrderPayload) => Promise<unknown>;
  onUpdateMargin: (params: {
    accountId: string;
    asset: string;
    marginMode: ProprMarginMode;
    leverage: number;
  }) => Promise<unknown>;
};

export function ProprOrderTicket({
  account,
  leverageLimits,
  liveMarks,
  liveArmed,
  onLiveArmedChange,
  onPlaceOrder,
  onUpdateMargin,
}: ProprOrderTicketProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [asset, setAsset] = useState("xyz:GOLD");
  const [customAsset, setCustomAsset] = useState("");
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [quantity, setQuantity] = useState("0.1");
  const [limitPrice, setLimitPrice] = useState("");
  const [stopLossPrice, setStopLossPrice] = useState("");
  const [takeProfitPrice, setTakeProfitPrice] = useState("");
  const [marginMode, setMarginMode] = useState<ProprMarginMode>("isolated");
  const [leverage, setLeverage] = useState(5);
  const [updatingMargin, setUpdatingMargin] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const activeAssetInput = customAsset.trim() || asset;
  const assetMeta = useMemo(() => resolveProprAsset(activeAssetInput), [activeAssetInput]);
  const maxLev = useMemo(
    () => resolveMaxLeverage(assetMeta.asset, leverageLimits),
    [assetMeta.asset, leverageLimits],
  );
  const clampedLeverage = Math.min(Math.max(1, leverage), maxLev);
  const liveMark = liveMarks[assetMeta.asset] ?? liveMarks[assetMeta.base] ?? 0;

  const qtyNum = Number(quantity) || 0;
  const refPrice =
    orderType === "limit" && Number(limitPrice) > 0 ? Number(limitPrice) : liveMark;
  const estNotional = qtyNum > 0 && refPrice > 0 ? qtyNum * refPrice : 0;
  const estMargin = estNotional > 0 ? estNotional / clampedLeverage : 0;
  const estFee =
    estNotional * (orderType === "market" ? PROPR_TAKER_FEE_RATE : PROPR_MAKER_FEE_RATE);

  const handleQuickNotional = (usd: number) => {
    if (refPrice <= 0) {
      toast.error(isVi ? "Chưa có giá Mark live để tính khối lượng." : "Waiting for live mark price.");
      return;
    }
    const rawQty = usd / refPrice;
    const decimals = assetMeta.qtyStep >= 1 ? 0 : assetMeta.qtyStep >= 0.01 ? 2 : 4;
    setQuantity(Math.max(assetMeta.minQuantity, rawQty).toFixed(decimals));
  };

  const handleApplyMargin = async () => {
    if (!account) return;
    setUpdatingMargin(true);
    try {
      await onUpdateMargin({
        accountId: account.accountId,
        asset: assetMeta.asset,
        marginMode,
        leverage: clampedLeverage,
      });
      toast.success(
        isVi
          ? `Đã cập nhật ${assetMeta.asset}: ${marginMode.toUpperCase()} ${clampedLeverage}x`
          : `Updated ${assetMeta.asset}: ${marginMode.toUpperCase()} ${clampedLeverage}x`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Margin update failed");
    } finally {
      setUpdatingMargin(false);
    }
  };

  const validateBeforeConfirm = (): string | null => {
    if (!account) return isVi ? "Chưa chọn tài khoản Propr." : "No Propr account selected.";
    if (!liveArmed) return isVi ? "Bật công tắc Live Armed để gửi lệnh." : "Enable Live Armed switch first.";
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return isVi ? "Khối lượng phải > 0." : "Quantity must be > 0.";
    }
    if (orderType === "limit" && !(Number(limitPrice) > 0)) {
      return isVi ? "Lệnh Limit cần nhập giá hợp lệ." : "Limit order requires a valid price.";
    }
    return null;
  };

  const handleOpenConfirm = () => {
    const err = validateBeforeConfirm();
    if (err) {
      toast.error(err);
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmExecute = async () => {
    if (!account) return;
    setSubmitting(true);
    try {
      const side = direction === "long" ? "buy" : "sell";
      await onPlaceOrder({
        accountId: account.accountId,
        asset: assetMeta.asset,
        side,
        positionSide: direction,
        type: orderType,
        quantity: quantity.trim(),
        price: orderType === "limit" ? limitPrice.trim() : undefined,
        timeInForce: orderType === "market" ? "IOC" : "GTC",
        stopLossPrice: stopLossPrice.trim() || undefined,
        takeProfitPrice: takeProfitPrice.trim() || undefined,
      });
      toast.success(
        isVi
          ? `Đã gửi lệnh ${direction.toUpperCase()} ${quantity} ${assetMeta.asset} lên Propr Live.`
          : `Submitted ${direction.toUpperCase()} ${quantity} ${assetMeta.asset} to Propr Live.`,
      );
      setConfirmOpen(false);
      setStopLossPrice("");
      setTakeProfitPrice("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Order rejected");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="flex flex-col rounded-xl border border-border/80 bg-card/70 p-3 shadow-none">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
        <div className="flex items-center gap-1.5">
          <ZapIcon className="size-3.5 text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
            {isVi ? "Phiếu Lệnh Live" : "Live Order Ticket"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "font-mono text-[11px] font-medium uppercase",
              liveArmed ? "text-rose-400" : "text-muted-foreground",
            )}
          >
            {liveArmed ? (isVi ? "Live Armed" : "Live Armed") : isVi ? "Khóa An Toàn" : "Safe Lock"}
          </span>
          <Switch
            size="sm"
            color="destructive"
            checked={liveArmed}
            onCheckedChange={onLiveArmedChange}
            label="Toggle live order execution"
          />
        </div>
      </div>

      <div className="mt-2.5 space-y-2.5 text-xs">
        {/* Asset selector */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-muted-foreground">
              {isVi ? "Cặp tài sản (Hyperliquid)" : "Asset (Hyperliquid)"}
            </label>
            <span className="font-mono text-[11px] text-foreground tabular-nums">
              Mark: {liveMark > 0 ? `$${liveMark.toFixed(assetMeta.priceDecimals)}` : "—"}
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {PROPR_ASSET_PRESETS.slice(0, 8).map((preset) => {
              const selected = !customAsset.trim() && asset === preset.asset;
              return (
                <button
                  key={preset.asset}
                  type="button"
                  onClick={() => {
                    setAsset(preset.asset);
                    setCustomAsset("");
                  }}
                  className={cn(
                    "rounded-md border px-2 py-1 font-mono text-[11px] transition-colors",
                    selected
                      ? "border-foreground bg-foreground/12 text-foreground font-semibold"
                      : "border-border/70 bg-muted/20 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {preset.chartermSymbol ?? preset.base}
                </button>
              );
            })}
          </div>
          <Input
            value={customAsset}
            onChange={(e) => setCustomAsset(e.target.value)}
            placeholder={
              isVi
                ? `Hoặc nhập mã Propr/Charterm (vd: xyz:GOLD, BTC, xyz:NVDA)...`
                : `Or type Propr/Charterm asset (e.g. xyz:GOLD, BTC, xyz:NVDA)...`
            }
            className="h-8 font-mono text-xs"
          />
        </div>

        {/* Margin mode + Leverage */}
        <div className="rounded-lg border border-border/60 bg-muted/15 p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-md border border-border/70 p-0.5">
              {(["isolated", "cross"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setMarginMode(mode)}
                  className={cn(
                    "rounded px-2 py-0.5 text-[11px] font-medium uppercase transition-colors",
                    marginMode === mode
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] text-muted-foreground">
                {clampedLeverage}x / {maxLev}x
              </span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={!account || updatingMargin}
                onClick={() => void handleApplyMargin()}
              >
                {updatingMargin ? "..." : isVi ? "Áp dụng" : "Apply"}
              </Button>
            </div>
          </div>
          <input
            type="range"
            min={1}
            max={Math.max(1, maxLev)}
            step={1}
            value={clampedLeverage}
            onChange={(e) => setLeverage(Number(e.target.value))}
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>

        {/* Long / Short + Market / Limit */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setDirection("long")}
            className={cn(
              "rounded-lg border py-1.5 font-semibold transition-colors",
              direction === "long"
                ? "border-emerald-500/70 bg-emerald-500/18 text-emerald-300"
                : "border-border/70 bg-muted/20 text-muted-foreground hover:text-foreground",
            )}
          >
            LONG / BUY
          </button>
          <button
            type="button"
            onClick={() => setDirection("short")}
            className={cn(
              "rounded-lg border py-1.5 font-semibold transition-colors",
              direction === "short"
                ? "border-rose-500/70 bg-rose-500/18 text-rose-300"
                : "border-border/70 bg-muted/20 text-muted-foreground hover:text-foreground",
            )}
          >
            SHORT / SELL
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(["market", "limit"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setOrderType(t)}
              className={cn(
                "rounded-md border py-1 font-mono text-[11px] uppercase transition-colors",
                orderType === t
                  ? "border-foreground bg-foreground/10 text-foreground font-semibold"
                  : "border-border/70 text-muted-foreground hover:text-foreground",
              )}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Quantity + Quick USD buttons */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-muted-foreground">
              {isVi ? `Khối lượng (${assetMeta.base})` : `Quantity (${assetMeta.base})`}
            </label>
            <div className="flex items-center gap-1">
              {[500, 1000, 2500].map((usd) => (
                <button
                  key={usd}
                  type="button"
                  onClick={() => handleQuickNotional(usd)}
                  className="rounded border border-border/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:border-foreground/50 hover:text-foreground"
                >
                  ${usd}
                </button>
              ))}
            </div>
          </div>
          <Input
            type="number"
            step="any"
            min="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="h-8 font-mono text-xs"
          />
        </div>

        {orderType === "limit" && (
          <div className="space-y-1">
            <label className="text-[11px] text-muted-foreground">
              {isVi ? "Giá Limit (USDC)" : "Limit Price (USDC)"}
            </label>
            <Input
              type="number"
              step="any"
              min="0"
              value={limitPrice}
              onChange={(e) => setLimitPrice(e.target.value)}
              placeholder={liveMark > 0 ? liveMark.toFixed(assetMeta.priceDecimals) : "0.00"}
              className="h-8 font-mono text-xs"
            />
          </div>
        )}

        {/* Optional SL / TP */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="space-y-1">
            <label className="text-[11px] text-muted-foreground">Stop Loss (opt)</label>
            <Input
              type="number"
              step="any"
              min="0"
              value={stopLossPrice}
              onChange={(e) => setStopLossPrice(e.target.value)}
              placeholder="Trigger"
              className="h-8 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-muted-foreground">Take Profit (opt)</label>
            <Input
              type="number"
              step="any"
              min="0"
              value={takeProfitPrice}
              onChange={(e) => setTakeProfitPrice(e.target.value)}
              placeholder="Trigger"
              className="h-8 font-mono text-xs"
            />
          </div>
        </div>

        {/* Estimates */}
        <div className="rounded-lg border border-border/60 bg-muted/15 px-2.5 py-2 font-mono text-[11px] space-y-1 tabular-nums">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Notional</span>
            <span>{estNotional > 0 ? `$${estNotional.toFixed(2)}` : "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Est. Margin ({clampedLeverage}x)</span>
            <span>{estMargin > 0 ? `$${estMargin.toFixed(2)}` : "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              Est. Fee ({orderType === "market" ? "0.045%" : "0.015%"})
            </span>
            <span>{estFee > 0 ? `$${estFee.toFixed(3)}` : "—"}</span>
          </div>
        </div>

        <Button
          type="button"
          className={cn(
            "w-full font-semibold",
            !liveArmed
              ? "opacity-60"
              : direction === "long"
                ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                : "bg-rose-600 hover:bg-rose-500 text-white",
          )}
          disabled={!liveArmed || !account || submitting}
          onClick={handleOpenConfirm}
        >
          {!liveArmed ? (
            <span className="inline-flex items-center gap-1.5">
              <LockIcon className="size-3.5" />
              {isVi ? "Bật Live Armed để đặt lệnh" : "Arm Live Trading to Submit"}
            </span>
          ) : (
            `${direction.toUpperCase()} ${assetMeta.asset} (${orderType.toUpperCase()})`
          )}
        </Button>

        {account?.kycRequired && (
          <Alert tone="warning" variant="plain">
            <Alert.Icon>
              <AlertTriangleIcon />
            </Alert.Icon>
            <Alert.Description className="text-[11px]">
              {isVi
                ? "Tài khoản Funded yêu cầu KYC đã duyệt trên app.propr.xyz trước khi đặt lệnh."
                : "Funded accounts require verified KYC on app.propr.xyz before placing orders."}
            </Alert.Description>
          </Alert>
        )}
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <Dialog.Content size="sm" variant="plain">
          <Dialog.Header
            title={isVi ? "Xác Nhận Gửi Lệnh Propr Live" : "Confirm Propr Live Order"}
            description={
              isVi
                ? "Lệnh sẽ được gửi trực tiếp tới cổng api.propr.xyz/v1 với X-Builder-Code."
                : "Order will execute directly on api.propr.xyz/v1 with builder attribution."
            }
          />
          <Dialog.Body className="space-y-2 py-1 text-xs">
            <Alert tone="destructive" variant="plain">
              <Alert.Icon>
                <ShieldAlertIcon />
              </Alert.Icon>
              <Alert.Description className="text-xs">
                <span className="font-mono font-semibold">
                  {direction.toUpperCase()} {quantity} {assetMeta.asset} ({orderType.toUpperCase()})
                </span>
                {orderType === "limit" ? ` @ $${limitPrice}` : " @ Market"}
              </Alert.Description>
            </Alert>
            <div className="rounded-lg border border-border/70 bg-muted/20 p-2.5 font-mono text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Account</span>
                <span>{account?.label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Notional</span>
                <span>{estNotional > 0 ? `$${estNotional.toFixed(2)}` : "—"}</span>
              </div>
              {stopLossPrice && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Stop Loss</span>
                  <span className="text-rose-400">${stopLossPrice}</span>
                </div>
              )}
              {takeProfitPrice && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Take Profit</span>
                  <span className="text-emerald-400">${takeProfitPrice}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Margin</span>
                <Badge size="sm" variant="secondary">
                  {marginMode.toUpperCase()} {clampedLeverage}x
                </Badge>
              </div>
            </div>
          </Dialog.Body>
          <Dialog.Footer>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
            >
              {isVi ? "Hủy" : "Cancel"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={direction === "long" ? "default" : "destructive"}
              disabled={submitting}
              onClick={() => void handleConfirmExecute()}
            >
              {submitting
                ? isVi
                  ? "Đang gửi..."
                  : "Submitting..."
                : isVi
                  ? "Xác nhận gửi lệnh"
                  : "Confirm & Execute"}
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>
    </Card>
  );
}
