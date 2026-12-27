"use client";
import { useEffect, useId, useState } from "react";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  ClockIcon,
  FileTextIcon,
  Maximize2Icon,
  MinusIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RotateCcwIcon,
  RulerIcon,
} from "lucide-react";
import { Gauge, GaugeTrack, GaugeArc, GaugeTicks } from "@/components/gauge";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import {
  CollapsibleContent,
  ToggleChevron,
} from "@/components/panelui/collapsible-motion";
import { Dialog } from "@/components/panelui/dialog";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Menu } from "@/components/panelui/menu";
import { Select } from "@/components/panelui/select";
import { Tooltip } from "@/components/panelui/tooltip";
import { useI18n } from "@/lib/i18n";
import { useDemo } from "@/lib/gate/use-demo";
import { deskToast } from "@/lib/ui/toaster";
import {
  digits,
  feeCents,
  formatCountdown,
  leverage,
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
      "Swap · Buy / Sell",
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
    [
      vi ? "Cập nhật" : "Updated",
      spec.fetched
        ? new Date(spec.fetched).toLocaleString(vi ? "vi-VN" : "en-GB")
        : "27/12/2026",
    ],
  ];

  return (
    <div className="space-y-2.5 text-caption text-muted-foreground">
      {quote && (
        <div
          className={`space-y-1.5 rounded-lg p-2.5 text-micro ${FROSTED_PANEL_SUBCARD}`}
        >
          <div className="flex items-center justify-between gap-2">
            <strong className="text-foreground">
              {vi ? "Trạng thái phiên" : "Session status"}
            </strong>
            <ButtonGroup
              aria-label={vi ? "Múi giờ phiên" : "Session timezone"}
              className="p-0.5!"
            >
              {(["local", "server"] as const).map((tz) => (
                <Button
                  key={tz}
                  size="xs"
                  variant="ghost"
                  aria-pressed={hoursTz === tz}
                  className="h-6 px-2 text-micro"
                  onClick={() => setHoursTz(tz)}
                >
                  {tz === "local"
                    ? vi
                      ? "Giờ máy"
                      : "Local"
                    : `GMT${spec.offset >= 0 ? "+" : ""}${spec.offset}`}
                </Button>
              ))}
            </ButtonGroup>
          </div>
          <div className="flex justify-between gap-2">
            <span>{vi ? "Loại tài sản" : "Category"}</span>
            <span className="font-mono text-foreground">
              {quote.category ?? "CFD"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span>{vi ? "Trạng thái Gate" : "Gate status"}</span>
            <Badge
              variant={quote.open ? "success" : "secondary"}
              size="sm"
              dot={quote.open}
            >
              {quote.open
                ? vi
                  ? "Đang mở"
                  : "Open"
                : vi
                  ? "Đóng cửa"
                  : "Closed"}
            </Badge>
          </div>
          {boundaryTs && (
            <div className="flex justify-between gap-2">
              <span>
                {quote.open
                  ? vi
                    ? "Đóng lúc"
                    : "Closes at"
                  : vi
                    ? "Mở lại lúc"
                    : "Reopens at"}
              </span>
              <span className="font-mono tabular-nums text-foreground">
                {formatBoundary(boundaryTs, hoursTz)}
              </span>
            </div>
          )}
        </div>
      )}
      <div className="space-y-1.5">
        {rows.map(([rowLabel, value]) => (
          <div key={rowLabel} className="flex justify-between gap-2">
            <span>{rowLabel}</span>
            <span className="font-mono tabular-nums text-foreground">
              {value}
            </span>
          </div>
        ))}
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
  const maximum =
    lev === 1000 && symbol.startsWith("XAUUSD")
      ? Math.min(10, spec.max)
      : spec.max;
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
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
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
  const presets = Array.from(
    new Set(
      [0, 4, 9, 49].map((n) => Math.min(maximum, spec.min + n * spec.step)),
    ),
  );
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
    const nextLots = lotSizeFromUsd(
      spec,
      entry,
      lev,
      budgetCents,
      "cost",
      maximum,
    );
    setSizeUnit("cost");
    setUsdInput((budgetCents / 100).toFixed(2));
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
    return `${shifted.toLocaleString(vi ? "vi-VN" : "en-GB", {
      timeZone: "UTC",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
    })} GMT${spec.offset >= 0 ? "+" : ""}${spec.offset}`;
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
    size: vi ? "Khối lượng không hợp lệ" : "Invalid volume",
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
      const orderNum = account.next;
      const kindText = ticket.stop
        ? "Stop"
        : limit
          ? "Limit"
          : vi
            ? "Thị trường"
            : "Market";
      const title = limit
        ? `${vi ? "Đã đặt lệnh chờ" : "Order placed"} #${orderNum}`
        : `${vi ? "Đã khớp" : "Filled"} #${orderNum}`;
      const description = [
        `${buy ? (vi ? "Mua" : "Buy") : vi ? "Bán" : "Sell"} ${(size / 100).toFixed(2)} lot ${symbol}`,
        entry ? `@ ${price(entry)}` : null,
        kindText,
      ]
        .filter(Boolean)
        .join(" · ");
      deskToast.success(title, { description, duration: 4500 });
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
      className="flex min-h-0 flex-col gap-2.5 overflow-y-auto px-3 py-3 text-body [&>*]:shrink-0"
      onChange={() => setNotice("")}
    >
      {/* Header: Symbol, Status Badge, Leverage Select, Actions Menu */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <strong className="truncate text-heading font-semibold">
            {symbol}
          </strong>
          <Badge
            variant={
              demo.offline
                ? "warning"
                : isMarketOpen
                  ? "success"
                  : "secondary"
            }
            size="sm"
            dot={isMarketOpen}
          >
            {isMarketOpen ? (vi ? "Mở" : "Open") : statusText}
          </Badge>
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
      <ResetAccountDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        data={data}
        vi={vi}
      />
      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <Dialog.Content
          variant="inset"
          size="sm"
          aria-label={vi ? "Thông số hợp đồng" : "Contract details"}
        >
          <Dialog.Header
            title={`${vi ? "Thông số hợp đồng" : "Contract details"} · ${symbol}`}
            description={
              quote?.category
                ? `Gate CFD · ${quote.category}`
                : "Gate TradFi CFD"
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

      {/* Session Countdown Strip */}
      {countdownText && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-micro tabular-nums ${FROSTED_PANEL_SUBCARD}`}
        >
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <ClockIcon className="size-3.5 shrink-0" />
            {quote?.open
              ? vi
                ? "Đóng phiên sau"
                : "Closes in"
              : vi
                ? "Mở lại sau"
                : "Opens in"}
          </span>
          <strong className="font-mono text-foreground">{countdownText}</strong>
        </div>
      )}

      {/* Day Stats Grid */}
      {quote &&
        (quote.change != null || quote.high != null || quote.openPrice != null) && (
          <div
            className={`grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg px-2.5 py-2 font-mono text-micro tabular-nums text-muted-foreground ${FROSTED_PANEL_SUBCARD}`}
          >
            {quote.change != null && (
              <div className="flex justify-between gap-1">
                <span>{vi ? "Thay đổi" : "Change"}</span>
                <strong className={color(quote.change)}>
                  {quote.change > 0 ? "+" : ""}
                  {quote.change.toFixed(2)}%
                </strong>
              </div>
            )}
            {quote.changeAmount != null && (
              <div className="flex justify-between gap-1">
                <span>{vi ? "Chênh lệch" : "Delta"}</span>
                <span className={color(quote.changeAmount)}>
                  {quote.changeAmount > 0 ? "+" : ""}
                  {price(quote.changeAmount)}
                </span>
              </div>
            )}
            {quote.openPrice != null && (
              <div className="flex justify-between gap-1">
                <span>{vi ? "Mở cửa" : "Open"}</span>
                <span className="text-foreground">{price(quote.openPrice)}</span>
              </div>
            )}
            {quote.prevClose != null && (
              <div className="flex justify-between gap-1">
                <span>{vi ? "Hôm qua" : "Prev"}</span>
                <span className="text-foreground">{price(quote.prevClose)}</span>
              </div>
            )}
            {quote.high != null && (
              <div className="flex justify-between gap-1">
                <span>{vi ? "Cao" : "High"}</span>
                <span className="text-foreground">{price(quote.high)}</span>
              </div>
            )}
            {quote.low != null && (
              <div className="flex justify-between gap-1">
                <span>{vi ? "Thấp" : "Low"}</span>
                <span className="text-foreground">{price(quote.low)}</span>
              </div>
            )}
          </div>
        )}

      {/* Order Type Segmented ButtonGroup */}
      <ButtonGroup
        aria-label={vi ? "Loại lệnh" : "Order type"}
        className="w-full"
      >
        {(["market", "limit", "stop"] as const).map((l) => (
          <Button
            key={l}
            size="sm"
            variant="ghost"
            aria-pressed={kind === l}
            className="flex-1"
            onClick={() => {
              setKind(l);
              setTarget("");
              setNotice("");
            }}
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
          </Button>
        ))}
      </ButtonGroup>

      {/* Buy / Spread / Sell Quote Bar */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-1.5">
        <Button
          variant="outline"
          aria-pressed={side === "sell"}
          onClick={() => {
            setSide("sell");
            setNotice("");
          }}
          className="h-14 flex-col gap-0 border-bear/30 bg-bear/5 px-1 text-bear hover:not-disabled:border-bear/60 hover:not-disabled:bg-bear/10 hover:not-disabled:text-bear aria-pressed:border-bear aria-pressed:bg-bear/15"
        >
          <span className="inline-flex items-center gap-0.5 text-micro">
            <ArrowDownRightIcon className="size-3.5" />
            {vi ? "Bán · Bid" : "Sell · Bid"}
          </span>
          <strong className="font-mono text-heading tabular-nums">
            {price(quote?.bid)}
          </strong>
        </Button>

        <Tooltip>
          <Tooltip.Trigger
            render={
              <div
                tabIndex={0}
                className={`flex min-w-11 flex-col items-center justify-center rounded-lg px-1.5 text-center font-mono text-micro tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring ${FROSTED_PANEL_SUBCARD}`}
              />
            }
          >
            <span className="text-micro leading-tight text-muted-foreground">
              SPD
            </span>
            <strong className="leading-tight text-foreground">
              {spreadTicks != null ? spreadTicks : "—"}
            </strong>
          </Tooltip.Trigger>
          <Tooltip.Content variant="outline">
            {spreadTicks != null
              ? `Spread: ${price(spreadTicks)} (${spreadTicks} pts)`
              : "Spread"}
          </Tooltip.Content>
        </Tooltip>

        <Button
          variant="outline"
          aria-pressed={side === "buy"}
          onClick={() => {
            setSide("buy");
            setNotice("");
          }}
          className="h-14 flex-col gap-0 border-bull/30 bg-bull/5 px-1 text-bull hover:not-disabled:border-bull/60 hover:not-disabled:bg-bull/10 hover:not-disabled:text-bull aria-pressed:border-bull aria-pressed:bg-bull/15"
        >
          <span className="inline-flex items-center gap-0.5 text-micro">
            <ArrowUpRightIcon className="size-3.5" />
            {vi ? "Mua · Ask" : "Buy · Ask"}
          </span>
          <strong className="font-mono text-heading tabular-nums">
            {price(quote?.ask)}
          </strong>
        </Button>
      </div>

      <div className="-mt-1 flex justify-between font-mono text-micro tabular-nums text-muted-foreground">
        <span>
          Spread {quote ? price(quote.ask - quote.bid) : "—"} · Gate Demo
        </span>
        <span>{quote ? time(quote.at) : statusText}</span>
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
        <div className="flex items-center justify-between gap-1 text-caption">
          <Label htmlFor="demo-lots" className="text-caption font-medium">
            {sizeUnit === "lots"
              ? vi
                ? "Khối lượng (lot)"
                : "Size (lots)"
              : sizeUnit === "value"
                ? vi
                  ? "Giá trị lệnh (USD)"
                  : "Order value (USD)"
                : vi
                  ? "Ký quỹ mục tiêu (USD)"
                  : "Margin cost (USD)"}
          </Label>
          <ButtonGroup
            aria-label={vi ? "Đơn vị khối lượng" : "Order unit"}
            className="p-0.5!"
          >
            {(
              [
                ["lots", "Lot"],
                ["value", vi ? "Giá trị" : "Value"],
                ["cost", vi ? "Ký quỹ" : "Cost"],
              ] as const
            ).map(([u, text]) => (
              <Button
                key={u}
                size="xs"
                variant="ghost"
                aria-pressed={sizeUnit === u}
                className="h-6 px-2 text-micro"
                onClick={() => switchSizeUnit(u)}
              >
                {text}
              </Button>
            ))}
          </ButtonGroup>
        </div>

        {sizeUnit === "lots" ? (
          <>
            <ButtonGroup
              aria-label={vi ? "Điều chỉnh khối lượng" : "Adjust volume"}
              className="w-full items-center"
            >
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={vi ? "Giảm" : "Decrease"}
                disabled={size <= spec.min}
                onClick={() => {
                  setLots(
                    (Math.max(spec.min, size - spec.step) / 100).toFixed(2),
                  );
                  setNotice("");
                }}
              >
                <MinusIcon />
              </Button>
              <Input
                id="demo-lots"
                inputMode="decimal"
                className="h-8 border-0 bg-transparent text-center font-mono font-semibold tabular-nums shadow-none focus-visible:ring-0"
                value={lots}
                onChange={(e) => setLots(e.target.value)}
              />
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={vi ? "Tăng" : "Increase"}
                disabled={size >= maximum}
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
                <PlusIcon />
              </Button>
            </ButtonGroup>
            <div className="grid grid-cols-4 gap-1">
              {presets.map((n) => (
                <Button
                  size="xs"
                  variant="outline"
                  key={n}
                  aria-pressed={size === n}
                  className={
                    "font-mono tabular-nums " +
                    (size === n
                      ? "border-primary/45 bg-primary/12 text-primary"
                      : "text-muted-foreground")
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
            <div className="flex items-center gap-2 rounded-xl border border-border/80 bg-card/60 px-2.5 py-0.5 dark:bg-input/25">
              <span className="font-mono text-caption text-muted-foreground">
                $
              </span>
              <Input
                id="demo-lots"
                inputMode="decimal"
                placeholder={sizeUnit === "cost" ? "100.00" : "10000.00"}
                className="h-8 min-w-0 flex-1 border-0 bg-transparent font-mono font-semibold tabular-nums shadow-none focus-visible:ring-0"
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
              />
              <Badge variant="outline" size="sm" className="font-mono">
                ≈ {validSize ? (size / 100).toFixed(2) : "0.00"} lot
              </Badge>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {marginPercents.map((pct) => (
                <Button
                  size="xs"
                  variant="outline"
                  key={pct}
                  disabled={freeMargin <= 0 || !entry}
                  className="font-mono tabular-nums text-muted-foreground"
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
            {vi ? "Giới hạn" : "Range"} {spec.min / 100}–{maximum / 100} lot
          </span>
          <span>
            {vi ? "Bước" : "Step"} {spec.step / 100}
          </span>
        </div>
      </div>

      {/* TP / SL Section */}
      <div className="flex items-center justify-between gap-1 text-caption">
        <div className="flex items-center gap-2">
          <strong className="font-medium">TP / SL</strong>
          {(sl || tp) && (
            <Button
              size="xs"
              variant="ghost"
              className="h-6 px-1.5 text-micro text-muted-foreground"
              onClick={() => {
                setSl("");
                setTp("");
                setNotice("");
              }}
            >
              {vi ? "Xóa" : "Clear"}
            </Button>
          )}
        </div>
        <ButtonGroup
          aria-label={vi ? "Đơn vị TP/SL" : "TP/SL unit"}
          className="p-0.5!"
        >
          {[false, true].map((p) => (
            <Button
              size="xs"
              variant="ghost"
              key={String(p)}
              aria-pressed={points === p}
              className="h-6 px-2 text-micro"
              onClick={() => convertProtection(p)}
            >
              {p ? (vi ? "Điểm" : "Points") : vi ? "Giá" : "Price"}
            </Button>
          ))}
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="grid gap-1">
          <Label htmlFor={slInputId} className="text-caption text-muted-foreground">
            {vi ? "Cắt lỗ" : "Stop loss"}
          </Label>
          <Input
            id={slInputId}
            inputMode="decimal"
            className="font-mono tabular-nums"
            placeholder="SL"
            value={sl}
            onChange={(e) => setSl(e.target.value)}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor={tpInputId} className="text-caption text-muted-foreground">
            {vi ? "Chốt lời" : "Take profit"}
          </Label>
          <Input
            id={tpInputId}
            inputMode="decimal"
            className="font-mono tabular-nums"
            placeholder="TP"
            value={tp}
            onChange={(e) => setTp(e.target.value)}
          />
        </div>
      </div>

      {/* Cost & Risk Summary Card */}
      <div
        className={`grid grid-cols-[1fr_auto] gap-y-1.5 rounded-xl p-2.5 text-caption text-muted-foreground ${FROSTED_PANEL_SUBCARD}`}
      >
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
                  {i ? "TP" : "SL"} · {price(v)}
                </span>
                <span
                  className={
                    "text-right font-mono tabular-nums " + color(pnl(v))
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
              <span className="text-right font-mono tabular-nums text-foreground">
                1 : {(pnl(ticket.tp) / -pnl(ticket.sl)).toFixed(2)}
              </span>
            </>
          )}
      </div>

      {/* Primary Submit Button */}
      <Button
        size="lg"
        fullWidth
        loading={demo.pending}
        className={
          "font-semibold disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 " +
          (buy
            ? "border-bull/40 bg-bull text-bull-foreground hover:not-disabled:bg-bull/90"
            : "border-bear/40 bg-bear text-bear-foreground hover:not-disabled:bg-bear/90")
        }
        disabled={!!issue || demo.pending}
        onClick={submit}
      >
        {buy ? (vi ? "Mua" : "Buy") : vi ? "Bán" : "Sell"} {symbol}{" "}
        {ticket.stop ? "Stop" : limit ? "Limit" : ""} · Demo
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

      {/* Collapsible Contract Details Card (PanelUI motion + Dialog expand) */}
      <div className={`rounded-xl ${FROSTED_PANEL_SUBCARD}`}>
        <div className="flex items-center justify-between gap-1 px-2.5 py-2">
          <button
            type="button"
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((o) => !o)}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-caption font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ToggleChevron open={detailsOpen} direction="right" />
            <span className="truncate">
              {vi ? "Thông số hợp đồng" : "Contract details"} · {symbol}
            </span>
          </button>
          <Tooltip>
            <Tooltip.Trigger
              render={
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={vi ? "Mở hộp thoại thông số" : "Open contract dialog"}
                  onClick={() => setDetailsDialogOpen(true)}
                />
              }
            >
              <Maximize2Icon className="size-3.5" />
            </Tooltip.Trigger>
            <Tooltip.Content variant="outline">
              {vi ? "Mở dạng hộp thoại" : "Open in dialog"}
            </Tooltip.Content>
          </Tooltip>
        </div>
        <CollapsibleContent open={detailsOpen} fast>
          <div className="border-t border-border/60 px-2.5 pb-2.5 pt-2.5">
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
          </div>
        </CollapsibleContent>
      </div>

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
        <span>Stop-out · Equity ≤ 50% Margin</span>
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
