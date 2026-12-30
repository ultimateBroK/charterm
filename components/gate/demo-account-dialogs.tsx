"use client";
import { useEffect, useId, useState } from "react";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Select } from "@/components/panelui/select";
import { Switch } from "@/components/panelui/switch";
import { useDemo } from "@/lib/gate/use-demo";
import { deskToast } from "@/lib/ui/toaster";
import { leverage, scaled, type Snapshot } from "@/lib/gate/demo";

import { money, color } from "./demo-format";

const BALANCE_PRESETS = [1000, 5000, 10000, 50000, 100000] as const;
const MAX_BALANCE_CENTS = 100_000_000_000;

function formatPreset(usdAmount: number) {
  return usdAmount >= 1000 ? `$${usdAmount / 1000}K` : `$${usdAmount}`;
}

function BalancePresetChips({
  activeCents,
  onSelect,
}: {
  activeCents: number;
  onSelect: (usdAmount: number) => void;
}) {
  return (
    <div className="grid grid-cols-5 gap-1">
      {BALANCE_PRESETS.map((preset) => {
        const selected = activeCents === preset * 100;
        return (
          <Button
            key={preset}
            type="button"
            size="xs"
            variant={selected ? "secondary" : "outline"}
            onClick={() => onSelect(preset)}
            className={
              "h-6 px-1 font-mono text-micro tabular-nums " +
              (selected ? "border-primary/45 text-foreground font-semibold" : "text-muted-foreground")
            }
          >
            {formatPreset(preset)}
          </Button>
        );
      })}
    </div>
  );
}

export function ClearHistoryDialog({
  open,
  onOpenChange,
  data,
  vi,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: Snapshot;
  vi: boolean;
}) {
  const demo = useDemo()!;
  const historyCount = data.account.history.length;
  const realized = data.totals?.realized ?? 0;
  const canRevertBalance = data.account.initial > 0;
  const [keepBalance, setKeepBalance] = useState(true);

  useEffect(() => {
    if (open) {
      setKeepBalance(true);
      demo.clearAdminError();
    }
  }, [open]);

  const errors: Record<string, string> = {
    margin: vi
      ? "Không thể hoàn số dư vì sẽ thiếu ký quỹ cho vị thế đang mở."
      : "Cannot revert balance: open positions need that margin.",
    invalid: vi
      ? "Số dư sau khi xoá không hợp lệ."
      : "Resulting balance is out of range.",
    changed: vi
      ? "Tài khoản đã thay đổi. Hãy thử lại."
      : "Account changed. Please retry.",
  };
  const errorMessage = demo.adminError
    ? (errors[demo.adminError] ??
      (vi ? "Không xoá được lịch sử." : "Failed to clear history."))
    : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        variant="inset"
        size="sm"
        aria-label={vi ? "Xoá lịch sử giao dịch demo" : "Reset demo trade history"}
      >
        <Dialog.Header
          title={vi ? "Xoá lịch sử giao dịch" : "Reset trade history"}
          description={
            vi
              ? "Xóa danh sách lệnh đã đóng nhưng giữ nguyên vị thế và lệnh chờ."
              : "Clear closed trades while keeping open positions and pending orders."
          }
        />
        <Dialog.Body>
          <div className="grid grid-cols-2 divide-x divide-border/55 rounded-xl border border-border/65 bg-muted/30 dark:bg-white/[0.025] overflow-hidden">
            <div className="flex flex-col gap-0.5 px-3 py-2">
              <span className="text-micro text-muted-foreground">
                {vi ? "Số lệnh đã đóng" : "Closed trades"}
              </span>
              <strong className="font-mono text-caption font-semibold tabular-nums text-foreground">
                {historyCount}
              </strong>
            </div>
            <div className="flex flex-col gap-0.5 px-3 py-2">
              <span className="text-micro text-muted-foreground">
                {vi ? "Lãi/lỗ đã chốt" : "Realized P&L"}
              </span>
              <strong className={"font-mono text-caption font-semibold tabular-nums " + color(realized)}>
                {money(realized)}
              </strong>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/55 px-3 py-2.5">
            <div className="min-w-0 space-y-0.5">
              <p className="text-caption font-medium text-foreground">
                {vi ? "Giữ nguyên số dư hiện tại" : "Keep current balance"}
              </p>
              <p className="text-micro text-muted-foreground">
                {keepBalance
                  ? vi
                    ? "Gộp lãi/lỗ đã chốt vào số dư gốc."
                    : "Fold realized P&L into starting balance."
                  : vi
                    ? `Hoàn số dư về vốn gốc ${money(data.account.initial)}.`
                    : `Revert balance to ${money(data.account.initial)}.`}
              </p>
            </div>
            <Switch
              label={vi ? "Giữ nguyên số dư hiện tại" : "Keep current balance"}
              checked={keepBalance}
              disabled={!canRevertBalance}
              onCheckedChange={(checked) => {
                setKeepBalance(checked);
                demo.clearAdminError();
              }}
            />
          </div>

          {errorMessage && (
            <Alert tone="warning" variant="plain">
              <Alert.Icon />
              <Alert.Description className="text-caption">{errorMessage}</Alert.Description>
            </Alert>
          )}
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="secondary" />}>
            {vi ? "Hủy" : "Cancel"}
          </Dialog.Close>
          <Button
            variant="destructive"
            loading={demo.pending}
            disabled={historyCount === 0}
            onClick={async () => {
              const ok = await demo.send({
                action: "clear_history",
                keep_balance: keepBalance,
              });
              if (ok) {
                deskToast.success(
                  vi ? "Đã xoá lịch sử demo" : "Demo history cleared",
                  {
                    description: keepBalance
                      ? vi
                        ? `Đã xoá ${historyCount} lệnh, giữ nguyên số dư.`
                        : `Cleared ${historyCount} trades, balance preserved.`
                      : vi
                        ? `Đã xoá ${historyCount} lệnh, hoàn về vốn gốc.`
                        : `Cleared ${historyCount} trades, balance reverted.`,
                    duration: 3500,
                  },
                );
                onOpenChange(false);
              }
            }}
          >
            {vi ? "Xoá lịch sử" : "Clear history"}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}

