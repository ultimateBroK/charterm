"use client";

import { DemoTicketHeader } from "./demo-ticket-header";
import { DemoQuoteSelector } from "./demo-quote-selector";
import { DemoOrderSize } from "./demo-order-size";
import { DemoProtection } from "./demo-protection";
import { DemoOrderSummary } from "./demo-order-summary";

import { useEffect, useId, useState } from "react";
import { Gauge, GaugeTrack, GaugeArc, GaugeTicks } from "@/components/gauge";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { Tooltip } from "@/components/panelui/tooltip";
import { useI18n } from "@/lib/i18n";
import { useDemo } from "@/lib/gate/use-demo";
import { PREPARE_SIGNAL_ORDER_EVENT, type PrepareSignalOrderDetail } from "@/lib/desk/signals-client";
import {
  demoLotPresets,
  demoMaxLot,
  digits,
  feeCents,
  formatCountdown,
  formatDemoSymbol,
  leverage,
  lotSizeFromUsd,
  scaled,
  contractCents,
  type OrderSizeUnit,
  type Snapshot,
  type Ticket,
} from "@/lib/gate/demo";

import { money, color } from "./demo-format";
import { ClearHistoryDialog } from "./demo-account-dialogs";
export { ClearHistoryDialog } from "./demo-account-dialogs";

function DemoTicketSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading order ticket"
      className="flex flex-col gap-3 px-3 py-2.5 motion-reduce:animate-none"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-5 w-20 rounded-md bg-muted/55 animate-pulse" />
          <div className="h-4 w-14 rounded-full bg-muted/40 animate-pulse" />
        </div>
        <div className="h-7 w-16 rounded-full bg-muted/45 animate-pulse" />
      </div>
      <div className="h-8 w-full rounded-xl bg-muted/35 animate-pulse" />
      <div className="h-9 w-full rounded-xl bg-muted/30 animate-pulse" />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
        <div className="h-[3.375rem] rounded-xl bg-muted/40 animate-pulse" />
        <div className="h-6 w-8 rounded-md bg-muted/25 animate-pulse" />
        <div className="h-[3.375rem] rounded-xl bg-muted/40 animate-pulse" />
      </div>
      <div className="h-10 w-full rounded-xl bg-muted/35 animate-pulse" />
      <div className="grid grid-cols-2 gap-2">
        <div className="h-9 rounded-xl bg-muted/30 animate-pulse" />
        <div className="h-9 rounded-xl bg-muted/30 animate-pulse" />
      </div>
      <div className="space-y-2 border-t border-border/40 pt-2.5">
        <div className="h-3 w-full rounded bg-muted/30 animate-pulse" />
        <div className="h-3 w-4/5 rounded bg-muted/25 animate-pulse" />
        <div className="h-3 w-3/4 rounded bg-muted/25 animate-pulse" />
      </div>
      <div className="h-10 w-full rounded-xl bg-muted/45 animate-pulse" />
    </div>
  );
}

export function DemoOrderSpace() {
  const demo = useDemo();
  const vi = useI18n().locale === "vi";
  const isFutures = demo?.market === "futures";
  if (!demo?.snapshot) {
    const reason = demo?.reason;
    const isHardError =
      Boolean(demo?.offline) && reason !== "loading";
    if (!isHardError) {
      return <DemoTicketSkeleton />;
    }
    const message =
      reason === "contract"
        ? vi
          ? isFutures
            ? "Thiếu thông số hợp đồng Futures."
            : "Thiếu thông số hợp đồng CFD."
          : isFutures
            ? "Missing Futures contract specs."
            : "Missing CFD contract specs."
        : reason === "symbol"
          ? vi
            ? isFutures
              ? "Mã chưa hỗ trợ trên Gate Futures."
              : "Mã chưa hỗ trợ trên Gate CFD."
            : isFutures
              ? "Not listed on Gate Futures."
              : "Not listed on Gate CFD."
          : vi
            ? "Không kết nối được máy chủ demo."
            : "Demo server unreachable.";
    return (
      <div className="p-3">
        <div className="flex flex-col gap-2.5 rounded-xl border border-border/60 bg-muted/25 p-3">
          <p className="text-caption text-muted-foreground">{message}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void demo?.refresh()}
            className="w-fit"
          >
            {vi ? "Thử lại" : "Retry"}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <Tooltip.Provider>
      <OrderTicket key={demo.snapshot.spec.symbol} data={demo.snapshot} vi={vi} />
    </Tooltip.Provider>
  );
}

