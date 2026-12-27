"use client";
import { useId, useMemo, useState } from "react";
import {
  ListOrderedIcon,
  PencilIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { TooltipProvider } from "@/components/panelui/tooltip";
import {
  DottedMetricLabel,
  StackedInputBox,
} from "@/components/trading/propr-tpsl-editor";
import {
  DirectionBadge,
  VolumeDisplay,
} from "@/components/trading/trading-atoms";
import {
  TradingTable,
  type ColumnDef,
} from "@/components/trading/trading-table";
import { DockViewTransition } from "@/components/panels/terminal-canvas/dock-view-transition";
import {
  contractCents,
  digits,
  estimateDemoLiqPrice,
  leverage as resolveDemoLeverage,
  scaled,
  type Order,
} from "@/lib/gate/demo";
import { useDemo } from "@/lib/gate/use-demo";
import { deskToast } from "@/lib/ui/toaster";
import { cn } from "@/lib/utils";

type TpSlInputMode = "price" | "points" | "pnl" | "roe";

function formatTicks(d: number, value: number | null) {
  return value === null ? "" : (value / 10 ** d).toFixed(d);
}

function formatSignedUsd(cents: number) {
  const abs = Math.abs(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return cents < 0 ? `-$${abs}` : `+$${abs}`;
}

export function EditDemoOrder({
  id,
  vi,
  pending = false,
  compact = false,
}: {
  id: number;
  vi: boolean;
  pending?: boolean;
  compact?: boolean;
}) {
  const demo = useDemo();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<TpSlInputMode>("price");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState({ sl: "", tp: "", limit: "" });
  const snapshot = demo?.snapshot;
  const account = snapshot?.account;
  const order = (pending ? account?.pending : account?.positions)?.find(
    (o) => o.id === id,
  );
  if (!demo || !order) return null;

  const d = order.digits ?? digits(order.symbol);
  const isBuy = order.side === "buy";
  const dir = isBuy ? 1 : -1;
  const spec =
    snapshot?.spec?.symbol === order.symbol ? snapshot.spec : null;
  const quote =
    snapshot?.quote?.symbol === order.symbol ? snapshot.quote : null;
  const lev = spec && account ? resolveDemoLeverage(account, spec) : 0;
  const position = !pending
    ? account?.positions.find((p) => p.id === id) ?? null
    : null;
  const markTicks =
    snapshot?.marks?.[id]?.exit ??
    (quote ? (isBuy ? quote.bid : quote.ask) : 0);
  const entryTicks = pending
    ? scaled(draft.limit, d) || order.limit || 0
    : position?.entry ?? 0;
  const positionValueCents =
    spec && (markTicks || entryTicks)
      ? contractCents(spec, markTicks || entryTicks, order.size)
      : 0;
  const marginCents =
    spec && entryTicks && lev > 0
      ? contractCents(spec, entryTicks, order.size, lev)
      : 0;
  const equityCents = snapshot?.totals?.equity ?? 0;
  const usedMarginCents = snapshot?.totals?.used ?? marginCents;
  const liqTicks =
    !pending && spec && entryTicks && markTicks && usedMarginCents > 0
      ? estimateDemoLiqPrice(
          spec,
          isBuy,
          entryTicks,
          markTicks,
          order.size,
          equityCents,
          usedMarginCents,
        )
      : null;

  const valuePerTickCents = (() => {
    if (!spec || order.size <= 0) return 0;
    const contract = spec.contract ?? 10 ** d;
    const fx = spec.fx ?? 1e8;
    return (order.size * contract * fx * 100) / (10 ** d * 1e8 * 100);
  })();

  const draftToTicks = (raw: string, kind: "sl" | "tp"): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (mode === "price") {
      const t = scaled(trimmed, d);
      return t > 0 ? t : NaN;
    }
    if (!entryTicks || valuePerTickCents <= 0) return NaN;
    const num = Number(trimmed.replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) return NaN;
    const sign = kind === "tp" ? dir : -dir;
    if (mode === "points") {
      const t = Math.round(entryTicks + sign * num);
      return t > 0 ? t : NaN;
    }
    if (mode === "pnl") {
      const deltaCents = num * 100;
      const t = Math.round(entryTicks + (sign * deltaCents) / valuePerTickCents);
      return t > 0 ? t : NaN;
    }
    // ROE % relative to position margin
    if (marginCents <= 0) return NaN;
    const deltaCents = (marginCents * num) / 100;
    const t = Math.round(entryTicks + (sign * deltaCents) / valuePerTickCents);
    return t > 0 ? t : NaN;
  };

  const ticksToDraft = (
    ticks: number | null,
    targetMode: TpSlInputMode,
    kind: "sl" | "tp",
  ): string => {
    if (ticks === null || !Number.isFinite(ticks) || ticks <= 0) return "";
    if (targetMode === "price") return formatTicks(d, ticks);
    if (!entryTicks || valuePerTickCents <= 0) return "";
    const diffTicks = Math.abs(ticks - entryTicks);
    if (targetMode === "points") return String(diffTicks);
    const estCents = Math.abs(
      spec
        ? contractCents(spec, ticks - entryTicks, order.size)
        : diffTicks * valuePerTickCents,
    );
    if (targetMode === "pnl") return (estCents / 100).toFixed(2);
    if (marginCents <= 0) return "";
    const _unused = kind;
    void _unused;
    return ((estCents / marginCents) * 100).toFixed(2);
  };

  const slTicks = draftToTicks(draft.sl, "sl");
  const tpTicks = draftToTicks(draft.tp, "tp");
  const limitTicks = pending ? scaled(draft.limit, d) : null;
  const estPnlCents = (targetTicks: number | null) => {
    if (
      targetTicks === null ||
      !Number.isFinite(targetTicks) ||
      targetTicks <= 0 ||
      !entryTicks
    )
      return null;
    if (spec) {
      const gross = contractCents(
        spec,
        (targetTicks - entryTicks) * dir,
        order.size,
      );
      return position ? gross + position.swap - position.fee : gross;
    }
    if (valuePerTickCents <= 0) return null;
    return Math.round((targetTicks - entryTicks) * dir * valuePerTickCents);
  };
  const estSlCents = estPnlCents(slTicks);
  const estTpCents = estPnlCents(tpTicks);
  const rrRatio =
    estSlCents !== null &&
    estTpCents !== null &&
    estSlCents < 0 &&
    estTpCents > 0
      ? estTpCents / -estSlCents
      : null;

  const invalid =
    (pending && (!limitTicks || limitTicks <= 0)) ||
    (!!draft.sl && (slTicks === null || !Number.isFinite(slTicks))) ||
    (!!draft.tp && (tpTicks === null || !Number.isFinite(tpTicks)));

  const switchMode = (nextMode: TpSlInputMode) => {
    if (nextMode === mode) return;
    if (
      (draft.sl && (slTicks === null || !Number.isFinite(slTicks))) ||
      (draft.tp && (tpTicks === null || !Number.isFinite(tpTicks)))
    ) {
      setError(
        vi
          ? "Kiểm tra giá SL/TP trước khi đổi đơn vị."
          : "Check SL/TP values before switching units.",
      );
      return;
    }
    setDraft({
      ...draft,
      sl: ticksToDraft(slTicks, nextMode, "sl"),
      tp: ticksToDraft(tpTicks, nextMode, "tp"),
    });
    setMode(nextMode);
    setError("");
  };

  const modeAddon =
    mode === "price"
      ? "USD"
      : mode === "points"
        ? "pts"
        : mode === "pnl"
          ? "USD"
          : "%";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setMode("price");
          setDraft({
            sl: formatTicks(d, order.sl),
            tp: formatTicks(d, order.tp),
            limit: pending ? formatTicks(d, order.limit) : "",
          });
          setError("");
        }
        setOpen(next);
      }}
    >
      <Dialog.Trigger
        render={
          <Button
            size="xs"
            variant="outline"
            disabled={demo.offline || demo.pending}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "h-6 px-2 gap-1 text-micro font-medium border-border/70 bg-background hover:bg-muted/60 whitespace-nowrap",
              compact && "h-6 px-1.5 text-micro",
            )}
          />
        }
      >
        {pending ? (
          <PencilIcon className="size-3 text-muted-foreground" />
        ) : (
          <SlidersHorizontalIcon className="size-3 text-muted-foreground" />
        )}
        <span>{pending ? (vi ? "Sửa" : "Edit") : "TP/SL"}</span>
      </Dialog.Trigger>
      <Dialog.Content
        variant="plain"
        size="sm"
        aria-label={vi ? "Sửa lệnh" : "Edit order"}
        onClick={(e) => e.stopPropagation()}
        className="sm:max-w-[430px]"
      >
        <TooltipProvider>
          <Dialog.Header
            title={vi ? "Sửa lệnh" : "Edit order"}
            description={`${order.symbol} · ${isBuy ? "Long" : "Short"} · #${id}`}
            className="px-5 pt-5 pb-3.5 bg-muted/15 border-b border-border/80 [&>[data-slot=dialog-title]]:text-base [&>[data-slot=dialog-title]]:font-semibold"
          />

          <Dialog.Body className="px-5! py-4! gap-3.5! w-full min-w-0!">
            {/* Position / Order Telemetry Rows (mirrors ProprPositionActions) */}
            <div className="flex flex-col gap-1.5 text-xs w-full min-w-0">
              <div className="flex items-center justify-between gap-3 min-w-0">
                <span className="text-foreground/70 shrink-0">
                  {vi ? "Khối lượng" : "Size"}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono font-semibold tabular-nums text-foreground">
                  <span>{(order.size / 100).toFixed(2)} lot</span>
                  <span
                    className={cn(
                      "text-micro font-bold uppercase",
                      isBuy ? "text-bull" : "text-bear",
                    )}
                  >
                    {isBuy ? "LONG" : "SHORT"}
                  </span>
                </span>
              </div>

              {positionValueCents > 0 && (
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <span className="text-foreground/70 shrink-0">
                    {vi ? "Giá trị vị thế" : "Position Value"}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    $
                    {(positionValueCents / 100).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}

              {marginCents > 0 && (
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <span className="text-foreground/70 shrink-0">
                    {vi ? "Ký quỹ" : "Margin"}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    $
                    {(marginCents / 100).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                    {lev > 0 ? ` · 1:${lev}` : ""}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 min-w-0">
                <span className="text-foreground/70 shrink-0">
                  {pending
                    ? order.stop
                      ? vi
                        ? "Giá kích hoạt"
                        : "Trigger Price"
                      : "Limit Price"
                    : "Entry Price"}
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {entryTicks > 0 ? formatTicks(d, entryTicks) : "—"}
                </span>
              </div>

              {markTicks > 0 && (
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <DottedMetricLabel
                    label={vi ? "Giá đối ứng" : "Counterparty Price"}
                    className="text-foreground/70"
                    tooltip={
                      vi
                        ? "Giá Bid (cho lệnh Buy) hoặc Ask (cho lệnh Sell) để đóng vị thế trên Gate CFD."
                        : "Live Bid (for Long) or Ask (for Short) used to close the position on Gate CFD."
                    }
                  />
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    {formatTicks(d, markTicks)}
                  </span>
                </div>
              )}

              {!pending && (
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <DottedMetricLabel
                    label={vi ? "Giá thanh lý dự kiến" : "Est. Liq. Price"}
                    className="text-foreground/70"
                    tooltip={
                      vi
                        ? "Mức giá ước tính khi mức ký quỹ giảm về 50% (Stop-Out Level của Gate CFD)."
                        : "Estimated counterparty price at which margin level reaches 50.00% (Gate CFD Stop-Out)."
                    }
                  />
                  <span className="font-mono font-semibold tabular-nums text-bear">
                    {liqTicks !== null ? formatTicks(d, liqTicks) : "—"}
                  </span>
                </div>
              )}
            </div>

            <form
              id={formId}
              className="flex flex-col gap-3 w-full min-w-0"
              onSubmit={async (e) => {
                e.preventDefault();
                if (invalid) return;
                const ok = await demo.send({
                  action: "modify",
                  id,
                  limit: pending ? limitTicks : null,
                  sl: slTicks,
                  tp: tpTicks,
                });
                if (ok) {
                  deskToast.success(
                    vi
                      ? `Đã cập nhật #${id}`
                      : `Updated #${id}`,
                    {
                      description: `${order.symbol} · SL ${formatTicks(d, slTicks) || "—"} · TP ${formatTicks(d, tpTicks) || "—"}`,
                      duration: 3500,
                    },
                  );
                  setOpen(false);
                } else {
                  setError(
                    vi
                      ? "Chưa lưu. Kiểm tra giá, khoảng cách tối thiểu và phiên giao dịch."
                      : "Not saved. Check prices, minimum distance and session.",
                  );
                }
              }}
            >
              {pending && (
                <StackedInputBox
                  label={order.stop ? "Stop" : "Limit"}
                  hint={vi ? "Giá chờ" : "Trigger"}
                  addonEnd={
                    <span className="font-mono text-micro text-muted-foreground pr-1">
                      USD
                    </span>
                  }
                >
                  <Input
                    aria-label={order.stop ? "Stop" : "Limit"}
                    inputMode="decimal"
                    className="h-7 border-0 bg-transparent px-0 font-mono text-sm font-semibold tabular-nums shadow-none focus-visible:ring-0"
                    value={draft.limit}
                    onChange={(e) =>
                      setDraft({ ...draft, limit: e.target.value })
                    }
                  />
                </StackedInputBox>
              )}

              {/* Gate CFD 4-mode input switch */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-micro font-medium text-muted-foreground">
                  {vi ? "Chế độ nhập TP/SL" : "TP/SL input mode"}
                </span>
                <ButtonGroup
                  aria-label={vi ? "Chế độ nhập TP/SL" : "TP/SL input mode"}
                  className="p-0.5!"
                >
                  {(
                    [
                      ["price", vi ? "Giá" : "Price"],
                      ["points", "pts"],
                      ["pnl", "PnL"],
                      ["roe", "ROE%"],
                    ] as const
                  ).map(([m, label]) => (
                    <Button
                      key={m}
                      size="xs"
                      variant="ghost"
                      aria-pressed={mode === m}
                      className="h-6 px-2 text-micro"
                      onClick={() => switchMode(m)}
                    >
                      {label}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>

              {/* SL Well (keeps exact Label "SL" for accessibility & E2E) */}
              <div className="space-y-1">
                <Label
                  htmlFor={`${formId}-sl`}
                  className="flex items-center justify-between text-micro font-medium text-muted-foreground"
                >
                  <span>SL</span>
                  {estSlCents !== null && (
                    <span
                      className={cn(
                        "font-mono tabular-nums font-semibold",
                        estSlCents >= 0 ? "text-bull" : "text-bear",
                      )}
                    >
                      {formatSignedUsd(estSlCents)}
                      {equityCents > 0
                        ? ` (${((estSlCents / equityCents) * 100).toFixed(2)}%)`
                        : ""}
                    </span>
                  )}
                </Label>
                <Input.Group className="h-9 items-center gap-2 rounded-lg border-border/85 bg-background/60 px-2.5 focus-within:ring-1 focus-within:ring-ring/60">
                  <Input
                    id={`${formId}-sl`}
                    inputMode="decimal"
                    placeholder={
                      mode === "price"
                        ? vi
                          ? "Giá cắt lỗ"
                          : "Stop loss price"
                        : modeAddon
                    }
                    className="h-8 min-w-0 flex-1 border-0 bg-transparent px-0 font-mono text-sm font-semibold tabular-nums shadow-none focus-visible:ring-0"
                    value={draft.sl}
                    onChange={(e) => setDraft({ ...draft, sl: e.target.value })}
                  />
                  {mode !== "price" &&
                    slTicks !== null &&
                    Number.isFinite(slTicks) && (
                      <span className="shrink-0 font-mono text-micro tabular-nums text-muted-foreground">
                        ≈ {formatTicks(d, slTicks)}
                      </span>
                    )}
                  {draft.sl && (
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={vi ? "Xóa SL" : "Clear SL"}
                      onClick={() => setDraft({ ...draft, sl: "" })}
                      className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      <XIcon className="size-3" />
                    </Button>
                  )}
                </Input.Group>
              </div>

              {/* TP Well (keeps exact Label "TP" for accessibility & E2E) */}
              <div className="space-y-1">
                <Label
                  htmlFor={`${formId}-tp`}
                  className="flex items-center justify-between text-micro font-medium text-muted-foreground"
                >
                  <span>TP</span>
                  {estTpCents !== null && (
                    <span
                      className={cn(
                        "font-mono tabular-nums font-semibold",
                        estTpCents >= 0 ? "text-bull" : "text-bear",
                      )}
                    >
                      {formatSignedUsd(estTpCents)}
                      {equityCents > 0
                        ? ` (${((estTpCents / equityCents) * 100).toFixed(2)}%)`
                        : ""}
                    </span>
                  )}
                </Label>
                <Input.Group className="h-9 items-center gap-2 rounded-lg border-border/85 bg-background/60 px-2.5 focus-within:ring-1 focus-within:ring-ring/60">
                  <Input
                    id={`${formId}-tp`}
                    inputMode="decimal"
                    placeholder={
                      mode === "price"
                        ? vi
                          ? "Giá chốt lời"
                          : "Take profit price"
                        : modeAddon
                    }
                    className="h-8 min-w-0 flex-1 border-0 bg-transparent px-0 font-mono text-sm font-semibold tabular-nums shadow-none focus-visible:ring-0"
                    value={draft.tp}
                    onChange={(e) => setDraft({ ...draft, tp: e.target.value })}
                  />
                  {mode !== "price" &&
                    tpTicks !== null &&
                    Number.isFinite(tpTicks) && (
                      <span className="shrink-0 font-mono text-micro tabular-nums text-muted-foreground">
                        ≈ {formatTicks(d, tpTicks)}
                      </span>
                    )}
                  {draft.tp && (
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={vi ? "Xóa TP" : "Clear TP"}
                      onClick={() => setDraft({ ...draft, tp: "" })}
                      className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      <XIcon className="size-3" />
                    </Button>
                  )}
                </Input.Group>
              </div>

              {rrRatio !== null && (
                <div className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/30 px-2.5 py-1.5 text-micro">
                  <span className="text-muted-foreground">
                    {vi ? "Tỷ lệ Rủi ro / Lợi nhuận" : "Risk / Reward"}
                  </span>
                  <strong className="font-mono tabular-nums text-foreground">
                    1 : {rrRatio.toFixed(2)}
                  </strong>
                </div>
              )}

              <p className="text-micro text-muted-foreground">
                {vi
                  ? "Để trống SL hoặc TP để bỏ mức giá đó."
                  : "Leave SL or TP empty to remove it."}
              </p>

              {error && (
                <Alert tone="destructive" variant="plain">
                  <Alert.Icon />
                  <Alert.Description className="text-caption">
                    {error}
                  </Alert.Description>
                </Alert>
              )}
            </form>
          </Dialog.Body>

          <Dialog.Footer className="px-5 py-3.5 border-t border-border/80 bg-muted/30">
            <Dialog.Close render={<Button variant="secondary" />}>
              {vi ? "Đóng" : "Close"}
            </Dialog.Close>
            <Button
              type="submit"
              form={formId}
              loading={demo.pending}
              disabled={invalid || demo.pending}
              className="flex-1 h-10 bg-foreground text-background hover:not-disabled:bg-foreground/90 font-semibold rounded-xl"
            >
              {vi ? "Lưu thay đổi" : "Save changes"}
            </Button>
          </Dialog.Footer>
        </TooltipProvider>
      </Dialog.Content>
    </Dialog>
  );
}

export function DemoOrders({
  vi,
  ids,
  select,
  deck,
  orderCardClassName = "",
}: {
  vi: boolean;
  ids: string[];
  select: (s: string) => void;
  deck: boolean;
  orderCardClassName?: string;
}) {
  const demo = useDemo()!;
  const snapshot = demo.snapshot;
  const orders = useMemo(
    () =>
      snapshot?.account.pending.filter((o) => ids.includes(String(o.id))) ?? [],
    [snapshot?.account.pending, ids],
  );

  // Columns aligned to Gate CFD Open Orders tray (Pairs, Side, Price, Size, TP/SL, Creation Time, Order ID, Action)
  const columns = useMemo<ColumnDef<Order>[]>(
    () => [
      {
        id: "symbol",
        header: vi ? "Cặp" : "Pairs",
        accessorKey: "symbol",
        sortable: true,
        cell: (o) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              select(o.symbol);
            }}
            className="font-mono font-semibold hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
          >
            {o.symbol}
          </button>
        ),
      },
      {
        id: "side",
        header: vi ? "Chiều / Loại" : "Side",
        sortable: true,
        cell: (o) => (
          <div className="whitespace-nowrap">
            <span
              className={cn(
                "mr-1.5 font-mono text-micro font-semibold uppercase",
                o.side === "buy" ? "text-bull" : "text-bear",
              )}
            >
              {o.side}
            </span>
            <span className="font-mono text-micro text-muted-foreground">
              {o.stop ? "Stop" : "Limit"}
            </span>
          </div>
        ),
      },
      {
        id: "price",
        header: vi ? "Giá đặt" : "Price",
        align: "right",
        cell: (o) => (
          <span className="font-mono whitespace-nowrap tabular-nums">
            {formatTicks(o.digits ?? digits(o.symbol), o.limit) || "—"}
          </span>
        ),
      },
      {
        id: "qty",
        header: vi ? "Khối lượng" : "Size",
        align: "right",
        cell: (o) => (
          <span className="font-mono whitespace-nowrap tabular-nums">
            {(o.size / 100).toFixed(2)} lot
          </span>
        ),
      },
      {
        id: "sltp",
        header: "TP / SL",
        align: "right",
        cell: (o) => {
          const d = o.digits ?? digits(o.symbol);
          return (
            <span className="font-mono text-micro whitespace-nowrap tabular-nums text-muted-foreground">
              <span className="text-bull/85">
                {formatTicks(d, o.tp) || "—"}
              </span>
              {" / "}
              <span className="text-bear/85">
                {formatTicks(d, o.sl) || "—"}
              </span>
            </span>
          );
        },
      },
      {
        id: "placed",
        header: vi ? "Thời gian tạo" : "Creation Time",
        headerClassName: "hidden lg:table-cell whitespace-nowrap",
        className: "hidden lg:table-cell",
        cell: (o) => (
          <span className="font-mono text-micro whitespace-nowrap tabular-nums text-muted-foreground">
            {new Date(o.placed).toLocaleString(vi ? "vi-VN" : "en-GB", {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        ),
      },
      {
        id: "orderId",
        header: "Order ID",
        headerClassName: "hidden xl:table-cell whitespace-nowrap",
        className: "hidden xl:table-cell",
        cell: (o) => (
          <span className="font-mono text-micro text-muted-foreground tabular-nums">
            #{o.id}
          </span>
        ),
      },
      {
        id: "action",
        header: vi ? "Thao tác" : "Action",
        align: "right",
        cell: (o) => (
          <div className="inline-flex items-center gap-1.5">
            <EditDemoOrder vi={vi} id={o.id} pending />
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={demo.pending || demo.offline}
              onClick={(e) => {
                e.stopPropagation();
                void demo.send({ action: "cancel", id: o.id });
              }}
              className="h-6 px-2 gap-1 text-micro text-muted-foreground hover:text-bear"
            >
              <Trash2Icon className="size-3" />
              <span>{vi ? "Hủy" : "Cancel"}</span>
            </Button>
          </div>
        ),
      },
    ],
    [vi, demo, select],
  );

  const renderOrderCard = (o: Order) => {
    const dec = o.digits ?? digits(o.symbol);
    const isBuy = o.side === "buy";
    const targetTicks = o.limit ?? 0;
    const targetNum = targetTicks / 10 ** dec;
    const quote =
      snapshot?.quote?.symbol === o.symbol ? snapshot.quote : null;
    const markTicks = quote ? (isBuy ? quote.ask : quote.bid) : 0;
    const markNum = markTicks / 10 ** dec;
    const hasDistance = targetTicks > 0 && markTicks > 0;
    const diffPrice = hasDistance ? targetNum - markNum : 0;
    const diffPct = hasDistance ? (diffPrice / markNum) * 100 : 0;
    const trackFillPct = hasDistance
      ? Math.max(6, Math.min(96, 100 / (1 + Math.abs(diffPct) * 2.2)))
      : 24;
    const dotPosPct = Math.max(2, Math.min(98, trackFillPct));
    const kindLabel = o.stop
      ? vi
        ? "Lệnh Stop"
        : "Stop Order"
      : vi
        ? "Lệnh Limit"
        : "Limit Order";
    const orderValueUsd =
      snapshot?.spec && snapshot.spec.symbol === o.symbol && targetTicks > 0
        ? contractCents(snapshot.spec, targetTicks, o.size) / 100
        : 0;
    const formattedTarget = targetTicks > 0 ? formatTicks(dec, o.limit) : "—";
    const formattedMark = markTicks > 0 ? markNum.toFixed(dec) : "—";
    const createdStr = new Date(o.placed).toLocaleString(
      vi ? "vi-VN" : "en-GB",
      {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      },
    );
    const slText = formatTicks(dec, o.sl) || "—";
    const tpText = formatTicks(dec, o.tp) || "—";
    const barFillColor = o.stop ? "bg-warn/80" : "bg-primary/80";
    const dotColor = o.stop ? "bg-warn" : "bg-primary";

    return (
      <article
        key={`d-demo-ord-${o.id}`}
        data-slot="order-deck-row"
        onClick={() => select(o.symbol)}
        className={cn(
          "group relative shrink-0 overflow-hidden rounded-xl p-2 sm:p-2.5 transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]",
          "flex flex-col gap-1.5 xl:grid xl:grid-cols-[minmax(220px,265px)_minmax(300px,1fr)_minmax(245px,285px)] xl:items-stretch xl:gap-2.5",
          orderCardClassName,
        )}
      >
        {/* Mobile / Tablet Layout (< xl) */}
        <div className="xl:hidden min-h-[172px] flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-border/40 dark:border-white/[0.08] min-w-0">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    select(o.symbol);
                  }}
                  className="font-mono text-sm font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  {o.symbol}
                </button>
                <DirectionBadge
                  type={isBuy ? (vi ? "MUA" : "BUY") : vi ? "BÁN" : "SELL"}
                  variant="outline"
                  size="sm"
                />
                <VolumeDisplay
                  volume={o.size / 100}
                  unit="lot"
                  size="xs"
                  className="font-semibold text-foreground"
                />
              </div>
              <span className="text-micro font-semibold text-foreground/85 leading-none">
                {kindLabel} · #{o.id}
              </span>
            </div>

            <div className="flex flex-col items-end gap-0.5 shrink-0 text-right">
              <span className="font-mono text-sm font-bold tabular-nums leading-tight text-foreground">
                {formattedTarget}
              </span>
              <span className="text-micro font-mono text-muted-foreground leading-none">
                {o.stop
                  ? vi
                    ? "Chờ kích hoạt"
                    : "Waiting trigger"
                  : vi
                    ? "Chờ khớp Limit"
                    : "Pending fill"}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-micro leading-none min-w-0">
              <span className="text-muted-foreground font-sans">
                {o.stop
                  ? vi
                    ? "Khoảng cách Stop"
                    : "Trigger distance"
                  : vi
                    ? "Khoảng cách Limit"
                    : "Limit distance"}
              </span>
              <span className="font-mono font-semibold tabular-nums text-foreground/90 shrink-0">
                {hasDistance
                  ? `${diffPrice >= 0 ? "+" : ""}${diffPrice.toFixed(dec)} (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%)`
                  : vi
                    ? "Đang chờ"
                    : "Waiting"}
              </span>
            </div>

            <div
              className="relative w-full h-2.5 flex items-center"
              aria-hidden="true"
            >
              <div className="relative w-full h-[5px] rounded-full overflow-hidden border border-border/45 bg-card">
                <div
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-full transition-[width] duration-300",
                    barFillColor,
                  )}
                  style={{ width: `${trackFillPct}%` }}
                />
              </div>
              <span
                className={cn(
                  "absolute -translate-x-1/2 size-2.5 rounded-full border-2 border-card",
                  dotColor,
                )}
                style={{ left: `${dotPosPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-micro font-mono tabular-nums leading-tight">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="font-sans text-muted-foreground">SL</span>
              <strong className="text-foreground">{slText}</strong>
            </div>
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="font-sans text-muted-foreground">TP</span>
              <strong className="text-foreground">{tpText}</strong>
            </div>
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="font-sans text-muted-foreground">
                {vi ? "Giá TT" : "Mark"}
              </span>
              <strong className="text-foreground">{formattedMark}</strong>
            </div>
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="font-sans text-muted-foreground">TIF</span>
              <strong className="text-foreground">GTC</strong>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/40">
            <span className="text-micro font-mono text-muted-foreground tabular-nums truncate">
              {createdStr}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <EditDemoOrder vi={vi} id={o.id} pending />
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={demo.pending || demo.offline}
                onClick={(e) => {
                  e.stopPropagation();
                  void demo.send({ action: "cancel", id: o.id });
                }}
                className="h-6 px-2 gap-1 text-micro font-semibold border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:border-bear/60 shrink-0"
              >
                <Trash2Icon className="size-3" />
                <span>{vi ? "Hủy lệnh" : "Cancel"}</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Module 1 (Left): Identity + Order Value */}
        <div className="hidden xl:flex flex-col justify-between gap-2.5 min-w-0 pr-3.5 border-r border-border/45">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  select(o.symbol);
                }}
                className="font-mono text-heading font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer"
              >
                {o.symbol}
              </button>
              <DirectionBadge
                type={isBuy ? (vi ? "MUA" : "BUY") : vi ? "BÁN" : "SELL"}
                size="xs"
              />
              <span className="font-mono text-micro text-muted-foreground">
                #{o.id}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap text-micro font-mono tabular-nums text-muted-foreground">
              <span className="font-sans">
                {vi ? "Khối lượng:" : "Size:"}
              </span>
              <VolumeDisplay
                volume={o.size / 100}
                unit="lot"
                size="xs"
                className="font-semibold text-foreground"
              />
            </div>
          </div>

          <div className="rounded-lg border border-border/50 bg-muted/35 px-2.5 py-2 flex items-center justify-between gap-2 text-micro font-mono tabular-nums leading-none">
            <span className="font-sans text-muted-foreground">
              {vi ? "Giá trị lệnh" : "Order Value"}
            </span>
            <span className="font-semibold text-foreground">
              {orderValueUsd > 0 ? (
                <RollingNumber
                  value={orderValueUsd}
                  format={{
                    style: "currency",
                    currency: "USD",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }}
                  duration={260}
                />
              ) : (
                "—"
              )}
            </span>
          </div>
        </div>

        {/* Module 2 (Center): Trigger/Limit vs Live Market Distance Spectrum */}
        <div className="hidden xl:flex min-w-0 rounded-lg border border-border/45 bg-muted/30 px-3.5 py-2.5 flex-col justify-between gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-micro">
            <span className="font-semibold text-foreground">{kindLabel}</span>
            <span className="font-mono tabular-nums text-muted-foreground">
              {hasDistance ? (
                <>
                  <span className="font-sans">
                    {vi ? "Cách giá hiện tại:" : "From current price:"}
                  </span>{" "}
                  <strong className="text-foreground">
                    {diffPrice >= 0 ? "+" : ""}
                    {diffPrice.toFixed(dec)} ({diffPct >= 0 ? "+" : ""}
                    {diffPct.toFixed(2)}%)
                  </strong>
                </>
              ) : (
                <span className="font-sans">
                  {o.stop
                    ? vi
                      ? "Đang chờ kích hoạt"
                      : "Waiting for trigger"
                    : vi
                      ? "Chờ khớp lệnh Limit"
                      : "Waiting for Limit fill"}
                </span>
              )}
            </span>
          </div>

          <div
            className="relative w-full h-2.5 flex items-center"
            aria-hidden="true"
          >
            <div className="relative w-full h-[5px] rounded-full overflow-hidden border border-border/45 bg-card">
              <div
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full transition-[width] duration-300",
                  barFillColor,
                )}
                style={{ width: `${trackFillPct}%` }}
              />
            </div>
            <span
              className={cn(
                "absolute -translate-x-1/2 size-2.5 rounded-full border-2 border-card",
                dotColor,
              )}
              style={{ left: `${dotPosPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-micro tabular-nums text-muted-foreground leading-none">
            <span>
              <span className="font-sans">
                {o.stop
                  ? vi
                    ? "Giá kích hoạt:"
                    : "Trigger:"
                  : vi
                    ? "Giá Limit:"
                    : "Limit:"}
              </span>{" "}
              <strong className="text-foreground">{formattedTarget}</strong>
            </span>
            <span>
              <span className="font-sans">TP/SL:</span>{" "}
              <strong className="text-foreground">
                {tpText} / {slText}
              </strong>
            </span>
            {markTicks > 0 && (
              <span>
                <span className="font-sans">
                  {vi ? "Giá TT:" : "Mark:"}
                </span>{" "}
                <strong className="text-foreground">{formattedMark}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Module 3 (Right): Target Price + TIF + Edit / Cancel Actions */}
        <div className="hidden xl:flex min-w-0 flex-col justify-between gap-2.5 pl-3.5 border-l border-border/45">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-mono text-sm font-bold text-foreground tabular-nums leading-tight">
                {formattedTarget}
              </span>
              <span className="text-micro text-muted-foreground leading-none">
                {o.stop
                  ? vi
                    ? "Đang chờ kích hoạt"
                    : "Waiting for trigger"
                  : vi
                    ? "Chờ khớp lệnh Limit"
                    : "Waiting for Limit fill"}
              </span>
            </div>
            <span className="font-mono text-micro text-muted-foreground tabular-nums text-right shrink-0">
              {createdStr}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/45 flex-wrap">
            <span className="text-micro text-muted-foreground truncate">
              GTC
            </span>
            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              <EditDemoOrder vi={vi} id={o.id} pending />
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={demo.pending || demo.offline}
                onClick={(e) => {
                  e.stopPropagation();
                  void demo.send({ action: "cancel", id: o.id });
                }}
                className="h-6 px-2 gap-1 text-micro font-semibold border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:border-bear/60 shrink-0"
              >
                <Trash2Icon className="size-3" />
                <span>{vi ? "Hủy lệnh" : "Cancel"}</span>
              </Button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      data-slot="open-orders-table"
      className="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      {demo.error && (
        <div className="shrink-0 px-2.5 pt-2">
          <Alert tone="warning" variant="plain">
            <Alert.Icon />
            <Alert.Description className="text-caption">
              {vi
                ? "Kiểm tra lại lệnh và kết nối Gate."
                : "Check order and Gate connection."}
            </Alert.Description>
          </Alert>
        </div>
      )}

      <DockViewTransition viewKey={deck ? "deck" : "table"}>
        {deck ? (
          <div
            data-slot="orders-execution-deck"
            className="flex flex-1 min-h-0 flex-col overflow-hidden"
          >
            {orders.length === 0 ? (
              <div className="flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-contain scrollbar-thin px-4 py-2.5 text-center">
                <div className="m-auto flex flex-col items-center gap-1.5 max-w-md shrink-0">
                  <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75 shrink-0">
                    <ListOrderedIcon className="size-3.5" />
                  </div>
                  <p className="text-xs font-semibold text-foreground/90 leading-tight">
                    {vi ? "Không có lệnh chờ" : "No pending orders"}
                  </p>
                </div>
              </div>
            ) : (
              <div
                role="region"
                aria-label={vi ? "Lệnh chờ đang mở" : "Open orders"}
                tabIndex={0}
                className="flex-1 min-h-0 overscroll-contain scrollbar-thin p-1 sm:p-1.5 overflow-y-auto"
              >
                <div data-dock-measure="true" className="flex flex-col gap-1">
                  {orders.map(renderOrderCard)}
                </div>
              </div>
            )}
          </div>
        ) : (
          <TradingTable
            variant="terminal"
            stickyHeader
            maxHeight="100%"
            scrollLabel={vi ? "Lệnh chờ đang mở" : "Open orders"}
            data={orders}
            columns={columns}
            rowKey={(o) => String(o.id)}
            onRowClick={(o) => select(o.symbol)}
            emptyText={vi ? "Không có lệnh chờ" : "No pending orders"}
          />
        )}
      </DockViewTransition>
    </div>
  );
}