export function BalanceDialog({
  open,
  onOpenChange,
  data,
  vi,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: Snapshot;
  vi: boolean;
}) {
  const demo = useDemo()!;
  const amountId = useId();
  const currentBalance = data.totals?.balance ?? data.account.initial;
  const openCount = data.account.positions.length;
  const [amount, setAmount] = useState((currentBalance / 100).toFixed(2));

  useEffect(() => {
    if (open) {
      setAmount(String(currentBalance / 100));
      demo.clearAdminError();
    }
  }, [open, currentBalance]);

  const cents = scaled(amount);
  const errors: Record<string, string> = {
    margin: vi
      ? "Số dư mới quá thấp cho ký quỹ của vị thế đang mở."
      : "New balance is too low for open position margin.",
    unavailable: vi
      ? "Chưa có giá trực tiếp để kiểm tra ký quỹ."
      : "No live quote available to verify margin.",
    invalid: vi ? "Số dư không hợp lệ." : "Invalid balance amount.",
    changed: vi
      ? "Tài khoản đã thay đổi. Hãy thử lại."
      : "Account changed. Please retry.",
  };
  const errorMessage = demo.adminError
    ? (errors[demo.adminError] ??
      (vi ? "Không cập nhật được số dư." : "Failed to update balance."))
    : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        variant="inset"
        size="sm"
        aria-label={vi ? "Cấu hình số dư demo" : "Configure demo balance"}
      >
        <Dialog.Header
          title={vi ? "Cấu hình số dư demo" : "Configure demo balance"}
          description={
            vi
              ? "Đặt số dư mới mà vẫn giữ nguyên lịch sử và vị thế đang mở."
              : "Set a new balance while keeping trade history and open positions."
          }
        />
        <Dialog.Body>
          <div className="grid grid-cols-2 divide-x divide-border/55 rounded-xl border border-border/65 bg-muted/30 dark:bg-white/[0.025] overflow-hidden">
            <div className="flex flex-col gap-0.5 px-3 py-2">
              <span className="text-micro text-muted-foreground">
                {vi ? "Số dư hiện tại" : "Current balance"}
              </span>
              <strong className="font-mono text-caption font-semibold tabular-nums text-foreground">
                {money(currentBalance)}
              </strong>
            </div>
            <div className="flex flex-col gap-0.5 px-3 py-2">
              <span className="text-micro text-muted-foreground">
                {vi ? "Vị thế đang mở" : "Open positions"}
              </span>
              <strong className="font-mono text-caption font-semibold tabular-nums text-foreground">
                {openCount}
              </strong>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={amountId}>
              {vi ? "Số dư mới (USD)" : "Target balance (USD)"}
            </Label>
            <Input
              id={amountId}
              inputMode="decimal"
              className="font-mono tabular-nums"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                demo.clearAdminError();
              }}
            />
            <BalancePresetChips
              activeCents={cents}
              onSelect={(preset) => {
                setAmount(String(preset));
                demo.clearAdminError();
              }}
            />
          </div>

          {errorMessage && (
            <Alert tone="warning" variant="plain">
              <Alert.Icon />
              <Alert.Description className="text-caption">{errorMessage}</Alert.Description>
            </Alert>
          )}
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="secondary" />}>
            {vi ? "Hủy" : "Cancel"}
          </Dialog.Close>
          <Button
            loading={demo.pending}
            disabled={!cents || cents > MAX_BALANCE_CENTS}
            onClick={async () => {
              const ok = await demo.send({ action: "balance", balance: cents });
              if (ok) {
                deskToast.success(
                  vi ? "Đã cập nhật số dư demo" : "Demo balance updated",
                  {
                    description: money(cents),
                    duration: 3500,
                  },
                );
                onOpenChange(false);
              }
            }}
          >
            {vi ? "Lưu số dư" : "Save balance"}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}

