"use client";

import { memo, useEffect, useId, useMemo, useState } from "react";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  FileTextIcon,
  InfoIcon,
  KeyRoundIcon,
  MinusIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RefreshCwIcon,
  RulerIcon,
  WifiIcon,
  WifiOffIcon,
} from "lucide-react";
import { MarginEquityGauge } from "@/components/trading/margin-equity-gauge";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Menu } from "@/components/panelui/menu";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";
import { usePrepareSignalOrder } from "@/lib/desk/use-prepare-signal-order";
import { useExness } from "@/lib/exness/use-exness";
import {
  fmtExnessMoney,
  fmtExnessPrice,
  type ExnessInstrumentConditions,
} from "@/lib/exness/types";
import { useI18n } from "@/lib/i18n";
import {
  decimalPlaces,
  exnessHasEnabledSession,
  exnessIsValidVolume,
  exnessLotFromRisk,
  exnessLotFromUsd,
  exnessLotPresets,
  exnessMargin,
  exnessNotional,
  exnessPnl,
  exnessSpreadCost,
  exnessStopOutBuffer,
  exnessSwapPerNight,
  formatExnessCountdown,
  getNextExnessOpenMs,
  numOr,
  parseExnessHmrPeriods,
  snapVolume,
  type ExnessSizeUnit,
} from "./exness-calc";
import { ExnessConfigDialog } from "./exness-config-dialog";
import {
  ExnessContractDetailsBody,
  type ContractDetailsTab,
} from "./exness-contract-details";

function formatClock(ms?: number): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export const ExnessAccountHeaderAction = memo(function ExnessAccountHeaderAction() {
  const exn = useExness();
  const isVi = useI18n().locale === "vi";
  const [cfgOpen, setCfgOpen] = useState(false);

  return (
    <>
      <Button
        size="icon-xs"
        variant="ghost"
        className="size-6 pointer-coarse:size-8 text-muted-foreground hover:text-foreground"
        aria-label={isVi ? "Cài đặt Exness API" : "Exness API settings"}
        title={isVi ? "Cài đặt Exness API" : "Exness API settings"}
        onClick={() => setCfgOpen(true)}
      >
        <KeyRoundIcon className="size-3.5" />
      </Button>
      <ExnessConfigDialog
        open={cfgOpen}
        onOpenChange={setCfgOpen}
        config={exn?.config ?? exn?.snapshot?.config}
        isVi={isVi}
        onSaved={() => exn?.refresh()}
      />
    </>
  );
});

export const ExnessMeters = memo(function ExnessMeters() {
  const exn = useExness();
  const isVi = useI18n().locale === "vi";
  const [cfgOpen, setCfgOpen] = useState(false);

  const snap = exn?.snapshot;
  const activeConfig = exn?.config ?? snap?.config;
  if (exn?.configLoading && !activeConfig) {
    return (
      <div className="p-3 flex flex-col gap-2.5">
        <Alert tone="info" variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {isVi ? "Đang kiểm tra cấu hình Exness…" : "Checking saved Exness config…"}
          </Alert.Description>
        </Alert>
      </div>
    );
  }
  if (!exn?.configured) {
    return (
      <div className="p-3 flex flex-col gap-2.5">
        <Alert tone="info" variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {isVi
              ? "Chưa cấu hình Exness Trader API. Nhấn nút bên dưới để kết nối tài khoản."
              : "Exness Trader API is not configured yet. Connect your account to stream live data."}
          </Alert.Description>
        </Alert>
        <Button size="sm" variant="outline" onClick={() => setCfgOpen(true)}>
          <KeyRoundIcon className="size-3.5" />
          <span>{isVi ? "Cấu hình Exness API" : "Configure Exness API"}</span>
        </Button>
        <ExnessConfigDialog
          open={cfgOpen}
          onOpenChange={setCfgOpen}
          config={activeConfig}
          isVi={isVi}
          onSaved={() => exn?.refresh()}
        />
      </div>
    );
  }
  if (!snap) {
    return (
      <div className="p-3 flex flex-col gap-2.5">
        <Alert tone={exn.offline ? "warning" : "info"} variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {exn.offline
              ? isVi
                ? `Đã lưu #${activeConfig?.accountId ?? ""} nhưng không lấy được snapshot (${exn.error || "timeout"}).`
                : `Saved #${activeConfig?.accountId ?? ""}, snapshot unavailable (${exn.error || "timeout"}).`
              : isVi
                ? `Đang tải dữ liệu Exness #${activeConfig?.accountId ?? ""}…`
                : `Loading Exness #${activeConfig?.accountId ?? ""}…`}
          </Alert.Description>
        </Alert>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => exn.refresh()}>
            <span>{isVi ? "Thử lại" : "Retry"}</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setCfgOpen(true)}>
            <KeyRoundIcon className="size-3.5" />
            <span>{isVi ? "Cấu hình API" : "API settings"}</span>
          </Button>
        </div>
        <ExnessConfigDialog
          open={cfgOpen}
          onOpenChange={setCfgOpen}
          config={activeConfig}
          isVi={isVi}
          onSaved={() => exn.refresh()}
        />
      </div>
    );
  }

  const acct = snap.account;
  const state = snap.accountState;
  const currency = acct?.currency || "USD";
  const equity = numOr(state?.equity, 0);
  const usedMargin = numOr(state?.usedMargin, 0);
  const leverage = numOr(state?.leverage || acct?.leverage, 100);
  const stopoutPct = numOr(acct?.stopoutLevel, 0);
  const mcPct = acct?.marginCallLevel ?? "—";
  const ratio = equity > 0 ? (100 * usedMargin) / equity : usedMargin > 0 ? 200 : 0;
  const buffer = exnessStopOutBuffer(equity, usedMargin, stopoutPct);
  const ticksLive = Boolean(snap.ws?.connectedTicks);
  const eventsLive = Boolean(snap.ws?.connectedEvents);
  const positionsCount = snap.positions?.length ?? 0;

  return (
    <div className="space-y-2 p-3 text-caption">
      <div className="flex items-center justify-between gap-2">
        <strong>{isVi ? "Ký quỹ & kết nối" : "Margin & streams"}</strong>
      </div>

      <MarginEquityGauge ratio={ratio} gaugeColumnClass="grid-cols-[31%_1fr]">
        <dl className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 text-micro">
          <div className="contents">
            <dt className="text-muted-foreground whitespace-nowrap">{isVi ? "Vị thế mở" : "Positions"}</dt>
            <dd className="text-right font-mono tabular-nums">{positionsCount}</dd>
          </div>
          <div className="contents">
            <dt className="text-muted-foreground whitespace-nowrap">{isVi ? "Ký quỹ" : "Used margin"}</dt>
            <dd className="text-right font-mono tabular-nums">
              {fmtExnessMoney(usedMargin, currency)}
            </dd>
          </div>
          <div className="contents">
            <dt className="text-muted-foreground whitespace-nowrap">{isVi ? "Đệm stop-out" : "Stop-out buffer"}</dt>
            <dd className="text-right font-mono tabular-nums">
              {buffer === null ? "—" : fmtExnessMoney(buffer, currency)}
            </dd>
          </div>
          <div className="contents">
            <dt className="text-muted-foreground whitespace-nowrap">WebSocket</dt>
            <dd className="flex items-center justify-end gap-1.5 font-sans font-medium whitespace-nowrap">
              <span className={ticksLive ? "inline-flex items-center gap-0.5 text-bull" : "inline-flex items-center gap-0.5 text-muted-foreground"}>
                {ticksLive ? <WifiIcon className="size-3" /> : <WifiOffIcon className="size-3" />}
                Ticks
              </span>
              <span className={eventsLive ? "inline-flex items-center gap-0.5 text-bull" : "inline-flex items-center gap-0.5 text-muted-foreground"}>
                {eventsLive ? <WifiIcon className="size-3" /> : <WifiOffIcon className="size-3" />}
                Events
              </span>
            </dd>
          </div>
        </dl>
      </MarginEquityGauge>

      <div className="flex justify-between text-micro text-muted-foreground">
        <span>Margin call {mcPct}%</span>
        <span
          title={
            isVi
              ? `Tự động đóng lệnh khi vốn ≤ ${stopoutPct}% ký quỹ`
              : `Positions stop out when equity reaches ${stopoutPct}% of used margin`
          }
        >
          Stop-out {stopoutPct}%
        </span>
      </div>

      {(exn?.offline || !ticksLive || !eventsLive) && (
        <Alert tone="warning" variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-micro">
            {exn?.offline
              ? isVi
                ? "Mất kết nối Exness API. Số liệu theo bản gần nhất."
                : "Exness API offline. Showing last available snapshot."
              : snap.ws?.lastError ||
                (isVi
                  ? "Đang kết nối lại WebSocket Exness (Ticks / Events)…"
                  : "Reconnecting Exness WebSocket streams (Ticks / Events)…")}
          </Alert.Description>
        </Alert>
      )}
    </div>
  );
});

