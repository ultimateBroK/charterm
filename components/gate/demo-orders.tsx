"use client";
import { formatUsd } from "@charterm/ui/format";
import { useCallback, useId, useMemo, useState } from "react";
import {
  ListOrderedIcon,
  PencilIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { ActionIcon } from "@/components/trading/action-icon";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Tabs } from "@/components/panelui/tabs";
import { TooltipProvider } from "@/components/panelui/tooltip";
import { deskToast } from "@/lib/ui/toaster";
import {
  DirectionBadge,
  VolumeDisplay,
} from "@/components/trading/trading-atoms";
import {
  TradingTable,
  type ColumnDef,
} from "@/components/trading/trading-table";
import { DockViewTransition } from "@/components/panels/terminal-canvas/dock-view-transition";
import { useDeckStepScroll } from "@/components/panels/terminal-canvas/bottom-dock/use-deck-step-scroll";
import {
  useAnimatedOrderList,
  type OrderMotionPhase,
} from "@/hooks/use-animated-order-list";
import {
  canSetDemoBreakEven,
  contractCents,
  demoBreakEvenTicks,
  demoSpecFor,
  digits,
  estimateDemoLiqPrice,
  formatDemoSymbol,
  leverage as resolveDemoLeverage,
  scaled,
  type Order,
} from "@/lib/gate/demo";
import { useDemo } from "@/lib/gate/use-demo";
import { cn } from "@/lib/utils";

type TpSlInputMode = "price" | "points" | "pnl" | "roe";

function formatTicks(d: number, value: number | null) {
  return value === null ? "" : (value / 10 ** d).toFixed(d);
}