export function ResetAccountDialog({
  open,
  onOpenChange,
  data,
  vi,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: Snapshot;
  vi: boolean;
}) {
  const demo = useDemo()!;
  const { account, spec } = data;
  const amountId = useId();
  const levId = useId();
  const [amount, setAmount] = useState(String(account.initial / 100));
  const [lev, setLev] = useState<number>(
    account.settings?.[spec.symbol] ?? spec.leverage,
  );
  useEffect(() => {
    if (open) {
      setAmount(String(account.initial / 100));
      setLev(account.settings?.[spec.symbol] ?? spec.leverage);
    }
  }, [open, account.initial, account.settings, spec.symbol, spec.leverage]);
  const cents = scaled(amount);
  const leverageItems = spec.leverages.map((n) => ({
    value: String(n),
    label: `1:${n}`,
  }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        variant="inset"
        size="sm"
        aria-label={vi ? "Đặt lại tài khoản demo" : "Reset demo account"}
      >
        <Dialog.Header
          title={vi ? "Đặt lại tài khoản demo" : "Reset demo account"}
          description={
            vi
              ? "Tạo lại số dư và đòn bẩy mặc định cho phiên luyện tập."
              : "Restore starting balance and default leverage for practice."
          }
        />
        <Dialog.Body>
          <div className="grid gap-1.5">
            <Label htmlFor={amountId}>
              {vi ? "Vốn ban đầu (USD)" : "Starting balance (USD)"}
            </Label>
            <Input
              id={amountId}
              inputMode="decimal"
              className="font-mono tabular-nums"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <BalancePresetChips
              activeCents={cents}
              onSelect={(preset) => setAmount(String(preset))}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={levId}>{vi ? "Đòn bẩy" : "Leverage"}</Label>
            <Select
              items={leverageItems}
              value={String(lev)}
              onValueChange={(v) => v && setLev(Number(v))}
            >
              <Select.Trigger id={levId} size="md" className="font-mono tabular-nums">
                <Select.Value />
              </Select.Trigger>
              <Select.Content alignItemWithTrigger={false}>
                {spec.leverages.map((n) => (
                  <Select.Item key={n} value={String(n)} className="font-mono tabular-nums">
                    1:{n}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
          <Alert tone="warning" variant="plain">
            <Alert.Icon />
            <Alert.Description className="text-caption">
              {vi
                ? "Xác nhận sẽ xóa mọi vị thế, lệnh chờ và lịch sử demo trên máy chủ."
                : "Confirming clears all demo positions, orders and history on the server."}
            </Alert.Description>
          </Alert>
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="secondary" />}>
            {vi ? "Hủy" : "Cancel"}
          </Dialog.Close>
          <Button
            variant="destructive"
            loading={demo.pending}
            disabled={!cents || cents > 100_000_000_000}
            onClick={() =>
              demo
                .send({ action: "reset", initial: cents, leverage: lev })
                .then((ok) => {
                  if (ok) onOpenChange(false);
                })
            }
          >
            {vi ? "Xác nhận đặt lại" : "Confirm reset"}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
