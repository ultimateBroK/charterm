"use client";
import { useEffect, useId, useState } from "react";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  ClockIcon,
  FileTextIcon,
  HistoryIcon,
  InfoIcon,
  MinusIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RotateCcwIcon,
  RulerIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import { Gauge, GaugeTrack, GaugeArc, GaugeTicks } from "@/components/gauge";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Menu } from "@/components/panelui/menu";
import { Select } from "@/components/panelui/select";
import { Switch } from "@/components/panelui/switch";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";
import { useI18n } from "@/lib/i18n";
import { useDemo } from "@/lib/gate/use-demo";
import { DemoStatsDialog } from "@/components/gate/demo-stats-dialog";
import {
  PREPARE_SIGNAL_ORDER_EVENT,
  type PrepareSignalOrderDetail,
} from "@/lib/desk/signals-client";
import { deskToast } from "@/lib/ui/toaster";
import {
  demoLotPresets,
  demoMaxLot,
  digits,
  feeCents,
  formatCountdown,
  leverage,
  lotSizeFromRisk,
  lotSizeFromUsd,
  scaled,
  contractCents,
  overnight,
  type OrderSizeUnit,
  type Snapshot,
  type Ticket,
} from "@/lib/gate/demo";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const money = (n: number | null) =>
  n === null ? "—" : usd.format(n === 0 ? 0 : n / 100);
const color = (n: number | null) =>
  !n ? "" : n > 0 ? "text-bull" : "text-bear";
const time = (t: number) => new Date(t).toLocaleTimeString("en-GB");

export function DemoOrderSpace() {
  const demo = useDemo();
  const vi = useI18n().locale === "vi";
  if (!demo?.snapshot) {
    const message =
      demo?.reason === "loading"
        ? vi
          ? "Đang tải thông số hợp đồng…"
          : "Loading contract…"
        : demo?.reason === "contract"
          ? vi
            ? "Thiếu thông số hợp đồng. Kiểm tra kết nối API Gate chỉ đọc."
            : "No contract details. Check the Gate read-only connection."
          : demo?.reason === "symbol"
            ? vi
              ? "Mã này chưa có trên Gate CFD. Chọn mã khác trên biểu đồ."
              : "Not listed on Gate CFD. Select another chart symbol."
            : demo?.offline
              ? vi
                ? "Không kết nối được máy chủ demo"
                : "Demo server offline"
              : "Gate TradFi…";
    return (
      <div className="p-3">
        <Alert
          tone={demo?.offline || demo?.reason === "contract" ? "warning" : "info"}
          variant="plain"
        >
          <Alert.Icon />
          <Alert.Description className="text-caption">{message}</Alert.Description>
        </Alert>
      </div>
    );
  }
  return (
    <Tooltip.Provider>
      <OrderTicket key={demo.snapshot.spec.symbol} data={demo.snapshot} vi={vi} />
    </Tooltip.Provider>
  );
}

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