export const ExnessOrderSpace = memo(function ExnessOrderSpace({
  symbol,
}: {
  symbol: string;
}) {
  const exn = useExness();
  const isVi = useI18n().locale === "vi";
  const [cfgOpen, setCfgOpen] = useState(false);

  const activeConfig = exn?.config ?? exn?.snapshot?.config;
  if (exn?.configLoading && !activeConfig) {
    return (
      <div className="p-3 flex flex-col gap-3 overflow-y-auto">
        <Alert tone="info" variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {isVi ? "Đang kiểm tra cấu hình Exness…" : "Checking saved Exness config…"}
          </Alert.Description>
        </Alert>
      </div>
    );
  }
  if (!exn?.configured) {
    return (
      <div className="p-3 flex flex-col gap-3 overflow-y-auto">
        <Alert tone="info" variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {isVi
              ? "Kết nối tài khoản Exness để xem điều kiện hợp đồng, đặt lệnh và theo dõi HMR."
              : "Connect your Exness account to view contract specs, place orders, and monitor HMR."}
          </Alert.Description>
        </Alert>
        <Button size="sm" onClick={() => setCfgOpen(true)}>
          <KeyRoundIcon className="size-3.5" />
          <span>{isVi ? "Mở cấu hình Exness API" : "Open Exness API settings"}</span>
        </Button>
        <ExnessConfigDialog
          open={cfgOpen}
          onOpenChange={setCfgOpen}
          config={activeConfig}
          isVi={isVi}
          onSaved={() => exn?.refresh()}
        />
      </div>
    );
  }
  if (!exn.snapshot) {
    return (
      <div className="p-3 flex flex-col gap-3 overflow-y-auto">
        <Alert tone={exn.offline ? "warning" : "info"} variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {exn.offline
              ? isVi
                ? `Đã kết nối #${activeConfig?.accountId ?? ""} (đã lưu cục bộ), nhưng API snapshot chưa phản hồi (${exn.error || "timeout"}).`
                : `Account #${activeConfig?.accountId ?? ""} is saved locally, but snapshot did not respond (${exn.error || "timeout"}).`
              : isVi
                ? `Đang kết nối Exness #${activeConfig?.accountId ?? ""}…`
                : `Connecting to Exness #${activeConfig?.accountId ?? ""}…`}
          </Alert.Description>
        </Alert>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => exn.refresh()}>
            <span>{isVi ? "Thử lại" : "Retry"}</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => setCfgOpen(true)}>
            <KeyRoundIcon className="size-3.5" />
            <span>{isVi ? "Cấu hình API" : "API settings"}</span>
          </Button>
        </div>
        <ExnessConfigDialog
          open={cfgOpen}
          onOpenChange={setCfgOpen}
          config={activeConfig}
          isVi={isVi}
          onSaved={() => exn?.refresh()}
        />
      </div>
    );
  }

  return (
    <Tooltip.Provider>
      <ExnessOrderTicket
        key={exn.snapshot.exnessSymbol || symbol}
        symbol={symbol}
        isVi={isVi}
      />
    </Tooltip.Provider>
  );
});

