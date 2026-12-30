"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Dialog } from "@/components/panelui/dialog";
import { Switch } from "@/components/panelui/switch";
import { ProprMarginDialog } from "./propr-margin-dialog";
import { formatUsd } from "@charterm/ui/format";
import type { ProprOrderModel } from "./propr-order-space";

export function ProprOrderDialogs({ model }: { model: ProprOrderModel }) {
  const {
    marginDialogOpen, setMarginDialogOpen, assetMeta, isHip3, marginMode, leverage, maxLeverage,
    autoMaxLeverage, savingMargin, handleConfirmMargin, settingsOpen, setSettingsOpen, isVi,
    timeInForce, setTimeInForce, confirmBeforeOrder, setConfirmBeforeOrder, confirmDialogOpen,
    setConfirmDialogOpen, isBuy, side, orderKind, sizing, activeConditionalLegs, submitting,
    executeOrderSubmit,
  } = model;

  return (
    <>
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
            title={isVi ? "Cài đặt vào lệnh Propr" : "Propr execution settings"}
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
                    className="h-6 px-2 text-micro font-mono backdrop-blur-none"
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
                {side} / {orderKind}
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
    </>
  );
}