function useDemoTicketModel({ data, vi }: { data: Snapshot; vi: boolean }) {
  const demo = useDemo()!;
  const { spec, quote, account } = data;
  const isFutures = demo.market === "futures" || data.market === "futures" || spec.market === "futures";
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

  const isSessionEnded = Boolean(quote?.until && quote.until <= data.now);
  const statusText = demo.offline
    ? vi
      ? "Mất kết nối"
      : "Offline"
    : !quote
      ? vi
        ? "Đang đồng bộ"
        : "Syncing"
      : !quote.open || isSessionEnded
        ? vi
          ? "Đóng cửa"
          : "Closed"
        : quote.mode === "0"
          ? vi
            ? "Tạm ngưng"
            : "Suspended"
          : !data.live
            ? vi
              ? "Giá trễ"
              : "Quote stale"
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
  const fee = feeCents(spec, size, entry);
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
          feeCents(spec, nextLots, entry) +
          contractCents(spec, quote.ask - quote.bid, nextLots);
        if (required <= budgetCents) break;
        nextLots -= spec.step;
      }
      if (nextLots < spec.min) nextLots = 0;
    }
    const effectiveBudget =
      !limit && nextLots >= spec.min
        ? contractCents(spec, entry, nextLots, lev) + feeCents(spec, nextLots, entry)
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
  const hasExcessDecimals = (raw: string, maxDecimals: number) => {
    const trimmed = raw.trim().replace(",", ".");
    const dot = trimmed.indexOf(".");
    return dot >= 0 && trimmed.length - dot - 1 > maxDecimals;
  };
  const errors: Record<string, string> = {
    unavailable:
      data.live && quote?.mode === "4"
        ? vi
          ? "Giá đã thay đổi. Kiểm tra lại lệnh."
          : "Quote changed. Review order."
        : statusText,
    size: hasExcessDecimals(sizeUnit === "lots" ? lots : usdInput, 2)
      ? vi
        ? "Tối đa 2 chữ số thập phân."
        : "Maximum 2 decimal places."
      : !validSize
        ? size > maximum
          ? vi
            ? `Khối lượng tối đa ${maximum / 100} lot cho ${formatDemoSymbol(symbol)}`
            : `Maximum volume is ${maximum / 100} lot for ${formatDemoSymbol(symbol)}`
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
    levels:
      (!points &&
        ((sl && hasExcessDecimals(sl, precision)) ||
          (tp && hasExcessDecimals(tp, precision)))) ||
      (points &&
        ((sl && hasExcessDecimals(sl, 0)) || (tp && hasExcessDecimals(tp, 0))))
        ? vi
          ? points
            ? "Điểm SL/TP phải là số nguyên."
            : `SL/TP tối đa ${precision} chữ số thập phân.`
          : points
            ? "SL/TP points must be whole numbers."
            : `SL/TP supports up to ${precision} decimals.`
        : vi
          ? "Kiểm tra khoảng cách SL/TP"
          : "Invalid SL/TP distance",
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
      setSl("");
      setTp("");
      if (limit) setTarget("");
    }
  }

  const leverageItems = spec.leverages.map((n) => ({
    value: String(n),
    label: `1:${n}`,
  }));
  const unitLabel = (u: OrderSizeUnit) =>
    u === "lots"
      ? isFutures
        ? vi
          ? "Đơn vị"
          : "Unit"
        : "Lot"
      : u === "value"
        ? vi
          ? "Giá trị (USD)"
          : "Value (USD)"
        : vi
          ? "Ký quỹ (USD)"
          : "Cost (USD)";

  const isEmptyPendingTarget = limit && target.trim() === "";
  const isEmptyUsdSize = sizeUnit !== "lots" && usdInput.trim() === "";
  const suppressEarlyIssue =
    (issue === "limit" && isEmptyPendingTarget) ||
    (issue === "size" && isEmptyUsdSize);
  const feedbackMessage = issue && !suppressEarlyIssue
    ? errors[issue]
    : demo.error
      ? (errors[demo.error] ??
        (vi ? "Không gửi được lệnh" : "Request failed"))
      : notice;
  const feedbackTone = "warning";

  return {
    symbol, demo, isFutures, isMarketOpen, vi, statusText, leverageItems, lev, locked, spec,
    setDetailsDialogOpen, sizeUnit, switchSizeUnit, unitLabel, setStatsDialogOpen,
    setBalanceDialogOpen, account, setClearHistoryDialogOpen, setResetDialogOpen, statsDialogOpen,
    data, balanceDialogOpen, clearHistoryDialogOpen, resetDialogOpen, detailsDialogOpen, quote,
    maximum, precision, price, hoursTz, setHoursTz, formatBoundary, boundaryTs, kind, setKind,
    setTarget, setNotice, side, setSide, spreadTicks, countdownText, limit, targetInputId, ticket,
    target, marketEntry, dir, step, size, setLots, lots, presets, usdInput, setUsdInput, validSize,
    marginPercents, freeMargin, entry, applyFreeMarginPct, sl, tp, setSl, setTp, points,
    convertProtection, slInputId, tpInputId, badStops, equityBase, setSizeUnit, margin, spread,
    fee, opposite, buy, pnl, issue, submit, feedbackMessage, feedbackTone,
  } as const;
}