function formatSignedCents(cents: number) {
  return formatUsd(cents / 100, { locale: "en-US", sign: "always" });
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
  const [customSlPct, setCustomSlPct] = useState("");
  const [customTpVal, setCustomTpVal] = useState("");
  const [customTpUnit, setCustomTpUnit] = useState<"r" | "pct" | null>(null);
  const snapshot = demo?.snapshot;
  const account = snapshot?.account;
  const order = (pending ? account?.pending : account?.positions)?.find(
    (o) => o.id === id,
  );
  if (!demo || !order) return null;

  const d = order.digits ?? digits(order.symbol);
  const isBuy = order.side === "buy";
  const dir = isBuy ? 1 : -1;
  const spec = demoSpecFor(snapshot, order.symbol);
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
    spec && (pending ? entryTicks || markTicks : markTicks || entryTicks)
      ? contractCents(
          spec,
          pending ? entryTicks || markTicks : markTicks || entryTicks,
          order.size,
        )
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

  const minDist = Math.max(1, spec?.distance ?? 1);
  const marketEntry = quote ? (isBuy ? quote.ask : quote.bid) : 0;
  const baseTicks = pending ? (limitTicks ?? 0) : markTicks;
  const limitHintMax =
    pending && marketEntry > 0
      ? order.stop
        ? isBuy
          ? `≥ ${formatTicks(d, marketEntry + minDist)}`
          : `≤ ${formatTicks(d, marketEntry - minDist)}`
        : isBuy
          ? `≤ ${formatTicks(d, marketEntry - minDist)}`
          : `≥ ${formatTicks(d, marketEntry + minDist)}`
      : null;
  const slBoundHint =
    baseTicks > 0
      ? isBuy
        ? `≤ ${formatTicks(d, baseTicks - minDist)}`
        : `≥ ${formatTicks(d, baseTicks + minDist)}`
      : null;
  const tpBoundHint =
    baseTicks > 0
      ? isBuy
        ? `≥ ${formatTicks(d, baseTicks + minDist)}`
        : `≤ ${formatTicks(d, baseTicks - minDist)}`
      : null;

  const limitIssue =
    pending &&
    (!limitTicks ||
      limitTicks < 1 ||
      limitTicks > 100_000_000 ||
      (marketEntry > 0 &&
        (marketEntry - limitTicks) * dir * (order.stop ? -1 : 1) < minDist));
  const slIssue =
    !!draft.sl &&
    (slTicks === null ||
      !Number.isFinite(slTicks) ||
      slTicks < 1 ||
      slTicks > 100_000_000 ||
      (baseTicks > 0 && (baseTicks - slTicks) * dir < minDist));
  const tpIssue =
    !!draft.tp &&
    (tpTicks === null ||
      !Number.isFinite(tpTicks) ||
      tpTicks < 1 ||
      tpTicks > 100_000_000 ||
      (baseTicks > 0 && (tpTicks - baseTicks) * dir < minDist));

  const markLive = pending
    ? quote
      ? quote.open
      : true
    : (snapshot?.marks?.[id]?.live ?? quote?.open ?? true);
  const marketClosed = Boolean((quote && !quote.open) || (!pending && !markLive));
  const invalid = Boolean(marketClosed || limitIssue || slIssue || tpIssue);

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
    if (
      nextMode !== "price" &&
      entryTicks > 0 &&
      ((slTicks !== null && (slTicks - entryTicks) * dir >= 0) ||
        (tpTicks !== null && (tpTicks - entryTicks) * dir <= 0))
    ) {
      setError(
        vi
          ? "SL/TP đang ở hoà vốn hoặc phía có lãi. Giữ chế độ Giá để không bị đảo chiều."
          : "SL/TP is at break-even or profit side. Stay in Price mode to keep it exact.",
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
          ? "$"
          : "%";

  const applyTargetTicks = (kind: "sl" | "tp", targetTicks: number, forcePrice = false) => {
    if (!Number.isFinite(targetTicks) || targetTicks <= 0) return;
    const clamped = Math.round(targetTicks);
    if (clamped < 1) return;
    // Stay honest: if break-even or trailing moves SL to profit side while in non-price mode, switch to Price mode
    const movesToProfitSide =
      entryTicks > 0 &&
      ((kind === "sl" && (clamped - entryTicks) * dir >= 0) ||
        (kind === "tp" && (clamped - entryTicks) * dir <= 0));
    if ((forcePrice || movesToProfitSide) && mode !== "price") {
      setMode("price");
      setDraft((prev) => ({
        ...prev,
        sl:
          kind === "sl"
            ? formatTicks(d, clamped)
            : ticksToDraft(slTicks, "price", "sl"),
        tp:
          kind === "tp"
            ? formatTicks(d, clamped)
            : ticksToDraft(tpTicks, "price", "tp"),
      }));
      setError("");
      return;
    }
    setDraft((prev) => ({
      ...prev,
      [kind]: ticksToDraft(clamped, mode, kind),
    }));
    setError("");
  };

  const applyRiskPctPreset = (kind: "sl" | "tp", equityPct: number) => {
    if (!entryTicks || valuePerTickCents <= 0 || equityCents <= 0) return;
    const budgetCents = (equityCents * equityPct) / 100;
    const sign = kind === "tp" ? dir : -dir;
    const targetTicks = Math.round(
      entryTicks + (sign * budgetCents) / valuePerTickCents,
    );
    applyTargetTicks(kind, targetTicks);
  };

  const applyRMultipleTp = (multiple: number) => {
    if (
      !entryTicks ||
      slTicks === null ||
      !Number.isFinite(slTicks) ||
      slTicks <= 0
    ) {
      return;
    }
    const riskDist = (entryTicks - slTicks) * dir;
    if (riskDist <= 0) return;
    applyTargetTicks("tp", entryTicks + dir * riskDist * multiple);
  };

  const breakEven = position && spec ? demoBreakEvenTicks(spec, position) : null;
  const canBreakEven = !marketClosed && position &&
    canSetDemoBreakEven(position, breakEven, baseTicks, minDist);
  const hasValidSlRisk =
    entryTicks > 0 &&
    slTicks !== null &&
    Number.isFinite(slTicks) &&
    (entryTicks - slTicks) * dir > 0;

  const slPastLiq =
    !pending &&
    liqTicks !== null &&
    slTicks !== null &&
    Number.isFinite(slTicks) &&
    !slIssue &&
    (isBuy ? slTicks <= liqTicks : slTicks >= liqTicks);

  // Normalized ladder coordinates [0..100] when at least one protective level is set
  const ladder = (() => {
    const validSl =
      slTicks !== null && Number.isFinite(slTicks) && slTicks > 0
        ? slTicks
        : null;
    const validTp =
      tpTicks !== null && Number.isFinite(tpTicks) && tpTicks > 0
        ? tpTicks
        : null;
    if (!entryTicks || (validSl === null && validTp === null)) return null;
    const points = [entryTicks];
    if (markTicks > 0) points.push(markTicks);
    if (validSl !== null) points.push(validSl);
    if (validTp !== null) points.push(validTp);
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = Math.max(max - min, minDist * 2);
    const pad = span * 0.08;
    const lo = min - pad;
    const hi = max + pad;
    const pct = (v: number) => Math.max(2, Math.min(98, ((v - lo) / (hi - lo)) * 100));
    return {
      entryPct: pct(entryTicks),
      markPct: markTicks > 0 ? pct(markTicks) : null,
      slPct: validSl !== null ? pct(validSl) : null,
      tpPct: validTp !== null ? pct(validTp) : null,
    };
  })();

  const errorTextMap: Record<string, string> = {
    unavailable: vi ? "Thị trường đang đóng hoặc giá cũ." : "Market closed or quote stale.",
    limit: vi
      ? `Giá chờ sai chiều hoặc quá gần (tối thiểu ${minDist} pts).`
      : `Trigger price invalid or too close (min ${minDist} pts).`,
    levels: vi
      ? `SL/TP quá gần hoặc sai phía (tối thiểu ${minDist} pts).`
      : `SL/TP too close or wrong side (min ${minDist} pts).`,
    changed: vi
      ? "Lệnh đã thay đổi. Đóng và mở lại cửa sổ."
      : "Order changed. Reopen dialog and retry.",
  };

  const titleText = pending
    ? vi
      ? "Sửa lệnh chờ"
      : "Edit pending order"
    : vi
      ? "Quản trị TP / SL"
      : "TP / SL";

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
          setCustomSlPct("");
          setCustomTpVal("");
          setCustomTpUnit(null);
          setError("");
        }
        setOpen(next);
      }}
    >
      {pending ? (
        <Dialog.Trigger
          render={
            <Button
              size="xs"
              variant="outline"
              disabled={demo.offline || demo.pending}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "h-6 px-2 gap-1 text-micro font-medium border-border/70 bg-background hover:bg-muted/60 whitespace-nowrap",
                compact && "px-1.5",
              )}
            />
          }
        >
          <PencilIcon className="size-3 text-muted-foreground" />
          {vi ? "Sửa" : "Edit"}
        </Dialog.Trigger>
      ) : (
        <Dialog.Trigger
          render={
            <ActionIcon
              label="TP/SL"
              tone="info"
              disabled={demo.offline || demo.pending}
              onClick={(e) => e.stopPropagation()}
            />
          }
        >
          <SlidersHorizontalIcon />
        </Dialog.Trigger>
      )}
      <Dialog.Content
        variant="plain"
        size="md"
        aria-label={vi ? "Sửa lệnh" : "Edit order"}
        onClick={(e) => e.stopPropagation()}
      >
        <TooltipProvider>
          <Dialog.Header
            className="border-b border-border/60"
            title={
              <span className="inline-flex items-baseline gap-2 font-sans text-heading font-semibold tracking-tight text-foreground">
                <span>{titleText}</span>
                <span className="font-mono text-caption font-normal text-muted-foreground tabular-nums">
                  #{id}
                </span>
              </span>
            }
            description={
              <span className="mt-1.5 inline-flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-caption text-muted-foreground">
                <span className="font-mono font-semibold text-foreground tracking-tight">
                  {formatDemoSymbol(order.symbol)}
                </span>
                <DirectionBadge
                  type={isBuy ? "LONG" : "SHORT"}
                  size="xs"
                />
                <span className="text-border-strong/70" aria-hidden="true">·</span>
                <span className="inline-flex items-baseline gap-1 font-mono tabular-nums text-foreground/90">
                  <span>{Number((order.size / 100).toFixed(2))}</span>
                  <span className="font-sans text-micro text-muted-foreground">lot</span>
                </span>
                {!pending && lev > 0 && (
                  <>
                    <span className="text-border-strong/70" aria-hidden="true">·</span>
                    <span className="font-mono text-micro tabular-nums text-muted-foreground">
                      1:{lev}
                    </span>
                  </>
                )}
              </span>
            }
          />

          <Dialog.Body className="space-y-4">
            {/* Compact 4-Column Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 rounded-xl border border-border/65 bg-muted/25 dark:bg-white/[0.02] overflow-hidden">
              <div className="flex flex-col gap-1 px-3 py-2.5 min-w-0 border-r border-b sm:border-b-0 border-border/55">
                <span className="font-sans text-micro font-medium text-muted-foreground whitespace-nowrap">
                  {pending
                    ? order.stop
                      ? vi
                        ? "Kích hoạt"
                        : "Trigger"
                      : "Limit"
                    : vi
                      ? "Giá vào"
                      : "Entry"}
                </span>
                <span className="font-mono text-caption font-semibold tabular-nums text-foreground whitespace-nowrap">
                  {entryTicks > 0 ? formatTicks(d, entryTicks) : "—"}
                </span>
              </div>
              <div className="flex flex-col gap-1 px-3 py-2.5 min-w-0 border-b sm:border-b-0 sm:border-r border-border/55">
                <span className="font-sans text-micro font-medium text-muted-foreground whitespace-nowrap">
                  {vi ? "Giá TT" : "Mark"}
                </span>
                <span className="font-mono text-caption font-semibold tabular-nums text-foreground whitespace-nowrap">
                  {markTicks > 0 ? formatTicks(d, markTicks) : "—"}
                </span>
              </div>
              <div className="flex flex-col gap-1 px-3 py-2.5 min-w-0 border-r border-border/55">
                <span className="font-sans text-micro font-medium text-muted-foreground whitespace-nowrap">
                  {pending
                    ? vi
                      ? "Giá trị"
                      : "Notional"
                    : vi
                      ? "Ký quỹ"
                      : "Margin"}
                </span>
                <span className="font-mono text-caption font-semibold tabular-nums text-foreground whitespace-nowrap">
                  {pending
                    ? positionValueCents > 0
                      ? formatUsd(positionValueCents / 100)
                      : "—"
                    : marginCents > 0
                      ? formatUsd(marginCents / 100)
                      : "—"}
                </span>
              </div>
              <div className="flex flex-col gap-1 px-3 py-2.5 min-w-0">
                <span className="font-sans text-micro font-medium text-muted-foreground whitespace-nowrap">
                  {pending
                    ? vi
                      ? "Tối thiểu"
                      : "Min. gap"
                    : vi
                      ? "Thanh lý"
                      : "Est. Liq."}
                </span>
                <span
                  className={cn(
                    "font-mono text-caption font-semibold tabular-nums whitespace-nowrap",
                    !pending && liqTicks !== null ? "text-bear" : "text-muted-foreground",
                  )}
                >
                  {pending
                    ? `${minDist} pts`
                    : liqTicks !== null
                      ? formatTicks(d, liqTicks)
                      : "—"}
                </span>
              </div>
            </div>

            <form
              id={formId}
              className="flex flex-col gap-4 w-full min-w-0"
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
                      ? `Đã lưu thay đổi ${pending ? "lệnh chờ" : "vị thế"} ${order.symbol}`
                      : `Saved changes for ${order.symbol} ${pending ? "order" : "position"}`,
                    { duration: 3000 },
                  );
                  setOpen(false);
                } else {
                  setError(
                    errorTextMap[demo.error] ??
                      (vi
                        ? "Chưa lưu. Kiểm tra lại mức giá và phiên giao dịch."
                        : "Not saved. Check prices and session status."),
                  );
                }
              }}
            >
              {pending && (
                <div className="space-y-1.5">
                  <Label
                    htmlFor={`${formId}-limit`}
                    className="flex items-center justify-between gap-2 text-caption font-medium text-foreground/85"
                  >
                    <span>
                      {order.stop
                        ? vi
                          ? "Giá kích hoạt (Stop)"
                          : "Trigger price (Stop)"
                        : vi
                          ? "Giá giới hạn (Limit)"
                          : "Limit price"}
                    </span>
                    {limitHintMax && (
                      <span className="font-mono text-micro tabular-nums text-muted-foreground">
                        {limitHintMax}
                      </span>
                    )}
                  </Label>
                  <Input.Group
                    size="md"
                    className={cn(
                      "h-10",
                      limitIssue && "border-bear/70 ring-bear/15",
                    )}
                  >
                    <Input
                      id={`${formId}-limit`}
                      aria-label={order.stop ? "Stop" : "Limit"}
                      inputMode="decimal"
                      placeholder={vi ? "Nhập mức giá" : "Enter price"}
                      className="font-mono text-body font-medium tabular-nums placeholder:font-sans placeholder:text-caption placeholder:font-normal placeholder:text-muted-foreground/70"
                      value={draft.limit}
                      onChange={(e) => {
                        setDraft({ ...draft, limit: e.target.value });
                        setError("");
                      }}
                    />
                    <Input.Addon align="end" className="font-mono text-micro text-muted-foreground">
                      USD
                    </Input.Addon>
                  </Input.Group>
                </div>
              )}

              {/* PanelUI Segmented Unit Tabs */}
              <Tabs
                variant="segmented"
                value={mode}
                onValueChange={(next) => {
                  if (next) switchMode(next as TpSlInputMode);
                }}
                className="gap-0"
              >
                <Tabs.List
                  aria-label={vi ? "Chế độ nhập TP/SL" : "TP/SL input mode"}
                  className="grid w-full grid-cols-4"
                >
                  {(
                    [
                      ["price", vi ? "Giá" : "Price"],
                      ["points", vi ? "Điểm" : "Points"],
                      ["pnl", "PnL ($)"],
                      ["roe", "ROE%"],
                    ] as const
                  ).map(([m, label]) => (
                    <Tabs.Trigger
                      key={m}
                      value={m}
                      className="h-8 px-2 font-sans text-caption font-medium"
                    >
                      {label}
                    </Tabs.Trigger>
                  ))}
                </Tabs.List>
              </Tabs>

              {/* Stop Loss */}
              <div className="space-y-1.5">
                <Label
                  htmlFor={`${formId}-sl`}
                  className="flex items-center justify-between gap-2 font-sans text-caption font-medium text-foreground/90"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-bear" />
                    <span>{vi ? "Cắt lỗ" : "Stop loss"}</span>
                  </span>
                  {estSlCents !== null ? (
                    <span
                      className={cn(
                        "font-mono text-micro font-medium tabular-nums",
                        estSlCents >= 0 ? "text-bull" : "text-bear",
                      )}
                    >
                      {formatSignedCents(estSlCents)}
                      {equityCents > 0
                        ? ` (${((estSlCents / equityCents) * 100).toFixed(2)}%)`
                        : ""}
                    </span>
                  ) : slBoundHint ? (
                    <span className="font-mono text-micro font-normal tabular-nums text-muted-foreground">
                      {slBoundHint}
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
                        ? vi
                          ? "Nhập giá cắt lỗ"
                          : "Enter stop loss price"
                        : mode === "points"
                          ? vi
                            ? "Số điểm từ giá vào"
                            : "Points from entry"
                          : mode === "pnl"
                            ? vi
                              ? "Mức lỗ dự kiến (USD)"
                              : "Risk amount in USD"
                            : vi
                              ? "Tỷ lệ lỗ trên ký quỹ (%)"
                              : "Loss % of margin"
                    }
                    className="font-mono text-body font-medium tabular-nums placeholder:font-sans placeholder:text-caption placeholder:font-normal placeholder:text-muted-foreground/70"
                    value={draft.sl}
                    onChange={(e) => {
                      setDraft({ ...draft, sl: e.target.value });
                      setError("");
                    }}
                  />
                  <Input.Addon align="end" className="gap-1.5 pe-2">
                    {mode !== "price" &&
                      slTicks !== null &&
                      Number.isFinite(slTicks) && (
                        <span className="font-mono text-micro tabular-nums text-muted-foreground">
                          ≈ {formatTicks(d, slTicks)}
                        </span>
                      )}
                    {draft.sl ? (
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        aria-label={vi ? "Xóa SL" : "Clear SL"}
                        onClick={() => {
                          setDraft({ ...draft, sl: "" });
                          setError("");
                        }}
                        className="size-6 rounded-md text-muted-foreground hover:text-foreground"
                      >
                        <XIcon className="size-3.5" />
                      </Button>
                    ) : (
                      <span className="font-mono text-micro text-muted-foreground pe-1">
                        {modeAddon}
                      </span>
                    )}
                  </Input.Addon>
                </Input.Group>
                {/* Smart SL Quick Presets + Manual % */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={!canBreakEven}
                      onClick={() => {
                        if (canBreakEven) {
                          setCustomSlPct("");
                          applyTargetTicks("sl", breakEven, true);
                        }
                      }}
                      title={canBreakEven
                        ? `SL → ${formatTicks(d, breakEven)} · ${vi ? "Đã tính phí và swap" : "Includes fees and swap"}`
                        : vi ? "Chưa đủ khoảng cách hoặc SL đã tốt hơn" : "Too close to market or already protected"}
                      className="h-7 rounded-full px-2.5 font-mono text-micro tabular-nums text-muted-foreground hover:text-foreground"
                    >
                      BE
                    </Button>
                    {[0.25, 0.5, 1].map((pct) => {
                      const matches =
                        equityCents > 0 &&
                        estSlCents !== null &&
                        estSlCents < 0 &&
                        Math.abs(((-estSlCents / equityCents) * 100) - pct) < 0.04;
                      return (
                        <Button
                          key={`sl-${pct}`}
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={!entryTicks || equityCents <= 0 || valuePerTickCents <= 0}
                          onClick={() => {
                            setCustomSlPct("");
                            applyRiskPctPreset("sl", pct);
                          }}
                          className={cn(
                            "h-7 rounded-full px-2.5 font-mono text-micro tabular-nums",
                            matches
                              ? "border-bear/50 bg-bear/12 text-bear font-semibold"
                              : "text-muted-foreground hover:text-bear hover:border-bear/40",
                          )}
                        >
                          -{pct}%
                        </Button>
                      );
                    })}
                    <div
                      className={cn(
                        "inline-flex h-7 items-center rounded-full border border-input bg-background/80 px-2.5 transition-colors focus-within:border-bear/60 focus-within:ring-2 focus-within:ring-bear/15 dark:bg-input/30",
                        (!entryTicks || equityCents <= 0 || valuePerTickCents <= 0) && "opacity-50",
                      )}
                    >
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={vi ? "Nhập % cắt lỗ thủ công" : "Custom stop loss risk percent"}
                        placeholder={vi ? "Tùy chỉnh" : "Custom"}
                        disabled={!entryTicks || equityCents <= 0 || valuePerTickCents <= 0}
                        value={customSlPct}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setCustomSlPct(raw);
                          const n = Number(raw.replace(",", "."));
                          if (Number.isFinite(n) && n > 0 && n <= 100) {
                            applyRiskPctPreset("sl", n);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const n = Number(customSlPct.replace(",", "."));
                            if (Number.isFinite(n) && n > 0 && n <= 100) {
                              applyRiskPctPreset("sl", n);
                            }
                          }
                        }}
                        className="w-12 bg-transparent font-mono text-micro tabular-nums text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground/70"
                      />
                      <span className="ms-1 font-mono text-micro text-muted-foreground select-none">
                        %
                      </span>
                    </div>
                  </div>
                  {slIssue && (
                    <span className="font-sans text-micro text-bear text-right truncate">
                      {slBoundHint
                        ? `${vi ? "Cần" : "Need"} ${slBoundHint}`
                        : vi
                          ? "Không hợp lệ"
                          : "Invalid"}
                    </span>
                  )}
                </div>
              </div>

              {/* Take Profit */}
              <div className="space-y-1.5">
                <Label
                  htmlFor={`${formId}-tp`}
                  className="flex items-center justify-between gap-2 font-sans text-caption font-medium text-foreground/90"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-bull" />
                    <span>{vi ? "Chốt lời" : "Take profit"}</span>
                  </span>
                  {estTpCents !== null ? (
                    <span
                      className={cn(
                        "font-mono text-micro font-medium tabular-nums",
                        estTpCents >= 0 ? "text-bull" : "text-bear",
                      )}
                    >
                      {formatSignedCents(estTpCents)}
                      {equityCents > 0
                        ? ` (${((estTpCents / equityCents) * 100).toFixed(2)}%)`
                        : ""}
                    </span>
                  ) : tpBoundHint ? (
                    <span className="font-mono text-micro font-normal tabular-nums text-muted-foreground">
                      {tpBoundHint}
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
                        ? vi
                          ? "Nhập giá chốt lời"
                          : "Enter take profit price"
                        : mode === "points"
                          ? vi
                            ? "Số điểm từ giá vào"
                            : "Points from entry"
                          : mode === "pnl"
                            ? vi
                              ? "Mục tiêu lãi dự kiến (USD)"
                              : "Target profit in USD"
                            : vi
                              ? "Tỷ lệ lãi trên ký quỹ (%)"
                              : "Profit % of margin"
                    }
                    className="font-mono text-body font-medium tabular-nums placeholder:font-sans placeholder:text-caption placeholder:font-normal placeholder:text-muted-foreground/70"
                    value={draft.tp}
                    onChange={(e) => {
                      setDraft({ ...draft, tp: e.target.value });
                      setError("");
                    }}
                  />
                  <Input.Addon align="end" className="gap-1.5 pe-2">
                    {mode !== "price" &&
                      tpTicks !== null &&
                      Number.isFinite(tpTicks) && (
                        <span className="font-mono text-micro tabular-nums text-muted-foreground">
                          ≈ {formatTicks(d, tpTicks)}
                        </span>
                      )}
                    {draft.tp ? (
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        aria-label={vi ? "Xóa TP" : "Clear TP"}
                        onClick={() => {
                          setDraft({ ...draft, tp: "" });
                          setError("");
                        }}
                        className="size-6 rounded-md text-muted-foreground hover:text-foreground"
                      >
                        <XIcon className="size-3.5" />
                      </Button>
                    ) : (
                      <span className="font-mono text-micro text-muted-foreground pe-1">
                        {modeAddon}
                      </span>
                    )}
                  </Input.Addon>
                </Input.Group>
                {/* Smart TP Quick Presets + Manual R / % */}
                {(() => {
                  const effectiveTpUnit: "r" | "pct" =
                    hasValidSlRisk ? (customTpUnit ?? "r") : "pct";
                  const tpCanPct = Boolean(
                    entryTicks && equityCents > 0 && valuePerTickCents > 0,
                  );
                  const tpCustomDisabled =
                    effectiveTpUnit === "r" ? !hasValidSlRisk : !tpCanPct;
                  const applyCustomTp = (raw: string, unit: "r" | "pct") => {
                    const n = Number(raw.replace(",", "."));
                    if (!Number.isFinite(n) || n <= 0 || n > 100) return;
                    if (unit === "r") applyRMultipleTp(n);
                    else applyRiskPctPreset("tp", n);
                  };
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {hasValidSlRisk
                          ? [1, 2, 3].map((r) => {
                              const matches =
                                rrRatio !== null && Math.abs(rrRatio - r) < 0.03;
                              return (
                                <Button
                                  key={`tp-${r}r`}
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  onClick={() => {
                                    setCustomTpVal("");
                                    applyRMultipleTp(r);
                                  }}
                                  className={cn(
                                    "h-7 rounded-full px-2.5 font-mono text-micro tabular-nums",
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
                                key={`tp-${pct}p`}
                                type="button"
                                size="xs"
                                variant="outline"
                                disabled={!tpCanPct}
                                onClick={() => {
                                  setCustomTpVal("");
                                  applyRiskPctPreset("tp", pct);
                                }}
                                className="h-7 rounded-full px-2.5 font-mono text-micro tabular-nums text-muted-foreground hover:text-bull hover:border-bull/40"
                              >
                                +{pct}%
                              </Button>
                            ))}
                        <div
                          className={cn(
                            "inline-flex h-7 items-center rounded-full border border-input bg-background/80 px-2.5 transition-colors focus-within:border-bull/60 focus-within:ring-2 focus-within:ring-bull/15 dark:bg-input/30",
                            tpCustomDisabled && "opacity-50",
                          )}
                        >
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={
                              effectiveTpUnit === "r"
                                ? vi ? "Nhập bội số R chốt lời thủ công" : "Custom take profit R multiple"
                                : vi ? "Nhập % chốt lời thủ công" : "Custom take profit percent"
                            }
                            placeholder={vi ? "Tùy chỉnh" : "Custom"}
                            disabled={tpCustomDisabled}
                            value={customTpVal}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setCustomTpVal(raw);
                              applyCustomTp(raw, effectiveTpUnit);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                applyCustomTp(customTpVal, effectiveTpUnit);
                              }
                            }}
                            className="w-12 bg-transparent font-mono text-micro tabular-nums text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground/70"
                          />
                          {hasValidSlRisk && tpCanPct ? (
                            <button
                              type="button"
                              onClick={() => {
                                const nextUnit: "r" | "pct" =
                                  effectiveTpUnit === "r" ? "pct" : "r";
                                setCustomTpUnit(nextUnit);
                                applyCustomTp(customTpVal, nextUnit);
                              }}
                              title={
                                vi
                                  ? "Bấm để đổi giữa R và %"
                                  : "Click to toggle between R and %"
                              }
                              className="ms-1 cursor-pointer rounded px-0.5 font-mono text-micro font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            >
                              {effectiveTpUnit === "r" ? "R" : "%"}
                            </button>
                          ) : (
                            <span className="ms-1 font-mono text-micro text-muted-foreground select-none">
                              {effectiveTpUnit === "r" ? "R" : "%"}
                            </span>
                          )}
                        </div>
                      </div>
                      {tpIssue && (
                        <span className="font-sans text-micro text-bear text-right truncate">
                          {tpBoundHint
                            ? `${vi ? "Cần" : "Need"} ${tpBoundHint}`
                            : vi
                              ? "Không hợp lệ"
                              : "Invalid"}
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Visual Risk/Reward Ladder */}
              {ladder && (
                <div className="space-y-1.5 rounded-xl border border-border/60 bg-muted/25 dark:bg-white/[0.02] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-micro">
                    <span className="font-sans font-medium text-muted-foreground">
                      {vi ? "Tỷ lệ Rủi ro / Lợi nhuận" : "Risk / Reward"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold">
                      {rrRatio !== null ? (
                        <Badge
                          variant={
                            Math.round(rrRatio * 100) >= 200
                              ? "success"
                              : Math.round(rrRatio * 100) >= 100
                                ? "secondary"
                                : "warning"
                          }
                          size="sm"
                          className="h-4.5 px-1.5 font-mono tabular-nums text-micro"
                        >
                          1:{rrRatio.toFixed(2)}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </span>
                  </div>
                  <div className="relative flex h-3 items-center" aria-hidden="true">
                    <div className="relative h-1.5 w-full rounded-full bg-border/60 overflow-hidden">
                      {ladder.slPct !== null && (
                        <div
                          className="absolute inset-y-0 bg-bear/70"
                          style={{
                            left: `${Math.min(ladder.slPct, ladder.entryPct)}%`,
                            width: `${Math.abs(ladder.entryPct - ladder.slPct)}%`,
                          }}
                        />
                      )}
                      {ladder.tpPct !== null && (
                        <div
                          className="absolute inset-y-0 bg-bull/75"
                          style={{
                            left: `${Math.min(ladder.tpPct, ladder.entryPct)}%`,
                            width: `${Math.abs(ladder.tpPct - ladder.entryPct)}%`,
                          }}
                        />
                      )}
                    </div>
                    <span
                      className="absolute h-3 w-0.5 -translate-x-1/2 rounded-full bg-foreground/80"
                      style={{ left: `${ladder.entryPct}%` }}
                      title="Entry"
                    />
                    {ladder.slPct !== null && (
                      <span
                        className="absolute size-2.5 -translate-x-1/2 rounded-full border-2 border-card bg-bear"
                        style={{ left: `${ladder.slPct}%` }}
                      />
                    )}
                    {ladder.tpPct !== null && (
                      <span
                        className="absolute size-2.5 -translate-x-1/2 rounded-full border-2 border-card bg-bull"
                        style={{ left: `${ladder.tpPct}%` }}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono text-micro tabular-nums text-muted-foreground">
                    {isBuy ? (
                      <>
                        <span className={cn(slTicks !== null && "text-bear/90")}>
                          SL {slTicks !== null && Number.isFinite(slTicks) ? formatTicks(d, slTicks) : "—"}
                        </span>
                        <span className="text-foreground/75">
                          {vi ? "Vào" : "Entry"} {formatTicks(d, entryTicks)}
                        </span>
                        <span className={cn(tpTicks !== null && "text-bull/90")}>
                          TP {tpTicks !== null && Number.isFinite(tpTicks) ? formatTicks(d, tpTicks) : "—"}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className={cn(tpTicks !== null && "text-bull/90")}>
                          TP {tpTicks !== null && Number.isFinite(tpTicks) ? formatTicks(d, tpTicks) : "—"}
                        </span>
                        <span className="text-foreground/75">
                          {vi ? "Vào" : "Entry"} {formatTicks(d, entryTicks)}
                        </span>
                        <span className={cn(slTicks !== null && "text-bear/90")}>
                          SL {slTicks !== null && Number.isFinite(slTicks) ? formatTicks(d, slTicks) : "—"}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {slPastLiq && (
                <Alert tone="warning" variant="plain">
                  <Alert.Icon />
                  <Alert.Description className="text-caption">
                    {vi
                      ? `SL nằm ngoài mức thanh lý dự kiến (${formatTicks(d, liqTicks)}). Tài khoản có thể bị Stop-Out trước khi chạm SL.`
                      : `SL sits past Est. Liq. (${formatTicks(d, liqTicks)}). Stop-out may trigger before SL.`}
                  </Alert.Description>
                </Alert>
              )}

              {marketClosed && (
                <Alert tone="warning" variant="plain">
                  <Alert.Icon />
                  <Alert.Description className="text-caption">
                    {vi
                      ? "Phiên đang đóng, chưa thể sửa lệnh."
                      : "Market is closed. Orders cannot be modified."}
                  </Alert.Description>
                </Alert>
              )}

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

          <Dialog.Footer>
            <Dialog.Close render={<Button variant="secondary" size="sm" className="font-sans" />}>
              {vi ? "Hủy" : "Cancel"}
            </Dialog.Close>
            <Button
              type="submit"
              form={formId}
              size="sm"
              loading={demo.pending}
              disabled={invalid || demo.pending}
              className="font-sans font-semibold"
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
  disableInnerScroll = false,
}: {
  vi: boolean;
  ids: string[];
  select: (s: string) => void;
  deck: boolean;
  orderCardClassName?: string;
  disableInnerScroll?: boolean;
}) {
  const demo = useDemo()!;
  const snapshot = demo.snapshot;
  const orders = useMemo(
    () =>
      snapshot?.account.pending.filter((o) => ids.includes(String(o.id))) ?? [],
    [snapshot?.account.pending, ids],
  );
  const getOrderKey = useCallback((o: Order) => String(o.id), []);
  const animatedOrders = useAnimatedOrderList({
    items: orders,
    getKey: getOrderKey,
    resetKey: `${deck ? "deck" : "table"}`,
    enterMs: 680,
    exitMs: 460,
  });
  const renderedOrders = useMemo(
    () => animatedOrders.entries.map((e) => e.item),
    [animatedOrders.entries],
  );
  const getOrderRowMeta = useCallback(
    (o: Order) => {
      const entry = animatedOrders.metaByKey.get(getOrderKey(o));
      if (!entry || entry.phase === "idle") return undefined;
      return {
        phase: entry.phase,
        tone: "pending" as const,
        exitTone: "neutral" as const,
        delayMs: entry.delayMs,
      };
    },
    [animatedOrders.metaByKey, getOrderKey],
  );
  const {
    scrollRef: deckScrollRef,
    isMulti: hasMultipleDeckOrders,
    onKeyDown: handleDeckKeyDown,
  } = useDeckStepScroll({
    enabled: deck && !disableInnerScroll,
    itemSelector: '[data-slot="order-deck-row"]',
    itemCount: animatedOrders.entries.length,
  });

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
            {formatDemoSymbol(o.symbol)}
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
              <span className={o.tp ? "text-bull/85" : "text-muted-foreground/75"}>
                {formatTicks(d, o.tp) || "—"}
              </span>
              {" / "}
              <span className={o.sl ? "text-bear/85" : "text-muted-foreground/75"}>
                {formatTicks(d, o.sl) || "—"}
              </span>
            </span>
          );
        },
      },
      {
        id: "placed",
        header: vi ? "Thời gian tạo" : "Creation Time",
        headerClassName: "hidden lg:table-cell whitespace-nowrap pl-6",
        className: "hidden lg:table-cell pl-6",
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
          <div
            className="inline-flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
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

  const renderOrderCard = (
    o: Order,
    phase: OrderMotionPhase = "idle",
    delayMs = 0,
  ) => {
    const isExiting = phase === "exiting";
    const isFilled = isExiting && Boolean(snapshot?.account.positions.some((p) => p.id === o.id));
    const exitLabel = isFilled
      ? vi
        ? "Đã khớp"
        : "Filled"
      : vi
        ? "Đã hủy"
        : "Cancelled";
    const exitTone: "profit" | "neutral" = isFilled ? "profit" : "neutral";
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
    const orderSpec = demoSpecFor(snapshot, o.symbol);
    const orderValueUsd =
      orderSpec && targetTicks > 0
        ? contractCents(orderSpec, targetTicks, o.size) / 100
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
      <div
        key={`d-demo-ord-slot-${o.id}`}
        data-slot="order-ticket-slot"
        data-order-phase={phase !== "idle" ? phase : undefined}
        data-order-tone={phase === "entering" ? "pending" : undefined}
        data-order-exit-tone={phase === "exiting" ? exitTone : undefined}
        style={
          phase !== "idle" && delayMs > 0
            ? ({ "--ticket-delay": `${delayMs}ms` } as React.CSSProperties)
            : undefined
        }
        aria-hidden={isExiting || undefined}
        inert={isExiting || undefined}
        className="order-ticket-slot"
      >
        <div className="order-ticket-slot-inner">
          <article
            key={`d-demo-ord-${o.id}`}
            data-slot="order-deck-row"
            data-layout="two-tier"
            onClick={isExiting ? undefined : () => select(o.symbol)}
            className={cn(
              "order-ticket-card group relative shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card/85 transition-[background-color,border-color] duration-150",
              !isExiting && "snap-start snap-always cursor-pointer hover:border-border-strong hover:bg-card",
              "flex flex-col h-[var(--dock-card-h,auto)]",
            )}
          >
            {/* Tier 1: Command Header */}
        <div
          data-slot="order-tier-header"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-1 px-2.5 py-1.5 sm:px-4 sm:py-2 border-b border-border/60 min-w-0 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                select(o.symbol);
              }}
              className="min-h-6 sm:min-h-0 h-auto p-0 font-mono text-sm font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer touch-manipulation"
            >
              {formatDemoSymbol(o.symbol)}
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
            <span className="text-xs font-medium text-foreground/85 truncate">
              {kindLabel}
            </span>
            <span className="hidden sm:inline font-mono text-xs text-muted-foreground">
              #{o.id}
            </span>
          </div>

          <div className="contents sm:ml-auto sm:flex sm:items-center sm:justify-end sm:gap-x-3">
            <div className="text-right leading-tight">
              <div className="font-mono text-sm sm:text-base font-bold tabular-nums leading-none text-foreground">
                {formattedTarget}
              </div>
              <div className="mt-0.5 font-sans text-micro sm:text-xs text-muted-foreground leading-none">
                {o.stop
                  ? vi
                    ? "Đang chờ kích hoạt"
                    : "Waiting for trigger"
                  : vi
                    ? "Chờ khớp lệnh Limit"
                    : "Waiting for Limit fill"}
              </div>
            </div>

            {isExiting ? (
              <span
                aria-hidden="true"
                className="order-ticket-exit-stamp hidden sm:inline-flex h-7 shrink-0 items-center rounded-md px-2.5 font-mono text-micro font-semibold uppercase tracking-wide"
              >
                {exitLabel}
              </span>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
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
                  className="h-7 px-2.5 gap-1.5 text-xs font-medium border-border/70 text-muted-foreground hover:not-disabled:border-bear/45 hover:not-disabled:bg-bear/10 hover:not-disabled:text-bear shrink-0"
                >
                  <Trash2Icon className="size-3.5" />
                  <span>{vi ? "Hủy lệnh" : "Cancel"}</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Tier 2: Machined Ruler (left, 8 cols) | Order Matrix (right, 4 cols) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border/60">
          <div className="md:col-span-8 min-w-0 flex items-center px-2.5 py-1.5 sm:px-4 sm:py-2.5">
            <div className="flex flex-col gap-1 sm:gap-2 min-w-0 w-full select-none">
              <div className="flex flex-wrap items-center justify-between gap-x-2 sm:gap-x-3 gap-y-0.5 text-micro sm:text-xs font-mono tabular-nums leading-none">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span className="font-sans text-muted-foreground">
                    {vi ? "Giá TT" : "Mark"}
                  </span>
                  <span className="font-bold text-foreground">{formattedMark}</span>
                  <span className="text-muted-foreground/70">→</span>
                  <span className="font-sans text-muted-foreground">
                    {o.stop ? (vi ? "Kích hoạt" : "Trigger") : "Limit"}
                  </span>
                  <span className="font-semibold text-foreground">{formattedTarget}</span>
                </span>
                <div className="inline-flex items-center gap-2 shrink-0 ml-auto">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold bg-muted/60 text-muted-foreground">
                    <span
                      className={cn("size-1.5 rounded-full shrink-0", dotColor)}
                      aria-hidden="true"
                    />
                    {o.stop ? (vi ? "Chờ kích hoạt" : "Stop") : "Limit"}
                  </span>
                  {hasDistance && (
                    <span className="text-muted-foreground">
                      {diffPrice >= 0 ? "+" : ""}
                      {diffPrice.toFixed(dec)} ({diffPct >= 0 ? "+" : ""}
                      {diffPct.toFixed(2)}%)
                    </span>
                  )}
                </div>
              </div>

              <div className="relative w-full h-3.5 sm:h-5 flex items-center" aria-hidden="true">
                <div className="relative w-full h-1.5 rounded-full overflow-hidden bg-muted/65 border border-border/55">
                  <div
                    className={cn(
                      "absolute inset-y-0 left-0 transition-[width] duration-300 ease-out",
                      barFillColor,
                    )}
                    style={{ width: `${trackFillPct}%` }}
                  />
                </div>
                <span className="absolute left-0 w-[2px] h-3 rounded-full bg-foreground/50 pointer-events-none" />
                <span className="absolute right-0 w-[2px] h-3 rounded-full bg-primary/75 pointer-events-none" />
                <span
                  className={cn(
                    "absolute -translate-x-1/2 size-3 rotate-45 rounded-[2px] border-2 border-card ring-1 ring-foreground/20 pointer-events-none transition-[left] duration-300 ease-out",
                    dotColor,
                  )}
                  style={{ left: `${dotPosPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-micro sm:text-xs font-mono tabular-nums leading-none">
                <span className="inline-flex items-baseline gap-1 text-muted-foreground">
                  <span className="font-sans">SL</span>
                  <span className={cn("font-semibold", o.sl ? "text-bear" : "text-muted-foreground")}>
                    {slText}
                  </span>
                </span>
                <span className="inline-flex items-baseline gap-1 text-muted-foreground ml-auto">
                  <span className="font-sans">TP</span>
                  <span className={cn("font-semibold", o.tp ? "text-bull" : "text-muted-foreground")}>
                    {tpText}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div
            data-slot="order-exposure-matrix"
            className="md:col-span-4 min-w-0 grid grid-cols-2 content-center gap-x-4 md:gap-x-6 gap-y-1 sm:gap-y-2 px-2.5 py-1.5 sm:px-4 sm:py-2.5 text-micro sm:text-xs leading-tight"
          >
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {vi ? "Giá trị lệnh" : "Order Value"}
              </div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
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
              </div>
            </div>
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {vi ? "Giá hiện tại" : "Mark"}
              </div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                {formattedMark}
              </div>
            </div>
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">TIF</div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                GTC
              </div>
            </div>
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {vi ? "Đặt lúc" : "Placed"}
              </div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                {createdStr}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Action Footer */}
        <div className="sm:hidden border-t border-border/60 px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0">
          <span className="font-mono text-micro text-muted-foreground tabular-nums truncate">
            {createdStr} · GTC
          </span>
          {isExiting ? (
            <span
              aria-hidden="true"
              className="order-ticket-exit-stamp inline-flex h-7 shrink-0 items-center rounded-md px-2.5 font-mono text-micro font-semibold uppercase tracking-wide"
            >
              {exitLabel}
            </span>
          ) : (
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
                className="h-7 px-2.5 gap-1 text-micro font-medium border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 shrink-0"
              >
                <Trash2Icon className="size-3" />
                <span>{vi ? "Hủy lệnh" : "Cancel"}</span>
              </Button>
            </div>
          )}
        </div>
          </article>
        </div>
      </div>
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
            {animatedOrders.entries.length === 0 ? (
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
                ref={deckScrollRef}
                role="region"
                aria-label={vi ? "Lệnh chờ đang mở" : "Open orders"}
                tabIndex={hasMultipleDeckOrders ? 0 : -1}
                onKeyDown={handleDeckKeyDown}
                className={cn(
                  "flex-1 min-h-0 overscroll-contain p-1.5",
                  hasMultipleDeckOrders && !disableInnerScroll
                    ? "overflow-y-auto snap-y snap-mandatory scroll-pt-1.5 scrollbar-thin sm:[scrollbar-gutter:stable]"
                    : "overflow-y-hidden",
                )}
              >
                <div data-dock-measure="true" className="flex flex-col">
                  {animatedOrders.entries.map((entry) =>
                    renderOrderCard(entry.item, entry.phase, entry.delayMs),
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <TradingTable
            variant="terminal"
            stickyHeader
            flushPadding
            maxHeight="100%"
            scrollLabel={vi ? "Lệnh chờ đang mở" : "Open orders"}
            data={renderedOrders}
            columns={columns}
            rowKey={(o) => String(o.id)}
            getRowMeta={getOrderRowMeta}
            onRowClick={(o) => select(o.symbol)}
            emptyText={vi ? "Không có lệnh chờ" : "No pending orders"}
            containerClassName="flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
          />
        )}
      </DockViewTransition>
    </div>
  );
}
