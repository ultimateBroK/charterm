"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangleIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { ProprMarginMode } from "@/lib/propr/types";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Slider } from "@/components/panelui/slider";
import { Switch } from "@/components/panelui/switch";
import { sanitizeIntegerInput } from "./propr-order-math";

export type ProprMarginDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assetBase: string;
  isHip3OnlyIsolated: boolean;
  marginMode: ProprMarginMode;
  leverage: number;
  maxLeverage: number;
  autoMaxLeverage: boolean;
  saving?: boolean;
  onConfirm: (next: {
    marginMode: ProprMarginMode;
    leverage: number;
    autoMaxLeverage: boolean;
  }) => Promise<void> | void;
};

export function ProprMarginDialog({
  open,
  onOpenChange,
  assetBase,
  isHip3OnlyIsolated,
  marginMode,
  leverage,
  maxLeverage,
  autoMaxLeverage,
  saving = false,
  onConfirm,
}: ProprMarginDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const safeMax = Math.max(1, Math.round(maxLeverage));

  const [draftMode, setDraftMode] = useState<ProprMarginMode>(marginMode);
  const [draftLeverage, setDraftLeverage] = useState<number>(leverage);
  const [draftAutoMax, setDraftAutoMax] = useState<boolean>(autoMaxLeverage);

  useEffect(() => {
    if (!open) return;
    setDraftMode(isHip3OnlyIsolated ? "isolated" : marginMode);
    setDraftLeverage(Math.min(safeMax, Math.max(1, Math.round(leverage))));
    setDraftAutoMax(autoMaxLeverage);
  }, [open, marginMode, leverage, autoMaxLeverage, safeMax, isHip3OnlyIsolated]);

  const effectiveLeverage = draftAutoMax ? safeMax : Math.min(safeMax, Math.max(1, draftLeverage));

  const ticks = (() => {
    if (safeMax <= 5) {
      return Array.from({ length: safeMax }, (_, i) => i + 1);
    }
    const mid1 = Math.max(2, Math.round(safeMax * 0.25));
    const mid2 = Math.max(mid1 + 1, Math.round(safeMax * 0.5));
    const mid3 = Math.max(mid2 + 1, Math.round(safeMax * 0.75));
    return Array.from(new Set([1, mid1, mid2, mid3, safeMax])).sort((a, b) => a - b);
  })();

  const handleSubmit = async () => {
    await onConfirm({
      marginMode: isHip3OnlyIsolated ? "isolated" : draftMode,
      leverage: effectiveLeverage,
      autoMaxLeverage: draftAutoMax,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="sm" variant="inset">
        <Dialog.Header
          title={isVi ? "Ký Quỹ & Đòn Bẩy" : "Margin & Leverage"}
          description={
            isVi
              ? `Thiết lập cho ${assetBase} trên Propr Hyperliquid.`
              : `Configure ${assetBase} margin behavior on Propr.`
          }
        />

        <Dialog.Body className="flex flex-col gap-4 pt-1">
          {/* Margin Mode row */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {isVi ? "Chế độ ký quỹ" : "Margin Mode"}
              </span>
              {isHip3OnlyIsolated ? (
                <span className="text-xs font-semibold text-foreground">Isolated</span>
              ) : (
                <ButtonGroup aria-label={isVi ? "Chọn chế độ ký quỹ" : "Select margin mode"}>
                  {(["isolated", "cross"] as const).map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      size="xs"
                      variant={draftMode === mode ? "secondary" : "ghost"}
                      data-active={draftMode === mode || undefined}
                      onClick={() => setDraftMode(mode)}
                      className="h-6 px-2.5 text-micro capitalize backdrop-blur-none"
                    >
                      {mode === "isolated" ? "Isolated" : "Cross"}
                    </Button>
                  ))}
                </ButtonGroup>
              )}
            </div>
            {isHip3OnlyIsolated && (
              <p className="text-micro text-muted-foreground leading-snug">
                {isVi
                  ? "Thị trường HIP-3 này chỉ hỗ trợ ký quỹ Isolated."
                  : "This market only supports isolated margin."}
              </p>
            )}
          </div>

          {/* Leverage slider + numeric input */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {isVi ? "Đòn bẩy" : "Leverage"}
              </span>
              <Input.Group size="sm" className="w-22">
                <Input
                  type="text"
                  inputMode="numeric"
                  value={String(effectiveLeverage)}
                  disabled={draftAutoMax}
                  onChange={(e) => {
                    const clean = sanitizeIntegerInput(e.target.value, safeMax);
                    if (!clean) return;
                    const next = Number(clean);
                    if (Number.isFinite(next)) {
                      setDraftAutoMax(false);
                      setDraftLeverage(Math.min(safeMax, Math.max(1, next)));
                    }
                  }}
                  aria-label={isVi ? "Giá trị đòn bẩy" : "Leverage value"}
                  className="ps-2! pe-1! text-right font-mono text-xs font-semibold text-bull"
                />
                <Input.Addon align="end" className="ms-0! ps-0! pe-2! text-xs font-mono">
                  x
                </Input.Addon>
              </Input.Group>
            </div>

            <Slider
              variant="line"
              color="primary"
              min={1}
              max={safeMax}
              step={1}
              value={effectiveLeverage}
              disabled={draftAutoMax}
              ticks={safeMax <= 12}
              label={isVi ? "Đòn bẩy" : "Leverage"}
              onValueChange={(val) => {
                const next = Array.isArray(val) ? val[0] : val;
                if (typeof next === "number") {
                  setDraftAutoMax(false);
                  setDraftLeverage(next);
                }
              }}
            />

            <div className="flex items-center justify-between text-micro font-mono text-muted-foreground px-0.5">
              {ticks.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setDraftAutoMax(false);
                    setDraftLeverage(t);
                  }}
                  className="hover:text-foreground transition-colors cursor-pointer"
                >
                  {t}x
                </button>
              ))}
            </div>
          </div>

          {/* Use max leverage toggle */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-border-subtle">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-medium text-foreground underline decoration-dotted decoration-muted-foreground/50 underline-offset-4 truncate">
                {isVi
                  ? `Dùng đòn bẩy tối đa cho ${assetBase}`
                  : `Use max leverage for ${assetBase}`}
              </span>
              <Badge variant="warning" size="sm" className="text-micro font-bold px-1 h-4">
                BETA
              </Badge>
            </div>
            <Switch
              size="sm"
              color="info"
              checked={draftAutoMax}
              label={
                isVi
                  ? `Dùng đòn bẩy tối đa cho ${assetBase}`
                  : `Use max leverage for ${assetBase}`
              }
              onCheckedChange={(checked) => {
                setDraftAutoMax(checked);
                if (checked) setDraftLeverage(safeMax);
              }}
            />
          </div>

          {/* Warning notice */}
          <div className="flex items-start gap-2 rounded-lg border border-border-subtle bg-muted/25 p-2.5 text-micro text-muted-foreground leading-relaxed">
            <AlertTriangleIcon className="size-3.5 shrink-0 mt-0.5" />
            <span>
              {isVi
                ? "Thay đổi đòn bẩy cũng áp dụng cho vị thế đang mở và lệnh chờ trên thị trường này. Đòn bẩy cao hơn có thể làm tăng nguy cơ giảm đòn bẩy hoặc hủy bớt lệnh chờ."
                : "Please note that changing leverage will also apply for open positions and open orders on this market. Selecting higher leverage could result in deleveraging where some open orders may be cancelled."}
            </span>
          </div>
        </Dialog.Body>

        <Dialog.Footer className="gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            className="flex-1 backdrop-blur-none"
          >
            {isVi ? "Hủy" : "Cancel"}
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleSubmit}
            loading={saving}
            disabled={saving}
            aria-label={saving ? (isVi ? "Đang lưu đòn bẩy..." : "Saving leverage...") : undefined}
            className="flex-1 bg-bull text-bull-foreground hover:bg-bull/90 font-semibold backdrop-blur-none"
          >
            {saving ? (isVi ? "Đang lưu..." : "Saving...") : isVi ? "Xác Nhận" : "Confirm"}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