function ExnessOrderTicket({ symbol, isVi }: { symbol: string; isVi: boolean }) {
  const exn = useExness()!;
  const snap = exn.snapshot!;
  const cond: ExnessInstrumentConditions | null | undefined = snap.conditions;
  const acct = snap.account;
  const acctState = snap.accountState;
  const tick = exn.liveTick ?? snap.tick;
  const displaySymbol = snap.exnessSymbol || symbol;
  const currency = acct?.currency || "USD";
  const digits = cond?.pointDigits ?? 3;
  const pointSize = 10 ** -Math.max(0, digits);
  const leverage = Math.max(1, numOr(acctState?.leverage || acct?.leverage, 100));
  const minVol = numOr(cond?.volumeMin, 0.01);
  const maxVol = numOr(cond?.volumeMax, 200);
  const stepVol = Math.max(0.01, numOr(cond?.volumeStep, 0.01));
  const volDigits = decimalPlaces(stepVol);
  const equity = numOr(acctState?.equity, 0);
  const usedMargin = numOr(acctState?.usedMargin, 0);
  const freeMargin = Math.max(0, equity - usedMargin);
  const tradeEnabled = cond?.tradeMode === "enabled";
  const isCloseOnly = cond?.tradeMode === "close_only";
  const hasEnabledSession = exnessHasEnabledSession(cond);
  const [nowMs, setNowMs] = useState<number>(() => snap.serverTimeMs || 0);
  useEffect(() => {
    setNowMs(snap.serverTimeMs || Date.now());
  }, [snap.serverTimeMs]);
  useEffect(() => {
    if (tradeEnabled || exn.offline) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [tradeEnabled, exn.offline]);
  const nextOpenMs = !tradeEnabled && !isCloseOnly && hasEnabledSession
    ? getNextExnessOpenMs(cond, nowMs)
    : null;
  const reopenCountdown =
    nextOpenMs && nowMs > 0 ? formatExnessCountdown(nextOpenMs - nowMs, isVi) : null;
  const reopenLocalLabel = nextOpenMs
    ? new Date(nextOpenMs).toLocaleString(isVi ? "vi-VN" : "en-GB", {
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : null;
  const hmrPeriods = snap.hmrPeriods ?? [];

  const targetInputId = useId();
  const sizeInputId = useId();
  const slInputId = useId();
  const tpInputId = useId();

  const [kind, setKind] = useState<"market" | "limit" | "stop">("market");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [sizeUnit, setSizeUnit] = useState<ExnessSizeUnit>("lots");
  const [lotsInput, setLotsInput] = useState(() => minVol.toFixed(volDigits));
  const [usdInput, setUsdInput] = useState("");
  const [target, setTarget] = useState("");
  const [points, setPoints] = useState(false);
  const [sl, setSl] = useState("");
  const [tp, setTp] = useState("");
  const [notice, setNotice] = useState<{ tone: "info" | "warning" | "destructive" | "success"; text: string } | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsTab, setDetailsTab] = useState<ContractDetailsTab>("specs");
  const [cfgOpen, setCfgOpen] = useState(false);

  const openDetails = (nextTab: ContractDetailsTab = "specs") => {
    setDetailsTab(nextTab);
    setDetailsOpen(true);
  };

  const parsedHmr = useMemo(
    () => parseExnessHmrPeriods(hmrPeriods, leverage, nowMs, cond?.tradeMode === "enabled"),
    [hmrPeriods, leverage, nowMs, cond?.tradeMode],
  );
  const impactingHmrCount = useMemo(
    () => parsedHmr.filter((p) => p.impactsAccount).length,
    [parsedHmr],
  );

  const buy = side === "buy";
  const dir = buy ? 1 : -1;
  const limit = kind !== "market";
  const marketEntry = tick ? (buy ? tick.ask : tick.bid) : 0;
  const entry = limit ? numOr(target, 0) : marketEntry;

  usePrepareSignalOrder(symbol, (detail) => {
    setSide(detail.direction === "SELL" ? "sell" : "buy");
    setPoints(false);
    if (Number.isFinite(detail.entryPrice) && detail.entryPrice > 0) {
      setKind("limit");
      setTarget(detail.entryPrice.toFixed(digits));
    } else {
      setKind("market");
      setTarget("");
    }
    if (Number.isFinite(detail.stopLoss) && detail.stopLoss > 0) {
      setSl(detail.stopLoss.toFixed(digits));
    }
    if (Number.isFinite(detail.takeProfit1) && detail.takeProfit1 > 0) {
      setTp(detail.takeProfit1.toFixed(digits));
    }
    setNotice({
      tone: "info",
      text: isVi
        ? "Đã điền sẵn mức Entry / SL / TP từ tín hiệu."
        : "Prefilled Entry / SL / TP from signal.",
    });
  });

  const crossTicks = useMemo(
    () => ({ ...(snap.ticks ?? {}), ...exn.liveTicks }),
    [snap.ticks, exn.liveTicks],
  );
  const parsedLots = sizeUnit === "lots"
    ? numOr(lotsInput, 0)
    : exnessLotFromUsd(cond, entry, leverage, numOr(usdInput, 0), sizeUnit, currency, crossTicks);
  const validSize = exnessIsValidVolume(parsedLots, cond);
  const presets = useMemo(() => exnessLotPresets(cond), [cond]);

  const levelPrice = (raw: string, sign: number): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const val = numOr(trimmed, NaN);
    if (!Number.isFinite(val) || val <= 0) return null;
    if (!points) return val;
    if (entry <= 0) return null;
    return entry + sign * dir * val * pointSize;
  };

  const slPrice = levelPrice(sl, -1);
  const tpPrice = levelPrice(tp, 1);
  const badLimit =
    limit &&
    (entry <= 0 || (marketEntry > 0 && (marketEntry - entry) * dir * (kind === "stop" ? -1 : 1) <= 0));
  const badStops =
    (sl.trim() !== "" && (slPrice === null || slPrice <= 0 || (entry > 0 && (entry - slPrice) * dir <= 0))) ||
    (tp.trim() !== "" && (tpPrice === null || tpPrice <= 0 || (entry > 0 && (tpPrice - entry) * dir <= 0)));

  const notionalVal = entry > 0 && validSize ? exnessNotional(cond, entry, parsedLots, currency, crossTicks) : null;
  const estMargin = entry > 0 && validSize ? exnessMargin(cond, entry, parsedLots, leverage, currency, crossTicks) : null;
  const spreadPts = tick && tick.spread >= 0 ? Math.round(tick.spread / pointSize) : null;
  const spreadCost = tick && validSize ? exnessSpreadCost(cond, tick.spread, parsedLots, entry || marketEntry, currency, crossTicks) : null;
  const swapNight = validSize && entry > 0 ? exnessSwapPerNight(cond, parsedLots, side, entry, currency, crossTicks) : null;
  const slPnl = entry > 0 && validSize && slPrice && !badStops ? exnessPnl(cond, entry, slPrice, parsedLots, side, currency, crossTicks) : null;
  const tpPnl = entry > 0 && validSize && tpPrice && !badStops ? exnessPnl(cond, entry, tpPrice, parsedLots, side, currency, crossTicks) : null;

  const statusState: "offline" | "close_only" | "unavailable" | "closed" | "waiting" | "open" =
    exn.offline
      ? "offline"
      : isCloseOnly
        ? "close_only"
        : !tradeEnabled
          ? cond?.tradeSessions?.length && !hasEnabledSession
            ? "unavailable"
            : "closed"
          : !tick
            ? "waiting"
            : "open";

  const statusText =
    statusState === "offline"
      ? isVi ? "Mất kết nối" : "Offline"
      : statusState === "close_only"
        ? isVi ? "Chỉ đóng lệnh" : "Close only"
        : statusState === "unavailable"
          ? isVi ? "Không khả dụng" : "Unavailable"
          : statusState === "closed"
            ? isVi ? "Đóng cửa" : "Market closed"
            : statusState === "waiting"
              ? isVi ? "Đợi giá" : "Waiting"
              : isVi ? "Mở" : "Open";

  const statusBadgeClass =
    statusState === "open"
      ? "bg-bull/12 text-bull"
      : statusState === "offline"
        ? "bg-destructive/12 text-destructive"
        : statusState === "close_only"
          ? "bg-warn/12 text-warn"
          : "bg-muted text-muted-foreground";

  const statusDotClass =
    statusState === "open"
      ? "bg-bull"
      : statusState === "offline"
        ? "bg-destructive"
        : statusState === "close_only"
          ? "bg-warn"
          : "bg-muted-foreground/70";

  const unitLabel = (u: ExnessSizeUnit) =>
    u === "lots" ? "Lot" : u === "value" ? (isVi ? `Giá trị (${currency})` : `Value (${currency})`) : (isVi ? `Ký quỹ (${currency})` : `Cost (${currency})`);

  const switchSizeUnit = (next: ExnessSizeUnit) => {
    if (next === sizeUnit) return;
    if (next === "lots") {
      if (parsedLots >= minVol) setLotsInput(parsedLots.toFixed(volDigits));
    } else if (entry > 0 && validSize) {
      const targetVal = next === "cost" ? estMargin : notionalVal;
      setUsdInput(targetVal != null ? targetVal.toFixed(2) : "");
    } else {
      setUsdInput("");
    }
    setSizeUnit(next);
    setNotice(null);
  };

  const applyFreeMarginPct = (pct: number) => {
    if (freeMargin <= 0 || entry <= 0) return;
    const budget = (freeMargin * pct) / 100;
    const nextLots = exnessLotFromUsd(cond, entry, leverage, budget, "cost", currency, crossTicks);
    setSizeUnit("cost");
    setUsdInput(budget.toFixed(2));
    if (nextLots >= minVol) setLotsInput(nextLots.toFixed(volDigits));
    setNotice(null);
  };

  const convertProtection = (asPoints: boolean) => {
    if (points === asPoints) return;
    if ((sl.trim() || tp.trim()) && (entry <= 0 || badStops)) {
      setNotice({
        tone: "warning",
        text: isVi
          ? "Kiểm tra giá vào và TP/SL trước khi đổi đơn vị."
          : "Check entry and TP/SL before switching units.",
      });
      return;
    }
    const fmt = (p: number | null) =>
      p === null ? "" : asPoints ? String(Math.round(Math.abs(p - entry) / pointSize)) : fmtExnessPrice(p, digits);
    setSl(fmt(slPrice));
    setTp(fmt(tpPrice));
    setPoints(asPoints);
    setNotice(null);
  };

  const stateBlocked = exn.offline || !tradeEnabled;
  const issue = stateBlocked
    ? null
    : !validSize
      ? parsedLots > maxVol
        ? isVi ? `Khối lượng tối đa ${maxVol} lot cho ${displaySymbol}.` : `Maximum volume is ${maxVol} lot for ${displaySymbol}.`
        : parsedLots > 0 && parsedLots < minVol
          ? isVi ? `Khối lượng tối thiểu ${minVol} lot.` : `Minimum volume is ${minVol} lot.`
          : isVi ? `Khối lượng phải theo bước ${stepVol} lot.` : `Volume must match ${stepVol} lot step.`
      : badLimit
        ? isVi ? "Giá chờ sai chiều so với giá hiện tại." : "Trigger price is on the wrong side of market."
        : badStops
          ? isVi ? "Kiểm tra khoảng cách SL/TP." : "Invalid SL/TP distance."
          : null;

  const suppressEarlyIssue =
    (badLimit && target.trim() === "") ||
    (!validSize && sizeUnit !== "lots" && usdInput.trim() === "");

  const submitDisabled = stateBlocked || Boolean(issue) || exn.pending;

  const submitLabel = exn.offline
    ? isVi ? "Mất kết nối máy chủ" : "Server offline"
    : isCloseOnly
      ? isVi ? "Chỉ được đóng lệnh" : "Close only"
      : statusState === "unavailable"
        ? isVi ? "Không hỗ trợ giao dịch" : "Trading unavailable"
        : !tradeEnabled
          ? reopenCountdown
            ? isVi
              ? `Đóng cửa (${reopenCountdown})`
              : `Market closed (${reopenCountdown})`
            : isVi ? "Thị trường đóng cửa" : "Market closed"
          : `${buy ? (isVi ? "Mua" : "Buy") : isVi ? "Bán" : "Sell"} ${displaySymbol}${kind === "stop" ? " Stop" : limit ? " Limit" : ""}`;

  const submit = async () => {
    if (submitDisabled || !validSize) return;
    setNotice(null);
    if (kind === "market") {
      const res = await exn.sendOrder({
        action: "open_position",
        symbol,
        side,
        volume: parsedLots,
        stop_loss_price: slPrice ?? undefined,
        take_profit_price: tpPrice ?? undefined,
      });
      setNotice({
        tone: res.ok ? "success" : "destructive",
        text: res.ok
          ? isVi ? `Đã gửi lệnh (#${res.operationId ?? "—"})` : `Order submitted (#${res.operationId ?? "—"})`
          : res.error || (isVi ? "Lệnh bị từ chối" : "Order rejected"),
      });
      if (res.ok) {
        setSl("");
        setTp("");
      }
    } else {
      const res = await exn.sendOrder({
        action: "place_order",
        symbol,
        side,
        order_type: kind,
        volume: parsedLots,
        price: entry,
        stop_loss_price: slPrice ?? undefined,
        take_profit_price: tpPrice ?? undefined,
      });
      setNotice({
        tone: res.ok ? "success" : "destructive",
        text: res.ok
          ? isVi ? `Đã đặt lệnh chờ (#${res.operationId ?? "—"})` : `Pending order placed (#${res.operationId ?? "—"})`
          : res.error || (isVi ? "Lệnh chờ bị từ chối" : "Pending order rejected"),
      });
      if (res.ok) {
        setTarget("");
        setSl("");
        setTp("");
      }
    }
  };

  const feedbackMessage = exn.offline
    ? isVi ? "Mất kết nối máy chủ Broker API. Kiểm tra lại kết nối để đặt lệnh." : "Broker API server offline. Reconnect to place orders."
    : issue && !suppressEarlyIssue
      ? issue
      : notice?.text ?? exn.error ?? "";
  const feedbackTone = exn.offline
    ? "destructive"
    : issue && !suppressEarlyIssue
      ? "warning"
      : notice?.tone ?? "destructive";

  return (
    <div
      className="flex min-h-0 flex-col gap-3 overflow-y-auto px-3 py-2.5 text-body scrollbar-thin [&>*]:shrink-0"
      onChange={() => setNotice(null)}
    >
      {/* Header: Symbol, Status dot pill, Leverage pill, Info, Menu */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <strong className="shrink-0 font-mono text-heading font-bold tracking-tight text-foreground">
            {displaySymbol}
          </strong>
          <span
            title={
              statusState === "closed" && reopenLocalLabel
                ? isVi ? `Đóng cửa, mở lại lúc ${reopenLocalLabel}` : `Closed, reopens ${reopenLocalLabel}`
                : statusText
            }
            className={
              "inline-flex min-w-0 max-w-[144px] items-center gap-1 rounded-full px-1.5 py-0.5 text-micro font-medium leading-none " +
              statusBadgeClass
            }
          >
            <span
              aria-hidden="true"
              className={"size-1.5 shrink-0 rounded-full " + statusDotClass}
            />
            <span className="truncate">{statusText}</span>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Tooltip>
            <Tooltip.Trigger
              render={
                <span className="inline-flex h-7 items-center rounded-full border border-border/70 px-2 font-mono text-caption tabular-nums text-foreground" />
              }
            >
              1:{leverage}
            </Tooltip.Trigger>
            <Tooltip.Content variant="outline">
              {isVi
                ? "Đòn bẩy tài khoản Exness (đổi trên Exness Personal Area)"
                : "Exness account leverage (change in Exness Personal Area)"}
            </Tooltip.Content>
          </Tooltip>

          <Menu>
            <Menu.Trigger
              render={
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={isVi ? "Tùy chọn Broker API" : "Broker API options"}
                />
              }
            >
              <MoreHorizontalIcon />
            </Menu.Trigger>
            <Menu.Content align="end">
              <Menu.Item onClick={() => openDetails("specs")}>
                <FileTextIcon />
                {isVi ? "Thông số hợp đồng" : "Contract details"}
              </Menu.Item>
              <Menu.Sub>
                <Menu.SubTrigger
                  end={
                    <Menu.Badge>
                      {sizeUnit === "lots" ? "Lot" : sizeUnit === "value" ? currency : "Cost"}
                    </Menu.Badge>
                  }
                >
                  <RulerIcon />
                  {isVi ? "Đơn vị khối lượng" : "Order unit"}
                </Menu.SubTrigger>
                <Menu.SubContent>
                  <Menu.RadioGroup
                    value={sizeUnit}
                    onValueChange={(v) => switchSizeUnit(v as ExnessSizeUnit)}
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
              <Menu.Item onClick={() => exn.refresh()}>
                <RefreshCwIcon />
                {isVi ? "Làm mới dữ liệu" : "Refresh snapshot"}
              </Menu.Item>
              <Menu.Item onClick={() => setCfgOpen(true)}>
                <KeyRoundIcon />
                {isVi ? "Cài đặt Exness API" : "Exness API settings"}
              </Menu.Item>
            </Menu.Content>
          </Menu>
        </div>
      </div>

      {/* Order Type: Segmented tabs */}
      <Tabs
        variant="segmented"
        value={kind}
        onValueChange={(next) => {
          if (!next) return;
          setKind(next as "market" | "limit" | "stop");
          setTarget("");
          setNotice(null);
        }}
        className="gap-0"
      >
        <Tabs.List
          aria-label={isVi ? "Loại lệnh" : "Order type"}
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
                  ? isVi ? "Giới hạn" : "Limit"
                  : isVi ? "Thị trường" : "Market"}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs>

      {/* Sell (Bid) / Spread / Buy (Ask) Selector */}
      <div className="grid gap-1.5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-1.5">
          <button
            type="button"
            aria-pressed={side === "sell"}
            onClick={() => {
              setSide("sell");
              setNotice(null);
            }}
            className={
              "group flex min-h-[3.375rem] h-auto py-1.5 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-2 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-bear/50 " +
              (side === "sell"
                ? stateBlocked
                  ? "border-border-strong bg-muted/40 text-foreground"
                  : "border-bear bg-bear/14 text-bear"
                : "border-border/65 bg-muted/25 text-muted-foreground hover:border-bear/45 hover:bg-bear/8 hover:text-bear")
            }
          >
            <span className="inline-flex items-center gap-0.5 font-sans text-micro font-medium leading-none">
              <ArrowDownRightIcon className="size-3" />
              {isVi ? "Bán (Bid)" : "Sell (Bid)"}
            </span>
            <strong
              className={
                "font-mono text-heading font-bold tabular-nums leading-tight " +
                (side === "sell" && !stateBlocked ? "text-bear" : "text-foreground")
              }
            >
              {tick ? fmtExnessPrice(tick.bid, digits) : "—"}
            </strong>
          </button>

          <Tooltip>
            <Tooltip.Trigger
              render={
                <div
                  tabIndex={0}
                  className="flex min-w-12 flex-col items-center justify-center px-1 text-center font-mono text-micro tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                />
              }
            >
              <span className="text-micro leading-none text-muted-foreground">Spread</span>
              <strong className="mt-0.5 leading-none font-semibold text-foreground/90">
                {spreadPts ?? "—"}
              </strong>
            </Tooltip.Trigger>
            <Tooltip.Content variant="outline">
              {tick && spreadPts !== null
                ? `Spread: ${fmtExnessPrice(tick.spread, digits)} (${spreadPts} points)`
                : "Spread"}
            </Tooltip.Content>
          </Tooltip>

          <button
            type="button"
            aria-pressed={side === "buy"}
            onClick={() => {
              setSide("buy");
              setNotice(null);
            }}
            className={
              "group flex min-h-[3.375rem] h-auto py-1.5 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-2 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-bull/50 " +
              (side === "buy"
                ? stateBlocked
                  ? "border-border-strong bg-muted/40 text-foreground"
                  : "border-bull bg-bull/14 text-bull"
                : "border-border/65 bg-muted/25 text-muted-foreground hover:border-bull/45 hover:bg-bull/8 hover:text-bull")
            }
          >
            <span className="inline-flex items-center gap-0.5 font-sans text-micro font-medium leading-none">
              <ArrowUpRightIcon className="size-3" />
              {isVi ? "Mua (Ask)" : "Buy (Ask)"}
            </span>
            <strong
              className={
                "font-mono text-heading font-bold tabular-nums leading-tight " +
                (side === "buy" && !stateBlocked ? "text-bull" : "text-foreground")
              }
            >
              {tick ? fmtExnessPrice(tick.ask, digits) : "—"}
            </strong>
          </button>
        </div>
        <div className="flex items-center justify-between px-0.5 font-mono text-micro tabular-nums text-muted-foreground">
          <span>
            {isVi ? "Chênh lệch" : "Spread"}{" "}
            {tick ? fmtExnessPrice(tick.spread, digits) : "—"}
          </span>
          <span
            title={
              statusState === "closed" && tick
                ? isVi
                  ? `Giá đóng cửa lúc ${formatClock(tick.timeMs)}`
                  : `Last tick ${formatClock(tick.timeMs)}`
                : reopenLocalLabel
                  ? isVi ? `Mở lại lúc ${reopenLocalLabel}` : `Reopens ${reopenLocalLabel}`
                  : undefined
            }
          >
            {statusState === "closed" && reopenLocalLabel
              ? isVi
                ? `Mở lại ${reopenLocalLabel}`
                : `Reopens ${reopenLocalLabel}`
              : tick
                ? formatClock(tick.timeMs)
                : statusText}
          </span>
        </div>
      </div>

      {/* Pending Trigger / Limit Price */}
      {limit && (
        <div className="flex items-end gap-2">
          <div className="grid min-w-0 flex-1 gap-1">
            <Label htmlFor={targetInputId} className="text-caption">
              {kind === "stop"
                ? isVi ? "Giá kích hoạt" : "Stop price"
                : isVi ? "Giá giới hạn" : "Limit price"}
            </Label>
            <Input
              id={targetInputId}
              inputMode="decimal"
              className="font-mono tabular-nums"
              value={target}
              placeholder={marketEntry > 0 ? fmtExnessPrice(marketEntry, digits) : ""}
              onChange={(e) => setTarget(e.target.value)}
            />
          </div>
          <Button
            variant="outline"
            size="md"
            disabled={marketEntry <= 0}
            onClick={() => {
              const offset = pointSize * 10;
              setTarget(fmtExnessPrice(marketEntry + dir * (kind === "stop" ? 1 : -1) * offset, digits));
            }}
          >
            {isVi ? "Gần nhất" : "Nearest"}
          </Button>
        </div>
      )}

      {/* Order Size & Unit Selector */}
      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2 text-caption">
          <Label htmlFor={sizeInputId} className="text-caption font-medium text-foreground/90">
            {sizeUnit === "lots"
              ? isVi ? "Khối lượng" : "Size"
              : sizeUnit === "value"
                ? isVi ? "Giá trị lệnh" : "Value"
                : isVi ? "Ký quỹ" : "Cost"}
          </Label>
          <Tabs
            variant="segmented"
            value={sizeUnit}
            onValueChange={(next) => next && switchSizeUnit(next as ExnessSizeUnit)}
            className="gap-0"
          >
            <Tabs.List aria-label={isVi ? "Đơn vị khối lượng" : "Order unit"} className="rounded-lg p-0.5">
              {(
                [
                  ["lots", "Lot"],
                  ["value", isVi ? "Giá trị" : "Value"],
                  ["cost", isVi ? "Ký quỹ" : "Cost"],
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
                aria-label={isVi ? "Giảm" : "Decrease"}
                disabled={parsedLots <= minVol}
                className="ms-1 size-7 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => {
                  const next = Math.max(minVol, Number((parsedLots - stepVol).toFixed(volDigits)));
                  setLotsInput(next.toFixed(volDigits));
                  setNotice(null);
                }}
              >
                <MinusIcon className="size-3.5" />
              </Button>
              <Input
                id={sizeInputId}
                inputMode="decimal"
                className="text-center font-mono text-sm font-semibold tabular-nums placeholder:font-sans"
                value={lotsInput}
                onChange={(e) => setLotsInput(e.target.value)}
              />
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={isVi ? "Tăng" : "Increase"}
                disabled={parsedLots >= maxVol}
                className="me-1 size-7 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => {
                  const next = Math.min(maxVol, Math.max(minVol, Number((parsedLots + stepVol).toFixed(volDigits))));
                  setLotsInput(next.toFixed(volDigits));
                  setNotice(null);
                }}
              >
                <PlusIcon className="size-3.5" />
              </Button>
            </Input.Group>
            <div className="grid grid-cols-4 gap-1">
              {presets.map((n) => {
                const active = Math.abs(parsedLots - n) < 1e-6;
                return (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    key={n}
                    aria-pressed={active}
                    className={
                      "h-6 rounded-lg font-mono text-micro tabular-nums " +
                      (active
                        ? "border-primary/45 bg-primary/12 text-primary font-semibold"
                        : "border-border/60 text-muted-foreground hover:text-foreground")
                    }
                    onClick={() => {
                      setLotsInput(n.toFixed(volDigits));
                      setNotice(null);
                    }}
                  >
                    {n.toFixed(volDigits)}
                  </Button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <Input.Group size="md" className="rounded-xl">
              <Input.Addon align="start" className="font-mono text-caption text-muted-foreground">
                $
              </Input.Addon>
              <Input
                id={sizeInputId}
                inputMode="decimal"
                placeholder={sizeUnit === "cost" ? "100.00" : "10000.00"}
                className="font-mono text-sm font-semibold tabular-nums placeholder:font-sans placeholder:font-normal"
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
              />
              <Input.Addon align="end" className="font-mono text-micro tabular-nums text-muted-foreground">
                ≈ {validSize ? parsedLots.toFixed(volDigits) : "0.00"} lot
              </Input.Addon>
            </Input.Group>
            <div className="grid grid-cols-4 gap-1">
              {([10, 25, 50, 100] as const).map((pct) => (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  key={pct}
                  disabled={freeMargin <= 0 || entry <= 0}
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
            {minVol}–{maxVol} lot
          </span>
          <span>
            {isVi ? "Bước" : "Step"} {stepVol}
          </span>
        </div>
      </div>

      {/* TP / SL Section */}
      <div className="grid gap-1.5 border-t border-border/50 pt-2.5">
        <div className="flex items-center justify-between gap-2 text-caption">
          <div className="flex items-center gap-3">
            <strong className="font-medium text-foreground/90">TP / SL</strong>
            {(sl || tp) && (
              <button
                type="button"
                className="text-micro font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline cursor-pointer"
                onClick={() => {
                  setSl("");
                  setTp("");
                  setNotice(null);
                }}
              >
                {isVi ? "Xóa" : "Clear"}
              </button>
            )}
          </div>
          <Tabs
            variant="segmented"
            value={points ? "points" : "price"}
            onValueChange={(next) => next && convertProtection(next === "points")}
            className="gap-0"
          >
            <Tabs.List aria-label={isVi ? "Đơn vị TP/SL" : "TP/SL unit"} className="rounded-lg p-0.5">
              <Tabs.Trigger value="price" className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                {isVi ? "Giá" : "Price"}
              </Tabs.Trigger>
              <Tabs.Trigger value="points" className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                {isVi ? "Điểm" : "Points"}
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-1">
            <Label htmlFor={slInputId} className="inline-flex items-center gap-1.5 text-micro text-muted-foreground">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bear" />
              {isVi ? "Cắt lỗ" : "Stop loss"}
            </Label>
            <Input.Group size="md" className="rounded-xl">
              <Input
                id={slInputId}
                inputMode="decimal"
                className="font-mono text-caption font-semibold tabular-nums placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75"
                placeholder={points ? (isVi ? "Điểm" : "Points") : (isVi ? "Giá SL" : "SL price")}
                value={sl}
                onChange={(e) => setSl(e.target.value)}
              />
            </Input.Group>
          </div>
          <div className="grid gap-1">
            <Label htmlFor={tpInputId} className="inline-flex items-center gap-1.5 text-micro text-muted-foreground">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bull" />
              {isVi ? "Chốt lời" : "Take profit"}
            </Label>
            <Input.Group size="md" className="rounded-xl">
              <Input
                id={tpInputId}
                inputMode="decimal"
                className="font-mono text-caption font-semibold tabular-nums placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75"
                placeholder={points ? (isVi ? "Điểm" : "Points") : (isVi ? "Giá TP" : "TP price")}
                value={tp}
                onChange={(e) => setTp(e.target.value)}
              />
            </Input.Group>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-micro text-muted-foreground shrink-0">
            {isVi ? "Tính lot theo rủi ro" : "Risk sizing"}
          </span>
          <div className="flex items-center gap-1">
            {([0.25, 0.5, 1] as const).map((pct) => {
              const hasValidRiskSl = Boolean(entry > 0 && slPrice && slPrice > 0 && slPrice !== entry && !badStops);
              const computed = hasValidRiskSl
                ? exnessLotFromRisk(cond, entry, slPrice!, equity, pct, leverage, freeMargin, currency, crossTicks)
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
                      ? isVi ? "Nhập SL hợp lệ để tự tính lot theo % rủi ro" : "Enter a valid SL to size lot by equity risk %"
                      : computed <= 0
                        ? isVi ? "Ngân sách rủi ro nhỏ hơn lot tối thiểu" : "Risk budget is below minimum lot"
                        : `${pct}% = ${snapVolume(computed, stepVol, minVol, maxVol).toFixed(volDigits)} lot`
                  }
                  onClick={() => {
                    if (computed <= 0) return;
                    setSizeUnit("lots");
                    setLotsInput(computed.toFixed(volDigits));
                    setNotice(null);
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
        <span>{isVi ? "Khả dụng" : "Available"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {fmtExnessMoney(freeMargin, currency)}
        </span>
        <span>{isVi ? "Giá trị lệnh" : "Notional"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {notionalVal === null ? "—" : fmtExnessMoney(notionalVal, currency)}
        </span>
        <span>{isVi ? "Ký quỹ dự kiến" : "Estimated margin"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {estMargin === null ? "—" : fmtExnessMoney(estMargin, currency)}
        </span>
        <span>{isVi ? "Chi phí spread" : "Spread cost"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {spreadCost === null ? "—" : fmtExnessMoney(spreadCost, currency)}
        </span>
        <span>{isVi ? "Chế độ khớp lệnh" : "Execution"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {cond?.execMode || acct?.executionMode || "—"}
        </span>
        <span>Swap / {isVi ? "đêm" : "night"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {swapNight === null ? "—" : fmtExnessMoney(swapNight, currency)}
        </span>
        {slPnl !== null && slPrice !== null && (
          <>
            <span>SL {fmtExnessPrice(slPrice, digits)}</span>
            <span className={"text-right font-mono font-semibold tabular-nums " + (slPnl >= 0 ? "text-bull" : "text-bear")}>
              {fmtExnessMoney(slPnl, currency)}
              {equity > 0 ? ` (${((slPnl / equity) * 100).toFixed(2)}%)` : ""}
            </span>
          </>
        )}
        {tpPnl !== null && tpPrice !== null && (
          <>
            <span>TP {fmtExnessPrice(tpPrice, digits)}</span>
            <span className={"text-right font-mono font-semibold tabular-nums " + (tpPnl >= 0 ? "text-bull" : "text-bear")}>
              {fmtExnessMoney(tpPnl, currency)}
              {equity > 0 ? ` (${((tpPnl / equity) * 100).toFixed(2)}%)` : ""}
            </span>
          </>
        )}
        {slPnl !== null && tpPnl !== null && slPnl < 0 && tpPnl > 0 && (
          <>
            <span>{isVi ? "Rủi ro / lợi nhuận" : "Risk / reward"}</span>
            <span className="text-right font-mono font-semibold tabular-nums text-bull">
              1 : {(tpPnl / -slPnl).toFixed(2)}
            </span>
          </>
        )}
      </div>

      {/* Primary Submit Button (sticky so Limit + SL/TP never clip the CTA) */}
      <div className="sticky bottom-0 z-10 -mx-3 mt-auto border-t border-border/40 bg-card dark:bg-black px-3 pt-2 pb-1">
        <Button
          size="lg"
          fullWidth
          loading={exn.pending}
          title={
            statusState === "closed" && reopenLocalLabel
              ? isVi ? `Phiên tiếp theo mở lúc ${reopenLocalLabel}` : `Next session opens ${reopenLocalLabel}`
              : undefined
          }
          className={
            "h-10 rounded-xl! font-semibold disabled:border-border/70 disabled:bg-muted/70 disabled:text-muted-foreground disabled:opacity-100 dark:disabled:border-white/[0.12] dark:disabled:bg-white/[0.06] dark:disabled:text-muted-foreground " +
            (buy
              ? "border-bull/40 bg-bull text-bull-foreground hover:not-disabled:bg-bull/90 dark:border-bull/45 dark:bg-bull dark:text-bull-foreground dark:hover:not-disabled:bg-bull/90"
              : "border-bear/40 bg-bear text-bear-foreground hover:not-disabled:bg-bear/90 dark:border-bear/45 dark:bg-bear dark:text-bear-foreground dark:hover:not-disabled:bg-bear/90")
          }
          disabled={submitDisabled}
          onClick={() => void submit()}
        >
          {submitLabel}
        </Button>
      </div>

      {/* Inline Feedback Alert (validation errors / order ACKs / server offline) */}
      {feedbackMessage && (
        <Alert tone={feedbackTone} variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption break-words">
            {feedbackMessage}
          </Alert.Description>
        </Alert>
      )}

      {/* Single unified Contract Details & HMR trigger row */}
      <div className="flex w-full items-center justify-between gap-2 border-t border-border/50 pt-2 pb-0.5 text-micro font-medium text-muted-foreground">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => openDetails("specs")}
            className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md transition-colors hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <InfoIcon className="size-3.5 shrink-0 opacity-80" />
            <span className="truncate">
              {isVi ? "Hợp đồng" : "Specs"}: <span className="font-mono text-foreground/90">{displaySymbol}</span>
            </span>
          </button>
          {hmrPeriods.length > 0 && (
            <button
              type="button"
              onClick={() => openDetails("hmr")}
              title={
                impactingHmrCount > 0
                  ? isVi
                    ? `${impactingHmrCount}/${hmrPeriods.length} khung HMR giảm đòn bẩy 1:${leverage} (nhấn để xem)`
                    : `${impactingHmrCount}/${hmrPeriods.length} HMR windows restrict 1:${leverage} (click to inspect)`
                  : isVi
                    ? `${hmrPeriods.length} khung HMR, không giảm 1:${leverage} (nhấn để xem)`
                    : `${hmrPeriods.length} HMR windows, no cap below 1:${leverage} (click to inspect)`
              }
              className="inline-flex h-5 shrink-0 cursor-pointer items-center gap-1 rounded bg-muted/60 px-1.5 font-mono text-micro leading-none font-medium tabular-nums text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:bg-white/[0.06] dark:hover:bg-white/[0.11] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {impactingHmrCount > 0 && (
                <span className="size-1 rounded-full bg-warn shrink-0" aria-hidden="true" />
              )}
              <span>HMR {impactingHmrCount > 0 ? impactingHmrCount : hmrPeriods.length}</span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => openDetails("specs")}
          className="cursor-pointer font-mono text-micro text-muted-foreground shrink-0 transition-colors hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
        >
          1:{leverage}, {minVol}–{maxVol} lot
        </button>
      </div>

      {/* Async Operations Tracker (shown only when operations exist) */}
      {(snap.recentOperations?.length ?? 0) > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="text-micro font-medium text-muted-foreground">
            {isVi ? "Trạng thái lệnh bất đồng bộ" : "Recent async operations"}
          </div>
          <div className="flex flex-col gap-1">
            {snap.recentOperations!.slice(0, 5).map((op) => (
              <div
                key={op.operationId}
                className={
                  "rounded-lg px-2 py-1.5 flex items-center justify-between gap-2 text-micro " +
                  FROSTED_PANEL_SUBCARD
                }
              >
                <div className="min-w-0 font-mono truncate">
                  #{op.operationId} ({op.status})
                  {op.errorMessage ? `: ${op.errorMessage}` : ""}
                </div>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Poll operation status"
                  onClick={() => {
                    void exn.pollOperation(op.operationId).then(() => exn.refresh());
                  }}
                >
                  <RefreshCwIcon className="size-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dialogs */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <Dialog.Content
          variant="inset"
          size="md"
          aria-label={isVi ? "Thông số hợp đồng" : "Contract details"}
          className="sm:max-w-[560px]"
        >
          <Dialog.Header
            title={`${displaySymbol}`}
            description={cond?.description || cond?.internationalName || "Broker API"}
          />
          <Dialog.Body>
            <ExnessContractDetailsBody
              key={detailsTab}
              defaultTab={detailsTab}
              cond={cond}
              account={acct}
              hmrPeriods={hmrPeriods}
              limits={snap.limits}
              leverage={leverage}
              serverTimeMs={snap.serverTimeMs}
              isVi={isVi}
            />
          </Dialog.Body>
          <Dialog.Footer>
            <Dialog.Close render={<Button variant="secondary" size="sm" className="w-auto px-5" />}>
              {isVi ? "Đóng" : "Close"}
            </Dialog.Close>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>

      <ExnessConfigDialog
        open={cfgOpen}
        onOpenChange={setCfgOpen}
        config={exn.config ?? snap.config}
        isVi={isVi}
        onSaved={() => exn.refresh()}
      />
    </div>
  );
}
