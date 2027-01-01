"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  KeyRoundIcon,
  RefreshCwIcon,
  WifiIcon,
  WifiOffIcon,
} from "lucide-react";
import { Gauge, GaugeArc, GaugeTicks, GaugeTrack } from "@/components/gauge";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Tabs } from "@/components/panelui/tabs";
import { useExness } from "@/lib/exness/use-exness";
import { fmtExnessMoney, fmtExnessPrice } from "@/lib/exness/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ExnessConfigDialog } from "./exness-config-dialog";

export function ExnessMeters() {
  const exn = useExness();
  const isVi = useI18n().locale === "vi";
  const [cfgOpen, setCfgOpen] = useState(false);

  const snap = exn?.snapshot;
  const acct = snap?.account;
  const state = snap?.accountState;
  const currency = acct?.currency || "USD";
  const balance = Number.parseFloat(state?.balance || "0") || 0;
  const equity = Number.parseFloat(state?.equity || "0") || 0;
  const usedMargin = Number.parseFloat(state?.usedMargin || "0") || 0;
  const freeMargin = equity - usedMargin;
  const marginRatio = balance > 0 ? Math.min(1, Math.max(0, usedMargin / balance)) : 0;
  const marginLevelPct = usedMargin > 0 ? (equity / usedMargin) * 100 : null;
  const floatPnl = equity - balance;
  const ticksLive = Boolean(snap?.ws?.connectedTicks);
  const eventsLive = Boolean(snap?.ws?.connectedEvents);

  if (!snap?.configured) {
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
          config={snap?.config}
          isVi={isVi}
          onSaved={() => exn?.refresh()}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="outline" size="sm" className="border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400">
            {acct?.isDemo ? "Exness Demo" : "Exness Real"} #{acct?.accountId || snap.config.accountId}
          </Badge>
          {acct?.accountType ? (
            <Badge variant="outline" size="sm">
              {acct.accountType} · 1:{state?.leverage || acct.leverage}
            </Badge>
          ) : null}
        </div>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={isVi ? "Cài đặt Exness API" : "Exness API settings"}
          onClick={() => setCfgOpen(true)}
        >
          <KeyRoundIcon className="size-3.5" />
        </Button>
      </div>

      <div className={cn("rounded-xl p-2.5 flex items-center gap-3", FROSTED_PANEL_SUBCARD)}>
        <div className="relative flex size-16 shrink-0 items-center justify-center">
          <Gauge
            value={Math.min(100, Math.round(marginRatio * 100))}
            min={0}
            max={100}
            startAngle={65}
            endAngle={295}
            className="size-full"
            aria-label="Margin used"
          >
            <GaugeTrack width={10} color="var(--foreground)" opacity={0.12} cap="round" />
            <GaugeTicks />
            <GaugeArc width={10} cap="round" color="oklch(0.72 0.13 235)" />
          </Gauge>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 flex-1 min-w-0 text-micro">
          <div>
            <div className="text-muted-foreground">{isVi ? "Equity" : "Equity"}</div>
            <div className="font-mono font-semibold tabular-nums text-caption">
              {fmtExnessMoney(equity, currency)}
            </div>
          </div>
          <div>
            <div className="text-muted-foreground">{isVi ? "Balance" : "Balance"}</div>
            <div className="font-mono font-semibold tabular-nums text-caption">
              {fmtExnessMoney(balance, currency)}
            </div>
          </div>
          <div>
            <div className="text-muted-foreground">{isVi ? "Floating P&L" : "Floating P&L"}</div>
            <div
              className={cn(
                "font-mono font-semibold tabular-nums",
                floatPnl > 0 ? "text-bull" : floatPnl < 0 ? "text-bear" : "text-foreground",
              )}
            >
              {floatPnl >= 0 ? "+" : ""}
              {fmtExnessMoney(floatPnl, currency)}
            </div>
          </div>
          <div>
            <div className="text-muted-foreground">{isVi ? "Free margin" : "Free margin"}</div>
            <div className="font-mono font-semibold tabular-nums">
              {fmtExnessMoney(freeMargin, currency)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-micro">
        <div className={cn("rounded-lg p-2", FROSTED_PANEL_SUBCARD)}>
          <div className="text-muted-foreground">{isVi ? "Margin level" : "Margin level"}</div>
          <div className="font-mono font-semibold tabular-nums mt-0.5">
            {marginLevelPct == null ? "—" : `${marginLevelPct.toFixed(1)}%`}
          </div>
          <div className="text-muted-foreground mt-0.5">
            MC {acct?.marginCallLevel ?? "—"}% · SO {acct?.stopoutLevel ?? "—"}%
          </div>
        </div>
        <div className={cn("rounded-lg p-2", FROSTED_PANEL_SUBCARD)}>
          <div className="text-muted-foreground">{isVi ? "WebSocket streams" : "WebSocket streams"}</div>
          <div className="flex items-center gap-2 mt-1 font-mono">
            <span className={cn("inline-flex items-center gap-1", ticksLive ? "text-bull" : "text-muted-foreground")}>
              {ticksLive ? <WifiIcon className="size-3" /> : <WifiOffIcon className="size-3" />}
              Ticks
            </span>
            <span className={cn("inline-flex items-center gap-1", eventsLive ? "text-bull" : "text-muted-foreground")}>
              {eventsLive ? <WifiIcon className="size-3" /> : <WifiOffIcon className="size-3" />}
              Events
            </span>
          </div>
          <div className="text-muted-foreground mt-0.5">
            {acct?.executionMode || "—"} · {acct?.tradeMode || "—"}
          </div>
        </div>
      </div>

      <ExnessConfigDialog
        open={cfgOpen}
        onOpenChange={setCfgOpen}
        config={snap?.config}
        isVi={isVi}
        onSaved={() => exn?.refresh()}
      />
    </div>
  );
}

export function ExnessOrderSpace({ symbol }: { symbol: string }) {
  const exn = useExness();
  const isVi = useI18n().locale === "vi";
  const [cfgOpen, setCfgOpen] = useState(false);
  const [orderTab, setOrderTab] = useState<"market" | "limit" | "stop">("market");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [volume, setVolume] = useState("0.01");
  const [price, setPrice] = useState("");
  const [sl, setSl] = useState("");
  const [tp, setTp] = useState("");
  const [submitNote, setSubmitNote] = useState<{ ok: boolean; text: string } | null>(null);

  const snap = exn?.snapshot;
  const cond = snap?.conditions;
  const tick = exn?.liveTick ?? snap?.tick;
  const digits = cond?.pointDigits ?? 3;
  const tradeEnabled = cond?.tradeMode === "enabled";
  const hmrPeriods = snap?.hmrPeriods ?? [];

  if (!snap?.configured) {
    return (
      <div className="p-3 flex flex-col gap-3 overflow-y-auto">
        <Alert tone="info" variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-caption">
            {isVi
              ? "Kết nối tài khoản Exness để xem điều kiện hợp đồng, đặt lệnh async và theo dõi HMR."
              : "Connect your Exness account to view contract specs, place async orders, and monitor HMR."}
          </Alert.Description>
        </Alert>
        <Button size="sm" onClick={() => setCfgOpen(true)}>
          <KeyRoundIcon className="size-3.5" />
          <span>{isVi ? "Mở cấu hình Exness API" : "Open Exness API settings"}</span>
        </Button>
        <ExnessConfigDialog
          open={cfgOpen}
          onOpenChange={setCfgOpen}
          config={snap?.config}
          isVi={isVi}
          onSaved={() => exn?.refresh()}
        />
      </div>
    );
  }

  const spreadPts =
    tick && tick.spread >= 0
      ? `${(tick.spread * 10 ** digits).toFixed(1)} pts`
      : "—";

  const handleSubmit = async (chosenSide: "buy" | "sell") => {
    setSide(chosenSide);
    setSubmitNote(null);
    const vol = Number.parseFloat(volume);
    if (!Number.isFinite(vol) || vol <= 0) {
      setSubmitNote({ ok: false, text: isVi ? "Khối lượng không hợp lệ" : "Invalid volume" });
      return;
    }
    const slVal = sl.trim() ? Number.parseFloat(sl) : undefined;
    const tpVal = tp.trim() ? Number.parseFloat(tp) : undefined;
    if (orderTab === "market") {
      const res = await exn!.sendOrder({
        action: "open_position",
        symbol,
        side: chosenSide,
        volume: vol,
        stop_loss_price: Number.isFinite(slVal) ? slVal : undefined,
        take_profit_price: Number.isFinite(tpVal) ? tpVal : undefined,
      });
      setSubmitNote({
        ok: res.ok,
        text: res.ok
          ? `ACK operation #${res.operationId ?? "—"}`
          : res.error || "Order rejected",
      });
    } else {
      const px = Number.parseFloat(price);
      if (!Number.isFinite(px) || px <= 0) {
        setSubmitNote({ ok: false, text: isVi ? "Nhập giá đặt lệnh hợp lệ" : "Enter a valid trigger price" });
        return;
      }
      const res = await exn!.sendOrder({
        action: "place_order",
        symbol,
        side: chosenSide,
        order_type: orderTab,
        volume: vol,
        price: px,
        stop_loss_price: Number.isFinite(slVal) ? slVal : undefined,
        take_profit_price: Number.isFinite(tpVal) ? tpVal : undefined,
      });
      setSubmitNote({
        ok: res.ok,
        text: res.ok
          ? `ACK pending #${res.operationId ?? "—"}`
          : res.error || "Pending order rejected",
      });
    }
  };

  return (
    <div className="flex flex-col gap-3 p-3 overflow-y-auto scrollbar-thin flex-1 min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-heading font-semibold truncate">
            {snap.exnessSymbol || symbol}
          </div>
          <div className="text-micro text-muted-foreground truncate">
            {cond?.description || cond?.internationalName || "Exness Trader API"}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Badge variant={tradeEnabled ? "success" : "warning"} size="sm">
            {tradeEnabled
              ? isVi
                ? "Mở cửa"
                : "Tradable"
              : cond?.tradeMode || (isVi ? "Đóng cửa" : "Closed")}
          </Badge>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={isVi ? "Làm mới" : "Refresh"}
            onClick={() => exn?.refresh()}
          >
            <RefreshCwIcon className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* HMR warning if Exness reports high margin requirement period */}
      {hmrPeriods.length > 0 ? (
        <Alert tone="warning" variant="plain">
          <AlertTriangleIcon className="size-3.5 shrink-0" />
          <Alert.Description className="text-micro">
            {isVi
              ? `Cảnh báo HMR: ${hmrPeriods.length} giai đoạn nâng ký quỹ đang áp dụng cho mã này.`
              : `HMR active: ${hmrPeriods.length} high margin requirement period(s) for this instrument.`}
          </Alert.Description>
        </Alert>
      ) : null}

      {/* Live Bid / Ask / Spread cards */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSide("sell")}
          className={cn(
            "rounded-lg p-2.5 text-left transition-colors",
            FROSTED_PANEL_SUBCARD,
            side === "sell" && "ring-1 ring-bear/60",
          )}
        >
          <div className="text-micro text-muted-foreground">Bid (Sell)</div>
          <div className="font-mono text-kpi-sm font-semibold tabular-nums text-bear mt-0.5">
            {tick ? fmtExnessPrice(tick.bid, digits) : "—"}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSide("buy")}
          className={cn(
            "rounded-lg p-2.5 text-left transition-colors",
            FROSTED_PANEL_SUBCARD,
            side === "buy" && "ring-1 ring-bull/60",
          )}
        >
          <div className="text-micro text-muted-foreground">Ask (Buy)</div>
          <div className="font-mono text-kpi-sm font-semibold tabular-nums text-bull mt-0.5">
            {tick ? fmtExnessPrice(tick.ask, digits) : "—"}
          </div>
        </button>
      </div>
      <div className="flex items-center justify-between text-micro text-muted-foreground px-0.5">
        <span>Spread</span>
        <span className="font-mono tabular-nums text-foreground">{spreadPts}</span>
      </div>

      {/* Order Type Tabs */}
      <Tabs value={orderTab} onValueChange={(v) => setOrderTab(v as "market" | "limit" | "stop")}>
        <Tabs.List className="grid w-full grid-cols-3">
          <Tabs.Trigger value="market">Market</Tabs.Trigger>
          <Tabs.Trigger value="limit">Limit</Tabs.Trigger>
          <Tabs.Trigger value="stop">Stop</Tabs.Trigger>
        </Tabs.List>
      </Tabs>

      {/* Inputs */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <Label htmlFor="exn-volume">{isVi ? "Khối lượng (Lot)" : "Volume (Lot)"}</Label>
            <span className="text-micro text-muted-foreground font-mono">
              {cond?.volumeMin ?? "0.01"}–{cond?.volumeMax ?? "200"} (step {cond?.volumeStep ?? "0.01"})
            </span>
          </div>
          <Input
            id="exn-volume"
            type="number"
            step={cond?.volumeStep || "0.01"}
            value={volume}
            onChange={(e) => setVolume(e.target.value)}
            className="font-mono"
          />
          <div className="flex items-center gap-1.5">
            {["0.01", "0.05", "0.10", "0.50", "1.00"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setVolume(preset)}
                className="flex-1 rounded-md border border-border/70 py-1 text-micro font-mono tabular-nums text-muted-foreground hover:text-foreground hover:bg-accent/50"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {orderTab !== "market" ? (
          <div className="flex flex-col gap-1">
            <Label htmlFor="exn-price">
              {orderTab === "limit"
                ? isVi
                  ? "Giá Limit"
                  : "Limit price"
                : isVi
                  ? "Giá Stop"
                  : "Stop price"}
            </Label>
            <Input
              id="exn-price"
              type="number"
              placeholder={tick ? fmtExnessPrice(tick.bid, digits) : ""}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="font-mono"
            />
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="exn-sl">Stop Loss</Label>
            <Input
              id="exn-sl"
              type="number"
              placeholder="Optional"
              value={sl}
              onChange={(e) => setSl(e.target.value)}
              className="font-mono"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="exn-tp">Take Profit</Label>
            <Input
              id="exn-tp"
              type="number"
              placeholder="Optional"
              value={tp}
              onChange={(e) => setTp(e.target.value)}
              className="font-mono"
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          disabled={exn?.pending || !tradeEnabled}
          onClick={() => handleSubmit("sell")}
          className="bg-bear text-white hover:bg-bear/90 disabled:opacity-45"
        >
          {orderTab === "market" ? "Sell Market" : `Sell ${orderTab}`}
        </Button>
        <Button
          size="sm"
          disabled={exn?.pending || !tradeEnabled}
          onClick={() => handleSubmit("buy")}
          className="bg-bull text-white hover:bg-bull/90 disabled:opacity-45"
        >
          {orderTab === "market" ? "Buy Market" : `Buy ${orderTab}`}
        </Button>
      </div>

      {!tradeEnabled ? (
        <p className="text-micro text-warn">
          {isVi
            ? `Thị trường đang ở trạng thái ${cond?.tradeMode || "trading_disabled"} — tạm khóa đặt lệnh.`
            : `Instrument trade_mode is ${cond?.tradeMode || "trading_disabled"} — orders disabled.`}
        </p>
      ) : null}

      {submitNote ? (
        <Alert tone={submitNote.ok ? "info" : "destructive"} variant="plain">
          <Alert.Icon />
          <Alert.Description className="text-micro font-mono break-all">
            {submitNote.text}
          </Alert.Description>
        </Alert>
      ) : null}

      {/* Exness Instrument Specs Card */}
      {cond ? (
        <div className={cn("rounded-xl p-2.5 grid grid-cols-2 gap-2 text-micro", FROSTED_PANEL_SUBCARD)}>
          <div>
            <div className="text-muted-foreground">Execution mode</div>
            <div className="font-mono font-medium">{cond.execMode || "—"}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Contract size</div>
            <div className="font-mono font-medium tabular-nums">{cond.contractSize || "—"}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Swap long</div>
            <div className="font-mono font-medium tabular-nums">{cond.swapLong || "0"}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Swap short</div>
            <div className="font-mono font-medium tabular-nums">{cond.swapShort || "0"}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Margin percent</div>
            <div className="font-mono font-medium tabular-nums">{cond.marginPercent || "—"}%</div>
          </div>
          <div>
            <div className="text-muted-foreground">Point digits</div>
            <div className="font-mono font-medium tabular-nums">{cond.pointDigits}</div>
          </div>
        </div>
      ) : null}

      {/* Async Operations Tracker */}
      {(snap.recentOperations?.length ?? 0) > 0 ? (
        <div className="flex flex-col gap-1.5">
          <div className="text-micro font-medium text-muted-foreground">
            {isVi ? "Trạng thái lệnh bất đồng bộ (Async)" : "Recent async operations"}
          </div>
          <div className="flex flex-col gap-1">
            {snap.recentOperations!.slice(0, 5).map((op) => (
              <div
                key={op.operationId}
                className={cn(
                  "rounded-lg px-2 py-1.5 flex items-center justify-between gap-2 text-micro",
                  FROSTED_PANEL_SUBCARD,
                )}
              >
                <div className="min-w-0 font-mono truncate">
                  #{op.operationId} · {op.status}
                  {op.errorMessage ? ` (${op.errorMessage})` : ""}
                </div>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Poll operation status"
                  onClick={() => {
                    void exn?.pollOperation(op.operationId).then(() => exn?.refresh());
                  }}
                >
                  <RefreshCwIcon className="size-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