export type DemoTicketModel = ReturnType<typeof useDemoTicketModel>;

function OrderTicket(props: Parameters<typeof useDemoTicketModel>[0]) {
  const model = useDemoTicketModel(props);
  const {
    setNotice, quote, vi, price, isFutures,
  } = model;
  const fundingPct =
    quote?.fundingRate != null
      ? `${(quote.fundingRate * 100).toFixed(4)}%`
      : "—";

  return (
    <div
      className="flex min-h-0 flex-col gap-3 overflow-y-auto px-3 py-2.5 text-body scrollbar-thin [&>*]:shrink-0"
      onChange={() => setNotice("")}
    >
      <DemoTicketHeader model={model} />
      {/* Quiet Hairline Day Stats Strip */}
      {isFutures && quote ? (
        <div className="grid grid-cols-4 divide-x divide-border/45 border-y border-border/50 py-1.5 font-mono text-micro tabular-nums">
          <div className="flex flex-col gap-0.5 pr-2 min-w-0">
            <span className="font-sans text-muted-foreground truncate">Mark</span>
            <span className="text-foreground font-medium truncate">{price(quote.mark)}</span>
          </div>
          <div className="flex flex-col gap-0.5 px-2 min-w-0">
            <span className="font-sans text-muted-foreground truncate">Index</span>
            <span className="text-foreground font-medium truncate">{price(quote.index)}</span>
          </div>
          <div className="flex flex-col gap-0.5 px-2 min-w-0">
            <span className="font-sans text-muted-foreground truncate">{vi ? "24h" : "Chg"}</span>
            <strong className={"font-semibold truncate " + color(quote.change ?? null)}>
              {quote.change != null ? `${quote.change > 0 ? "+" : ""}${quote.change.toFixed(2)}%` : "—"}
            </strong>
          </div>
          <div className="flex flex-col gap-0.5 pl-2 min-w-0 text-right">
            <span className="font-sans text-muted-foreground truncate">Funding</span>
            <span className="text-foreground font-medium truncate">{fundingPct}</span>
          </div>
        </div>
      ) : quote &&
        (quote.change != null || quote.high != null || quote.openPrice != null) ? (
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
        ) : null}

      <DemoQuoteSelector model={model} />
      <DemoOrderSize model={model} />
      <DemoProtection model={model} />
      <DemoOrderSummary model={model} />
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
  const isFutures = demo?.market === "futures" || data.market === "futures";
  const numbers = [
    [vi ? "Lãi/lỗ đã chốt" : "Realized P&L", t.realized],
    [isFutures ? "Taker fee" : "Commission", -commission],
    [isFutures ? "Funding" : "Swap", swap],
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