function BalanceDialog({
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

function ResetAccountDialog({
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

function ContractDetailsBody({
  spec,
  quote,
  maximum,
  precision,
  price,
  hoursTz,
  setHoursTz,
  formatBoundary,
  boundaryTs,
  vi,
}: {
  spec: Snapshot["spec"];
  quote: Snapshot["quote"];
  maximum: number;
  precision: number;
  price: (n?: number | null) => string;
  hoursTz: "local" | "server";
  setHoursTz: (tz: "local" | "server") => void;
  formatBoundary: (ts: number, tz: "local" | "server") => string;
  boundaryTs: number | null | undefined;
  vi: boolean;
}) {
  const rows: [string, string][] = [
    [
      vi ? "Quy mô hợp đồng" : "Contract size",
      String(spec.contract ?? 10 ** precision),
    ],
    ["Tick size", (1 / 10 ** precision).toFixed(precision)],
    [
      vi ? "Lot tối thiểu / tối đa" : "Min / Max lot",
      `${spec.min / 100} / ${maximum / 100}`,
    ],
    [vi ? "Bước khối lượng" : "Volume step", `${spec.step / 100} lot`],
    [vi ? "Khoảng cách tối thiểu" : "Min. distance", price(spec.distance)],
    [vi ? "Tiền thanh toán" : "Settlement", spec.currency ?? "USD"],
    ...(spec.currency && spec.currency !== "USD"
      ? ([[`${spec.currency} → USD`, String(spec.fx / 1e8)]] as [
          string,
          string,
        ][])
      : []),
    ["Commission / lot", money(spec.fee / 10000)],
    ...(spec.minimumFee
      ? ([[vi ? "Phí tối thiểu" : "Minimum fee", money(spec.minimumFee)]] as [
          string,
          string,
        ][])
      : []),
    [
      vi ? "Loại swap" : "Swap type",
      spec.percentage
        ? vi
          ? "Theo %"
          : "Percentage"
        : vi
          ? "Theo điểm"
          : "By Points",
    ],
    [
      "Swap B / S",
      [spec.long, spec.short]
        .map((r) => String(r / 1e6) + (spec.percentage ? "%" : ""))
        .join(" / "),
    ],
    [
      "Swap ×3",
      spec.triple
        ? (vi
            ? ["", "T2", "T3", "T4", "T5", "T6"]
            : ["", "Mon", "Tue", "Wed", "Thu", "Fri"])[spec.triple]
        : "—",
    ],
    [
      vi ? "Múi giờ" : "Time zone",
      `GMT${spec.offset >= 0 ? "+" : ""}${spec.offset}`,
    ],
    ["Stop-out", "50.00%"],
  ];
  const updatedText = spec.fetched
    ? new Date(spec.fetched).toLocaleString(vi ? "vi-VN" : "en-GB")
    : "27/12/2026";

  return (
    <div className="space-y-3 text-caption text-muted-foreground">
      {quote && (
        <div className="rounded-xl border border-border/65 bg-muted/30 dark:bg-white/[0.025] overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border/50 px-3 py-2">
            <strong className="font-sans text-caption font-semibold text-foreground">
              {vi ? "Trạng thái phiên" : "Session status"}
            </strong>
            <Tabs
              variant="segmented"
              value={hoursTz}
              onValueChange={(next) => {
                if (next === "local" || next === "server") setHoursTz(next);
              }}
              className="gap-0"
            >
              <Tabs.List aria-label={vi ? "Múi giờ phiên" : "Session timezone"} className="rounded-lg p-0.5">
                <Tabs.Trigger value="local" className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                  {vi ? "Giờ máy" : "Local"}
                </Tabs.Trigger>
                <Tabs.Trigger value="server" className="h-5.5 rounded-md px-2 font-mono text-micro font-medium">
                  GMT{spec.offset >= 0 ? "+" : ""}{spec.offset}
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs>
          </div>
          <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,0.75fr)_minmax(0,1.45fr)] divide-x divide-border/50 text-micro">
            <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
              <span className="font-sans text-muted-foreground truncate">
                {vi ? "Tài sản" : "Category"}
              </span>
              <span className="font-mono font-semibold text-foreground truncate">
                {quote.category ?? "CFD"}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
              <span className="font-sans text-muted-foreground truncate">
                {vi ? "Trạng thái" : "Status"}
              </span>
              <span
                className={
                  "inline-flex items-center gap-1 font-sans font-semibold truncate " +
                  (quote.open ? "text-bull" : "text-muted-foreground")
                }
              >
                <span
                  aria-hidden="true"
                  className={
                    "size-1.5 shrink-0 rounded-full " +
                    (quote.open ? "bg-bull" : "bg-muted-foreground")
                  }
                />
                {quote.open ? (vi ? "Đang mở" : "Open") : vi ? "Đóng cửa" : "Closed"}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
              <span className="font-sans text-muted-foreground truncate">
                {quote.open
                  ? vi
                    ? "Đóng lúc"
                    : "Closes at"
                  : vi
                    ? "Mở lại lúc"
                    : "Reopens at"}
              </span>
              <span
                className="font-mono font-semibold tabular-nums text-foreground whitespace-nowrap"
                title={
                  boundaryTs
                    ? `${formatBoundary(boundaryTs, hoursTz)}${hoursTz === "server" ? ` GMT${spec.offset >= 0 ? "+" : ""}${spec.offset}` : ""}`
                    : undefined
                }
              >
                {boundaryTs ? formatBoundary(boundaryTs, hoursTz) : "—"}
              </span>
            </div>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 rounded-xl border border-border/60 bg-muted/20 dark:bg-white/[0.015] overflow-hidden">
        {rows.map(([rowLabel, value], idx) => (
          <div
            key={rowLabel}
            className={
              "flex items-center justify-between gap-2 px-3 py-2 text-micro border-b border-border/45 " +
              (idx % 2 === 0 ? "sm:border-r sm:border-border/45" : "")
            }
          >
            <span className="font-sans text-muted-foreground shrink-0">{rowLabel}</span>
            <span className="font-mono font-medium tabular-nums text-foreground text-right truncate">
              {value}
            </span>
          </div>
        ))}
        <div className="sm:col-span-2 flex items-center justify-between gap-2 px-3 py-1.5 text-micro bg-muted/25 dark:bg-white/[0.02]">
          <span className="font-sans text-muted-foreground">{vi ? "Cập nhật" : "Updated"}</span>
          <span className="font-mono tabular-nums text-muted-foreground">{updatedText}</span>
        </div>
      </div>
    </div>
  );
}

function OrderTicket({ data, vi }: { data: Snapshot; vi: boolean }) {
  const demo = useDemo()!;
  const { spec, quote, account } = data;
  const symbol = spec.symbol;
  const lev = leverage(account, spec);
  const precision = spec.digits ?? digits(symbol);
  const price = (n?: number | null) =>
    n == null ? "—" : (n / 10 ** precision).toFixed(precision);
  const locked = [...account.positions, ...account.pending].some(
    (o) => o.symbol === symbol,
  );
  const maximum = demoMaxLot(spec);
  const step = Math.max(1, spec.distance);
  const targetInputId = useId();
  const slInputId = useId();
  const tpInputId = useId();

  const statusText = demo.offline
    ? vi
      ? "Mất kết nối"
      : "Offline"
    : !quote
      ? vi
        ? "Đợi giá Gate"
        : "Waiting for Gate"
      : !quote.open
        ? vi
          ? "Đóng cửa"
          : "Closed"
        : !data.live
          ? vi
            ? "Giá cũ hoặc tạm ngưng"
            : "Stale or suspended"
          : quote.mode === "3"
            ? vi
              ? "Chỉ đóng"
              : "Close only"
            : vi
              ? "Hạn chế chiều lệnh"
              : "Restricted side";

  const [side, setSide] = useState<Ticket["side"]>("buy");
  const [kind, setKind] = useState<"market" | "limit" | "stop">("market");
  const limit = kind !== "market";
  const [points, setPoints] = useState(false);
  const [sizeUnit, setSizeUnit] = useState<OrderSizeUnit>("lots");
  const [lots, setLots] = useState((spec.min / 100).toFixed(2));
  const [usdInput, setUsdInput] = useState("");
  const [hoursTz, setHoursTz] = useState<"local" | "server">("local");
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [statsDialogOpen, setStatsDialogOpen] = useState(false);
  const [balanceDialogOpen, setBalanceDialogOpen] = useState(false);
  const [clearHistoryDialogOpen, setClearHistoryDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [target, setTarget] = useState("");
  const [sl, setSl] = useState("");
  const [tp, setTp] = useState("");
  const [notice, setNotice] = useState("");
  const [nowMs, setNowMs] = useState(() => data.now);

  const boundaryTs = quote?.open ? quote.until : quote?.reopens;
  useEffect(() => {
    setNowMs(data.now);
  }, [data.now]);
  useEffect(() => {
    if (!boundaryTs || boundaryTs <= Date.now() - 5000) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [boundaryTs]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPrepare = (e: Event) => {
      const detail = (e as CustomEvent<PrepareSignalOrderDetail | undefined>).detail;
      if (!detail || detail.symbol.toUpperCase() !== symbol.toUpperCase()) return;
      setSide(detail.direction === "SELL" ? "sell" : "buy");
      setPoints(false);
      if (Number.isFinite(detail.entryPrice) && detail.entryPrice > 0) {
        setKind("limit");
        setTarget(detail.entryPrice.toFixed(precision));
      } else {
        setKind("market");
        setTarget("");
      }
      if (Number.isFinite(detail.stopLoss) && detail.stopLoss > 0) {
        setSl(detail.stopLoss.toFixed(precision));
      }
      if (Number.isFinite(detail.takeProfit1) && detail.takeProfit1 > 0) {
        setTp(detail.takeProfit1.toFixed(precision));
      }
      setNotice(
        vi
          ? "Đã điền sẵn mức Entry / SL / TP từ tín hiệu."
          : "Prefilled Entry / SL / TP from signal.",
      );
    };
    window.addEventListener(PREPARE_SIGNAL_ORDER_EVENT, onPrepare);
    return () => window.removeEventListener(PREPARE_SIGNAL_ORDER_EVENT, onPrepare);
  }, [symbol, precision, vi]);

  const buy = side === "buy";
  const ticks = (raw: string) => scaled(raw, precision);
  const marketEntry = (buy ? quote?.ask : quote?.bid) ?? 0;
  const dir = buy ? 1 : -1;
  const entry = limit ? ticks(target) : marketEntry;
  const size =
    sizeUnit === "lots"
      ? scaled(lots)
      : lotSizeFromUsd(spec, entry, lev, scaled(usdInput), sizeUnit, maximum);
  const level = (v: string, sign: number) =>
    !v
      ? null
      : !points
        ? ticks(v)
        : scaled(v, 0)
          ? entry + sign * dir * scaled(v, 0)
          : 0;
  const ticket = {
    side,
    size,
    symbol,
    limit: limit ? entry : null,
    stop: kind === "stop",
    sl: level(sl, -1),
    tp: level(tp, 1),
  };
  const validSize =
    size >= spec.min && size <= maximum && (size - spec.min) % spec.step === 0;
  const fee = feeCents(spec, size);
  const margin =
    entry && validSize ? contractCents(spec, entry, size, lev) : null;
  const spread =
    quote && validSize
      ? contractCents(spec, quote.ask - quote.bid, size)
      : null;
  const spreadTicks = quote ? quote.ask - quote.bid : null;
  const opposite = buy ? quote?.bid : quote?.ask;
  const presets = demoLotPresets(spec, maximum);
  const marginPercents = [10, 25, 50, 100] as const;
  const freeMargin = data.totals?.free ?? 0;
  const equityBase = data.totals?.equity ?? 0;
  const pnl = (p: number) => contractCents(spec, (p - entry) * dir, size) - fee;

  const switchSizeUnit = (next: OrderSizeUnit) => {
    if (next === sizeUnit) return;
    if (next === "lots") {
      if (size >= spec.min) setLots((size / 100).toFixed(2));
    } else if (entry && validSize) {
      const targetCents =
        next === "cost"
          ? contractCents(spec, entry, size, lev) + fee
          : contractCents(spec, entry, size);
      setUsdInput((targetCents / 100).toFixed(2));
    } else {
      setUsdInput("");
    }
    setSizeUnit(next);
    setNotice("");
  };
  const applyFreeMarginPct = (pct: number) => {
    if (freeMargin <= 0 || !entry) return;
    const budgetCents = Math.floor((freeMargin * pct) / 100);
    // Reserve immediate opening spread cost on market orders so 100% free margin fills server-side.
    let nextLots = lotSizeFromUsd(
      spec,
      entry,
      lev,
      budgetCents,
      "cost",
      maximum,
    );
    if (!limit && quote && quote.ask > quote.bid) {
      while (nextLots >= spec.min) {
        const required =
          contractCents(spec, entry, nextLots, lev) +
          feeCents(spec, nextLots) +
          contractCents(spec, quote.ask - quote.bid, nextLots);
        if (required <= budgetCents) break;
        nextLots -= spec.step;
      }
      if (nextLots < spec.min) nextLots = 0;
    }
    const effectiveBudget =
      !limit && nextLots >= spec.min
        ? contractCents(spec, entry, nextLots, lev) + feeCents(spec, nextLots)
        : budgetCents;
    setSizeUnit("cost");
    setUsdInput((effectiveBudget / 100).toFixed(2));
    if (nextLots >= spec.min) setLots((nextLots / 100).toFixed(2));
    setNotice("");
  };
  const formatBoundary = (ts: number, tz: "local" | "server") => {
    if (tz === "local") {
      return new Date(ts).toLocaleString(vi ? "vi-VN" : "en-GB", {
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      });
    }
    const shifted = new Date(ts + spec.offset * 3_600_000);
    return shifted.toLocaleString(vi ? "vi-VN" : "en-GB", {
      timeZone: "UTC",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
    });
  };
  const countdownText =
    boundaryTs && boundaryTs > nowMs
      ? formatCountdown(boundaryTs - nowMs)
      : null;
  const isMarketOpen = data.live && !demo.offline;
  const errors: Record<string, string> = {
    unavailable:
      data.live && quote?.mode === "4"
        ? vi
          ? "Giá đã thay đổi. Kiểm tra lại lệnh."
          : "Quote changed. Review order."
        : statusText,
    size: !validSize
      ? size > maximum
        ? vi
          ? `Khối lượng tối đa ${maximum / 100} lot cho ${symbol}`
          : `Maximum volume is ${maximum / 100} lot for ${symbol}`
        : size > 0 && size < spec.min
          ? vi
            ? `Khối lượng tối thiểu ${spec.min / 100} lot`
            : `Minimum volume is ${spec.min / 100} lot`
          : vi
            ? `Khối lượng phải theo bước ${spec.step / 100} lot`
            : `Volume must match ${spec.step / 100} lot step`
      : vi
        ? "Máy chủ từ chối khối lượng này (kiểm tra giới hạn hợp đồng)"
        : "Server rejected this volume (check contract limit)",
    limit: vi ? "Giá chờ sai chiều hoặc quá gần" : "Invalid trigger distance",
    levels: vi ? "Kiểm tra khoảng cách SL/TP" : "Invalid SL/TP distance",
    margin: vi ? "Không đủ ký quỹ sau phí" : "Insufficient free margin",
    changed: vi
      ? "Tài khoản đã thay đổi. Kiểm tra lại trước khi gửi."
      : "Account changed. Review before retrying.",
    capacity: vi ? "Tối đa 300 lệnh" : "300 orders maximum",
    symbol: vi ? "Kiểm tra mã CFD đang chọn" : "Check selected CFD",
    leverage: vi
      ? "Đóng lệnh trên mã này trước khi đổi đòn bẩy"
      : "Close this symbol’s orders before changing leverage",
  };
  const stopBase = ticket.limit ?? opposite ?? 0;
  const badLimit =
    limit &&
    (!entry || (marketEntry - entry) * dir * (ticket.stop ? -1 : 1) < step);
  const badStops =
    (sl &&
      (!ticket.sl || ticket.sl <= 0 || (stopBase - ticket.sl) * dir < step)) ||
    (tp &&
      (!ticket.tp || ticket.tp <= 0 || (ticket.tp - stopBase) * dir < step));
  const convertProtection = (asPoints: boolean) => {
    if (points === asPoints) return;
    // Preserve the same price levels. Invalid or incomplete inputs must
    // never silently discard a protective order.
    if (
      (sl || tp) &&
      (!entry ||
        badStops ||
        (asPoints &&
          ((ticket.sl !== null && (entry - ticket.sl) * dir <= 0) ||
            (ticket.tp !== null && (ticket.tp - entry) * dir <= 0))))
    ) {
      setNotice(
        vi
          ? "Kiểm tra giá vào và TP/SL trước khi đổi đơn vị."
          : "Check entry and TP/SL before switching units.",
      );
      return;
    }
    const convert = (v: number | null) =>
      v == null ? "" : asPoints ? String(Math.abs(v - entry)) : price(v);
    setSl(convert(ticket.sl));
    setTp(convert(ticket.tp));
    setPoints(asPoints);
    setNotice("");
  };
  const issue =
    demo.chart !== symbol
      ? "symbol"
      : !data.live ||
          demo.offline ||
          !(quote?.mode === "4" || quote?.mode === (buy ? "1" : "2"))
        ? "unavailable"
        : !validSize
          ? "size"
          : badLimit
            ? "limit"
            : badStops
              ? "levels"
              : null;

  async function submit() {
    if (!issue && (await demo.send({ action: "place", ticket }))) {
      setNotice("");
    }
  }

  const leverageItems = spec.leverages.map((n) => ({
    value: String(n),
    label: `1:${n}`,
  }));
  const unitLabel = (u: OrderSizeUnit) =>
    u === "lots"
      ? "Lot"
      : u === "value"
        ? vi
          ? "Giá trị (USD)"
          : "Value (USD)"
        : vi
          ? "Ký quỹ (USD)"
          : "Cost (USD)";

  const feedbackMessage = issue
    ? errors[issue]
    : demo.error
      ? (errors[demo.error] ??
        (vi ? "Không gửi được lệnh" : "Request failed"))
      : notice;
  const feedbackTone = "warning";

  return (
    <div
      className="flex min-h-0 flex-col gap-3 overflow-y-auto px-3 py-2.5 text-body scrollbar-thin [&>*]:shrink-0"
      onChange={() => setNotice("")}
    >
      {/* Header: Symbol, Live Status, Leverage, Info, Options */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <strong className="shrink-0 font-mono text-heading font-bold tracking-tight text-foreground">
            {symbol}
          </strong>
          <span
            className={
              "inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-micro font-medium leading-none " +
              (demo.offline
                ? "bg-warn/12 text-warn"
                : isMarketOpen
                  ? "bg-bull/12 text-bull"
                  : "bg-muted text-muted-foreground")
            }
          >
            <span
              aria-hidden="true"
              className={
                "size-1.5 rounded-full " +
                (demo.offline ? "bg-warn" : isMarketOpen ? "bg-bull" : "bg-muted-foreground")
              }
            />
            {isMarketOpen ? (vi ? "Mở" : "Open") : statusText}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Select
            items={leverageItems}
            value={String(lev)}
            disabled={locked || demo.pending || spec.leverages.length === 1}
            onValueChange={(v) => {
              if (v) {
                void demo.send({ action: "leverage", leverage: Number(v) });
              }
            }}
          >
            <Tooltip>
              <Tooltip.Trigger
                render={
                  <Select.Trigger
                    variant="pill"
                    size="sm"
                    aria-label={vi ? "Đòn bẩy hợp đồng" : "Contract leverage"}
                    className="h-7 gap-1 px-2 font-mono text-caption tabular-nums"
                  />
                }
              >
                <Select.Value />
              </Tooltip.Trigger>
              <Tooltip.Content variant="outline">
                {locked
                  ? vi
                    ? "Đóng lệnh trước khi đổi đòn bẩy"
                    : "Close orders before changing leverage"
                  : vi
                    ? "Đòn bẩy hợp đồng"
                    : "Contract leverage"}
              </Tooltip.Content>
            </Tooltip>
            <Select.Content align="end" alignItemWithTrigger={false}>
              <Select.Group>
                <Select.GroupLabel>
                  {vi ? "Chọn đòn bẩy" : "Select leverage"}
                </Select.GroupLabel>
                {spec.leverages.map((n) => (
                  <Select.Item
                    key={n}
                    value={String(n)}
                    className="font-mono tabular-nums"
                  >
                    1:{n}
                  </Select.Item>
                ))}
              </Select.Group>
            </Select.Content>
          </Select>

          <Tooltip>
            <Tooltip.Trigger
              render={
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={vi ? "Thông số hợp đồng" : "Contract details"}
                  onClick={() => setDetailsDialogOpen(true)}
                  className="text-muted-foreground hover:text-foreground"
                />
              }
            >
              <InfoIcon className="size-3.5" />
            </Tooltip.Trigger>
            <Tooltip.Content variant="outline">
              {vi ? `Thông số ${symbol}` : `${symbol} specs`}
            </Tooltip.Content>
          </Tooltip>

          <Menu>
            <Tooltip>
              <Tooltip.Trigger
                render={
                  <Menu.Trigger
                    render={
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        aria-label={vi ? "Tùy chọn demo" : "Demo options"}
                      />
                    }
                  />
                }
              >
                <MoreHorizontalIcon />
              </Tooltip.Trigger>
              <Tooltip.Content variant="outline">
                {vi ? "Tùy chọn hợp đồng & tài khoản" : "Contract & account menu"}
              </Tooltip.Content>
            </Tooltip>
            <Menu.Content align="end">
              <Menu.Item onClick={() => setDetailsDialogOpen(true)}>
                <FileTextIcon />
                {vi ? "Thông số hợp đồng" : "Contract details"}
              </Menu.Item>
              <Menu.Sub>
                <Menu.SubTrigger
                  end={
                    <Menu.Badge>
                      {sizeUnit === "lots"
                        ? "Lot"
                        : sizeUnit === "value"
                          ? "USD"
                          : "Cost"}
                    </Menu.Badge>
                  }
                >
                  <RulerIcon />
                  {vi ? "Đơn vị khối lượng" : "Order unit"}
                </Menu.SubTrigger>
                <Menu.SubContent>
                  <Menu.RadioGroup
                    value={sizeUnit}
                    onValueChange={(v) => switchSizeUnit(v as OrderSizeUnit)}
                  >
                    {(["lots", "value", "cost"] as const).map((u) => (
                      <Menu.RadioItem key={u} value={u}>
                        {unitLabel(u)}
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.SubContent>
              </Menu.Sub>
              <Menu.Separator />
              <Menu.Item onClick={() => setStatsDialogOpen(true)}>
                <TrendingUpIcon />
                {vi ? "Thống kê & Shadow Audit" : "Analytics & Shadow Audit"}
              </Menu.Item>
              <Menu.Item onClick={() => setBalanceDialogOpen(true)}>
                <WalletIcon />
                {vi ? "Cấu hình số dư demo" : "Configure demo balance"}
              </Menu.Item>
              <Menu.Item
                disabled={account.history.length === 0}
                onClick={() => setClearHistoryDialogOpen(true)}
              >
                <HistoryIcon />
                {vi ? "Xoá lịch sử trade" : "Reset trade history"}
              </Menu.Item>
              <Menu.Item
                variant="destructive"
                onClick={() => setResetDialogOpen(true)}
              >
                <RotateCcwIcon />
                {vi ? "Đặt lại tài khoản demo" : "Reset demo account"}
              </Menu.Item>
            </Menu.Content>
          </Menu>
        </div>
      </div>

      {/* Dialogs */}
      <DemoStatsDialog
        open={statsDialogOpen}
        onOpenChange={setStatsDialogOpen}
        data={data}
        vi={vi}
      />
      <BalanceDialog
        open={balanceDialogOpen}
        onOpenChange={setBalanceDialogOpen}
        data={data}
        vi={vi}
      />
      <ClearHistoryDialog
        open={clearHistoryDialogOpen}
        onOpenChange={setClearHistoryDialogOpen}
        data={data}
        vi={vi}
      />
      <ResetAccountDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        data={data}
        vi={vi}
      />
      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <Dialog.Content
          variant="inset"
          size="md"
          aria-label={vi ? "Thông số hợp đồng" : "Contract details"}
          className="sm:max-w-[500px]"
        >
          <Dialog.Header
            title={`${vi ? "Thông số hợp đồng" : "Contract details"}: ${symbol}`}
            description={
              quote?.category
                ? `CFD (${quote.category})`
                : "TradFi CFD"
            }
          />
          <Dialog.Body>
            <ContractDetailsBody
              spec={spec}
              quote={quote}
              maximum={maximum}
              precision={precision}
              price={price}
              hoursTz={hoursTz}
              setHoursTz={setHoursTz}
              formatBoundary={formatBoundary}
              boundaryTs={boundaryTs}
              vi={vi}
            />
          </Dialog.Body>
          <Dialog.Footer>
            <Dialog.Close render={<Button variant="secondary" />}>
              {vi ? "Đóng" : "Close"}
            </Dialog.Close>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>

      {/* Quiet Hairline Day Stats Strip */}
      {quote &&
        (quote.change != null || quote.high != null || quote.openPrice != null) && (
          <div className="grid grid-cols-4 divide-x divide-border/45 border-y border-border/50 py-1.5 font-mono text-micro tabular-nums">
            <div className="flex flex-col gap-0.5 pr-2 min-w-0">
              <span className="font-sans text-muted-foreground truncate">{vi ? "Mở" : "Open"}</span>
              <span className="text-foreground font-medium truncate">{price(quote.openPrice)}</span>
            </div>
            <div className="flex flex-col gap-0.5 px-2 min-w-0">
              <span className="font-sans text-muted-foreground truncate">{vi ? "Cao" : "High"}</span>
              <span className="text-foreground font-medium truncate">{price(quote.high)}</span>
            </div>
            <div className="flex flex-col gap-0.5 px-2 min-w-0">
              <span className="font-sans text-muted-foreground truncate">{vi ? "Thấp" : "Low"}</span>
              <span className="text-foreground font-medium truncate">{price(quote.low)}</span>
            </div>
            <div className="flex flex-col gap-0.5 pl-2 min-w-0 text-right">
              <span className="font-sans text-muted-foreground truncate">{vi ? "24h" : "Chg"}</span>
              <strong className={"font-semibold truncate " + color(quote.change ?? null)}>
                {quote.change != null ? `${quote.change > 0 ? "+" : ""}${quote.change.toFixed(2)}%` : "—"}
              </strong>
            </div>
          </div>
        )}

      {/* Order Type: PanelUI segmented tabs */}
      <Tabs
        variant="segmented"
        value={kind}
        onValueChange={(next) => {
          if (!next) return;
          setKind(next as "market" | "limit" | "stop");
          setTarget("");
          setNotice("");
        }}
        className="gap-0"
      >
        <Tabs.List
          aria-label={vi ? "Loại lệnh" : "Order type"}
          className="grid w-full grid-cols-3 rounded-xl"
        >
          {(["market", "limit", "stop"] as const).map((l) => (
            <Tabs.Trigger
              key={l}
              value={l}
              className="h-7 rounded-lg px-2 font-sans text-caption font-medium"
            >
              {l === "stop"
                ? "Stop"
                : l === "limit"
                  ? vi
                    ? "Giới hạn"
                    : "Limit"
                  : vi
                    ? "Thị trường"
                    : "Market"}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs>

      {/* Buy / Spread / Sell Quote Selector */}
      <div className="grid gap-1.5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-1.5">
          <button
            type="button"
            aria-pressed={side === "sell"}
            onClick={() => {
              setSide("sell");
              setNotice("");
            }}
            className={
              "group flex min-h-[3.375rem] h-auto py-1.5 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-2 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-bear/50 " +
              (side === "sell"
                ? "border-bear bg-bear/14 text-bear"
                : "border-border/65 bg-muted/25 text-muted-foreground hover:border-bear/45 hover:bg-bear/8 hover:text-bear")
            }
          >
            <span className="inline-flex items-center gap-0.5 font-sans text-micro font-medium leading-none">
              <ArrowDownRightIcon className="size-3" />
              {vi ? "Bán (Bid)" : "Sell (Bid)"}
            </span>
            <strong className="font-mono text-heading font-bold tabular-nums leading-tight text-foreground group-aria-pressed:text-bear">
              {price(quote?.bid)}
            </strong>
          </button>

          <Tooltip>
            <Tooltip.Trigger
              render={
                <div
                  tabIndex={0}
                  className="flex min-w-10 flex-col items-center justify-center px-1 text-center font-mono text-micro tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                />
              }
            >
              <span className="text-micro leading-none text-muted-foreground">SPD</span>
              <strong className="mt-0.5 leading-none font-semibold text-foreground/90">
                {spreadTicks != null ? spreadTicks : "—"}
              </strong>
            </Tooltip.Trigger>
            <Tooltip.Content variant="outline">
              {spreadTicks != null
                ? `Spread: ${price(spreadTicks)} (${spreadTicks} pts)`
                : "Spread"}
            </Tooltip.Content>
          </Tooltip>

          <button
            type="button"
            aria-pressed={side === "buy"}
            onClick={() => {
              setSide("buy");
              setNotice("");
            }}
            className={
              "group flex min-h-[3.375rem] h-auto py-1.5 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-2 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-bull/50 " +
              (side === "buy"
                ? "border-bull bg-bull/14 text-bull"
                : "border-border/65 bg-muted/25 text-muted-foreground hover:border-bull/45 hover:bg-bull/8 hover:text-bull")
            }
          >
            <span className="inline-flex items-center gap-0.5 font-sans text-micro font-medium leading-none">
              <ArrowUpRightIcon className="size-3" />
              {vi ? "Mua (Ask)" : "Buy (Ask)"}
            </span>
            <strong className="font-mono text-heading font-bold tabular-nums leading-tight text-foreground group-aria-pressed:text-bull">
              {price(quote?.ask)}
            </strong>
          </button>
        </div>
        <div className="flex items-center justify-between px-0.5 font-mono text-micro tabular-nums text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <span>{vi ? "Chênh lệch" : "Spread"} {quote ? price(quote.ask - quote.bid) : "—"}</span>
            {countdownText && (
              <span
                className="inline-flex items-center gap-1 text-muted-foreground"
                title={
                  quote?.open
                    ? vi
                      ? "Đóng phiên sau"
                      : "Closes in"
                    : vi
                      ? "Mở lại sau"
                      : "Opens in"
                }
              >
                <ClockIcon className="size-3 shrink-0 opacity-75" />
                {countdownText}
              </span>
            )}
          </span>
          <span>{quote ? time(quote.at) : statusText}</span>
        </div>
      </div>

      {/* Pending Trigger / Limit Price */}
      {limit && (
        <div className="flex items-end gap-2">
          <div className="grid min-w-0 flex-1 gap-1">
            <Label htmlFor={targetInputId} className="text-caption">
              {ticket.stop
                ? vi
                  ? "Giá kích hoạt"
                  : "Stop price"
                : vi
                  ? "Giá giới hạn"
                  : "Limit price"}
            </Label>
            <Input
              id={targetInputId}
              inputMode="decimal"
              className="font-mono tabular-nums"
              value={target}
              placeholder={price(marketEntry)}
              onChange={(e) => setTarget(e.target.value)}
            />
          </div>
          <Button
            variant="outline"
            size="md"
            disabled={!marketEntry}
            onClick={() =>
              setTarget(
                price(marketEntry + dir * (ticket.stop ? 1 : -1) * step),
              )
            }
          >
            {vi ? "Gần nhất" : "Nearest"}
          </Button>
        </div>
      )}

      {/* Order Size & Unit Selector */}
      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2 text-caption">
          <Label htmlFor="demo-lots" className="text-caption font-medium text-foreground/90">
            {sizeUnit === "lots"
              ? vi
                ? "Khối lượng"
                : "Size"
              : sizeUnit === "value"
                ? vi
                  ? "Giá trị lệnh"
                  : "Value"
                : vi
                  ? "Ký quỹ"
                  : "Cost"}
          </Label>
          <Tabs
            variant="segmented"
            value={sizeUnit}
            onValueChange={(next) => next && switchSizeUnit(next as OrderSizeUnit)}
            className="gap-0"
          >
            <Tabs.List aria-label={vi ? "Đơn vị khối lượng" : "Order unit"} className="rounded-lg p-0.5">
              {(
                [
                  ["lots", "Lot"],
                  ["value", vi ? "Giá trị" : "Value"],
                  ["cost", vi ? "Ký quỹ" : "Cost"],
                ] as const
              ).map(([u, text]) => (
                <Tabs.Trigger key={u} value={u} className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                  {text}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs>
        </div>

        {sizeUnit === "lots" ? (
          <>
            <Input.Group size="md" className="rounded-xl">
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={vi ? "Giảm" : "Decrease"}
                disabled={size <= spec.min}
                className="ms-1 size-7 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setLots(
                    (Math.max(spec.min, size - spec.step) / 100).toFixed(2),
                  );
                  setNotice("");
                }}
              >
                <MinusIcon className="size-3.5" />
              </Button>
              <Input
                id="demo-lots"
                inputMode="decimal"
                className="text-center font-mono text-sm font-semibold tabular-nums placeholder:font-sans"
                value={lots}
                onChange={(e) => setLots(e.target.value)}
              />
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={vi ? "Tăng" : "Increase"}
                disabled={size >= maximum}
                className="me-1 size-7 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setLots(
                    (
                      Math.min(maximum, Math.max(spec.min, size + spec.step)) /
                      100
                    ).toFixed(2),
                  );
                  setNotice("");
                }}
              >
                <PlusIcon className="size-3.5" />
              </Button>
            </Input.Group>
            <div className="grid grid-cols-4 gap-1">
              {presets.map((n) => (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  key={n}
                  aria-pressed={size === n}
                  className={
                    "h-6 rounded-lg font-mono text-micro tabular-nums " +
                    (size === n
                      ? "border-primary/45 bg-primary/12 text-primary font-semibold"
                      : "border-border/60 text-muted-foreground hover:text-foreground")
                  }
                  onClick={() => {
                    setLots((n / 100).toFixed(2));
                    setNotice("");
                  }}
                >
                  {(n / 100).toFixed(2)}
                </Button>
              ))}
            </div>
          </>
        ) : (
          <>
            <Input.Group size="md" className="rounded-xl">
              <Input.Addon align="start" className="font-mono text-caption text-muted-foreground">
                $
              </Input.Addon>
              <Input
                id="demo-lots"
                inputMode="decimal"
                placeholder={sizeUnit === "cost" ? "100.00" : "10000.00"}
                className="font-mono text-sm font-semibold tabular-nums placeholder:font-sans placeholder:font-normal"
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
              />
              <Input.Addon align="end" className="font-mono text-micro tabular-nums text-muted-foreground">
                ≈ {validSize ? (size / 100).toFixed(2) : "0.00"} lot
              </Input.Addon>
            </Input.Group>
            <div className="grid grid-cols-4 gap-1">
              {marginPercents.map((pct) => (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  key={pct}
                  disabled={freeMargin <= 0 || !entry}
                  className="h-6 rounded-lg border-border/60 font-mono text-micro tabular-nums text-muted-foreground hover:text-foreground"
                  onClick={() => applyFreeMarginPct(pct)}
                >
                  {pct}%
                </Button>
              ))}
            </div>
          </>
        )}

        <div className="flex justify-between font-mono text-micro tabular-nums text-muted-foreground">
          <span>
            {spec.min / 100}–{maximum / 100} lot
          </span>
          <span>
            {vi ? "Bước" : "Step"} {spec.step / 100}
          </span>
        </div>
      </div>

      {/* TP / SL Section */}
      <div className="grid gap-1.5 border-t border-border/50 pt-2.5">
        <div className="flex items-center justify-between gap-2 text-caption">
          <div className="flex items-center gap-2">
            <strong className="font-medium text-foreground/90">TP / SL</strong>
            {(sl || tp) && (
              <button
                type="button"
                className="text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                onClick={() => {
                  setSl("");
                  setTp("");
                  setNotice("");
                }}
              >
                {vi ? "Xóa" : "Clear"}
              </button>
            )}
          </div>
          <Tabs
            variant="segmented"
            value={points ? "points" : "price"}
            onValueChange={(next) => next && convertProtection(next === "points")}
            className="gap-0"
          >
            <Tabs.List aria-label={vi ? "Đơn vị TP/SL" : "TP/SL unit"} className="rounded-lg p-0.5">
              <Tabs.Trigger value="price" className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                {vi ? "Giá" : "Price"}
              </Tabs.Trigger>
              <Tabs.Trigger value="points" className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                {vi ? "Điểm" : "Points"}
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-1">
            <Label htmlFor={slInputId} className="inline-flex items-center gap-1.5 text-micro text-muted-foreground">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bear" />
              {vi ? "Cắt lỗ" : "Stop loss"}
            </Label>
            <Input.Group size="md" className="rounded-xl">
              <Input
                id={slInputId}
                inputMode="decimal"
                className="font-mono text-caption font-semibold tabular-nums placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75"
                placeholder={points ? (vi ? "Điểm" : "Points") : (vi ? "Giá SL" : "SL price")}
                value={sl}
                onChange={(e) => setSl(e.target.value)}
              />
            </Input.Group>
          </div>
          <div className="grid gap-1">
            <Label htmlFor={tpInputId} className="inline-flex items-center gap-1.5 text-micro text-muted-foreground">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bull" />
              {vi ? "Chốt lời" : "Take profit"}
            </Label>
            <Input.Group size="md" className="rounded-xl">
              <Input
                id={tpInputId}
                inputMode="decimal"
                className="font-mono text-caption font-semibold tabular-nums placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75"
                placeholder={points ? (vi ? "Điểm" : "Points") : (vi ? "Giá TP" : "TP price")}
                value={tp}
                onChange={(e) => setTp(e.target.value)}
              />
            </Input.Group>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-micro text-muted-foreground shrink-0">
            {vi ? "Tính lot theo rủi ro" : "Risk sizing"}
          </span>
          <div className="flex items-center gap-1">
            {([0.25, 0.5, 1] as const).map((pct) => {
              const hasValidRiskSl =
                Boolean(entry && ticket.sl && ticket.sl > 0 && ticket.sl !== entry && !badStops);
              const computed = hasValidRiskSl
                ? lotSizeFromRisk(spec, entry, ticket.sl!, equityBase, pct, lev, freeMargin, maximum)
                : 0;
              return (
                <Button
                  key={pct}
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={!hasValidRiskSl || computed <= 0}
                  title={
                    !hasValidRiskSl
                      ? vi
                        ? "Nhập SL hợp lệ để tự tính lot theo % rủi ro"
                        : "Enter a valid SL to size lot by equity risk %"
                      : computed <= 0
                        ? vi
                          ? "Ngân sách rủi ro nhỏ hơn lot tối thiểu"
                          : "Risk budget is below minimum lot"
                        : `${pct}% = ${(computed / 100).toFixed(2)} lot`
                  }
                  onClick={() => {
                    if (computed <= 0) return;
                    setSizeUnit("lots");
                    setLots((computed / 100).toFixed(2));
                    setNotice("");
                  }}
                  className="h-5 px-1.5 font-mono text-micro tabular-nums text-muted-foreground hover:text-foreground"
                >
                  {pct}%
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Flat Hairline Order Summary */}
      <div className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-border/50 pt-2.5 text-micro text-muted-foreground">
        <span>{vi ? "Khả dụng" : "Available"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {money(data.totals?.free ?? null)}
        </span>
        <span>{vi ? "Giá trị lệnh" : "Notional"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {entry && validSize ? money(contractCents(spec, entry, size)) : "—"}
        </span>
        <span>{vi ? "Ký quỹ dự kiến" : "Est. margin"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {money(margin)}
        </span>
        <span>{vi ? "Chi phí spread" : "Spread cost"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {money(spread)}
        </span>
        <span>Commission</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {validSize ? money(fee) : "—"}
        </span>
        <span>Swap / {vi ? "đêm" : "night"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {validSize && opposite
            ? money(overnight(spec, buy, size, opposite))
            : "—"}
        </span>
        {!!entry &&
          validSize &&
          !badStops &&
          [ticket.sl, ticket.tp].map((v, i) =>
            v ? (
              <div className="contents" key={i}>
                <span>
                  {i ? "TP" : "SL"} {price(v)}
                </span>
                <span
                  className={
                    "text-right font-mono font-semibold tabular-nums " + color(pnl(v))
                  }
                >
                  {money(pnl(v))}
                  {equityBase > 0
                    ? ` (${((pnl(v) / equityBase) * 100).toFixed(2)}%)`
                    : ""}
                </span>
              </div>
            ) : null,
          )}
        {!!entry &&
          validSize &&
          !badStops &&
          !!ticket.sl &&
          !!ticket.tp &&
          pnl(ticket.sl) < 0 &&
          pnl(ticket.tp) > 0 && (
            <>
              <span>{vi ? "Rủi ro / lợi nhuận" : "Risk / reward"}</span>
              <span className="text-right font-mono font-semibold tabular-nums text-bull">
                1 : {(pnl(ticket.tp) / -pnl(ticket.sl)).toFixed(2)}
              </span>
            </>
          )}
      </div>

      {/* Precision Primary Submit Button */}
      <Button
        size="lg"
        fullWidth
        loading={demo.pending}
        className={
          "h-10 rounded-xl! font-semibold disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 " +
          (buy
            ? "border-bull/40 bg-bull text-bull-foreground hover:not-disabled:bg-bull/90"
            : "border-bear/40 bg-bear text-bear-foreground hover:not-disabled:bg-bear/90")
        }
        disabled={!!issue || demo.pending}
        onClick={submit}
      >
        {buy ? (vi ? "Mua" : "Buy") : vi ? "Bán" : "Sell"} {symbol}
        {ticket.stop ? " Stop" : limit ? " Limit" : ""} Demo
      </Button>

      {/* Inline Feedback Alert */}
      {feedbackMessage && (
        <Alert tone={feedbackTone} variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {feedbackMessage}
          </Alert.Description>
        </Alert>
      )}

      {/* Contract Details dialog trigger */}
      <button
        type="button"
        onClick={() => setDetailsDialogOpen(true)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-border/50 pt-2 pb-0.5 text-left text-micro font-medium text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <InfoIcon className="size-3.5 shrink-0 opacity-80" />
          <span className="truncate">
            {vi ? "Thông số hợp đồng" : "Contract details"}: {symbol}
          </span>
        </span>
        <span className="font-mono text-micro text-muted-foreground shrink-0">
          1:{lev}, {spec.min / 100}–{maximum / 100} lot
        </span>
      </button>

      {(!spec.fetched || data.now - spec.fetched > 960000) && (
        <Alert tone="warning" variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {vi
              ? "Đang dùng thông số Gate đã lưu"
              : "Cached Gate contract rules"}
          </Alert.Description>
        </Alert>
      )}
    </div>
  );
}

export function DemoMeters() {
  const demo = useDemo();
  const vi = useI18n().locale === "vi";
  const data = demo?.snapshot;
  if (!data?.totals) return null;
  const { account, totals: t, spec } = data;
  const rows = [...account.positions, ...account.history];
  const commission = rows.reduce((sum, p) => sum + p.fee, 0);
  const swap = rows.reduce((sum, p) => sum + p.swap, 0);
  const ratio = t.equity > 0 ? (100 * t.used) / t.equity : t.used ? 200 : 0;
  const buffer = t.equity - Math.floor(t.used / 2);
  const numbers = [
    [vi ? "Lãi/lỗ đã chốt" : "Realized P&L", t.realized],
    ["Commission", -commission],
    ["Swap", swap],
    [vi ? "Còn tới thanh lý" : "Stop-out buffer", t.used ? buffer : null],
  ] as const;
  return (
    <div className="space-y-2 p-3 text-caption">
      <div className="flex items-center justify-between">
        <strong>{vi ? "Ký quỹ & chi phí" : "Margin & costs"}</strong>
        <Badge variant="outline" size="sm" className="font-mono">
          1:{leverage(account, spec)}
        </Badge>
      </div>
      <div
        className={
          "grid grid-cols-[35%_1fr] items-center gap-2 rounded-xl p-2 " +
          FROSTED_PANEL_SUBCARD
        }
      >
        <div className="relative flex h-24 items-center justify-center">
          <Gauge
            value={Math.min(200, ratio)}
            min={0}
            max={200}
            startAngle={65}
            endAngle={295}
            className="size-full"
            aria-label="Margin / Equity"
          >
            <GaugeTrack
              width={13}
              color="var(--foreground)"
              opacity={0.1}
              cap="round"
            />
            <GaugeArc
              width={13}
              color={
                ratio >= 150
                  ? "var(--bear)"
                  : ratio >= 100
                    ? "var(--warn)"
                    : "var(--bull)"
              }
              cap="round"
            />
            <GaugeTicks
              count={20}
              length={6}
              width={2}
              offset={16}
              color="var(--muted-foreground)"
            />
          </Gauge>
          <span className="absolute text-center font-mono text-caption tabular-nums">
            {ratio.toFixed(1)}%
          </span>
        </div>
        <dl className="grid grid-cols-[1fr_auto] gap-1 text-micro">
          {numbers.map(([name, n]) => (
            <div key={name} className="contents">
              <dt className="text-muted-foreground">{name}</dt>
              <dd
                className={
                  "text-right font-mono tabular-nums " +
                  (n !== null && n < 0 ? "text-bear" : "")
                }
              >
                {money(n)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex justify-between text-micro text-muted-foreground">
        <span>Margin / Equity</span>
        <span>Stop-out: Equity ≤ 50% Margin</span>
      </div>
      {(demo?.offline || !data.live) && (
        <Alert tone="warning" variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-micro">
            {vi
              ? "Không có giá khớp mới. Số liệu theo giá gần nhất."
              : "No executable quote. Last available mark shown."}
          </Alert.Description>
        </Alert>
      )}
    </div>
  );
}
