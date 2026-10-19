"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "lucide-react";
import { type BacktestRecord, type BacktestStatus } from "@/lib/desk/backtest";
import { Button } from "@/components/ui/button";
import { listForexSymbols } from "@/lib/forex/instruments";
import { useI18n } from "@/lib/i18n";

type AddManualDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (record: Omit<BacktestRecord, "id" | "updatedAt">) => void;
};

export function AddManualTradeDialog({
  isOpen,
  onClose,
  onAdd,
}: AddManualDialogProps) {
  const { t } = useI18n();

  const symbols = useMemo(() => listForexSymbols(), []);

  const [symbol, setSymbol] = useState<string>(symbols[0] || "EURUSD");
  const [timeframe, setTimeframe] = useState("15m");
  const [signal, setSignal] = useState<"buy" | "sell" | "wait">("buy");
  const [confidence, setConfidence] = useState<"high" | "medium" | "low">("high");
  const [headline, setHeadline] = useState("");
  const [entryPrice, setEntryPrice] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [lotSize, setLotSize] = useState("0.1");
  const [status, setStatus] = useState<BacktestStatus>("pending");
  const [notes, setNotes] = useState("");
  const [entryTime, setEntryTime] = useState<string>(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  });

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedEntry = entryPrice ? parseFloat(entryPrice) : 1.0;
    const decimals = symbol.includes("JPY") ? 3 : symbol.includes("XAU") ? 2 : 5;
    const autoHeadline = headline.trim() || `Manual ${signal.toUpperCase()} setup on ${symbol} (${timeframe.toUpperCase()})`;
    const createdAtIso = entryTime ? new Date(entryTime).toISOString() : new Date().toISOString();

    onAdd({
      source: "manual",
      symbol: symbol.toUpperCase().trim(),
      timeframe,
      signal,
      confidence,
      headline: autoHeadline,
      priceAtSignal: parsedEntry,
      decimals,
      entryPrice: parsedEntry,
      stopLoss: stopLoss ? parseFloat(stopLoss) : undefined,
      takeProfit: takeProfit ? parseFloat(takeProfit) : undefined,
      lotSize: lotSize ? parseFloat(lotSize) : 0.1,
      status,
      notes: notes.trim(),
      createdAt: createdAtIso,
    });

    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border/80 bg-card p-6 shadow-2xl glass-elevated">
        <div className="flex items-center justify-between border-b border-border/40 pb-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Add Manual Trade to Journal
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Record a real or historical execution into your tracked journal
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* SYMBOL & TIMEFRAME */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Asset Symbol
              </label>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
              >
                {symbols.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Timeframe
              </label>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
              >
                {["1m", "5m", "15m", "1h", "4h", "1d"].map((tf) => (
                  <option key={tf} value={tf}>
                    {tf.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* DIRECTION, CONFIDENCE & STATUS */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Direction
              </label>
              <select
                value={signal}
                onChange={(e) => setSignal(e.target.value as "buy" | "sell" | "wait")}
                className="h-9 w-full rounded-xl border border-border/60 bg-background px-2.5 font-semibold text-xs text-foreground outline-none focus:border-primary uppercase"
              >
                <option value="buy" className="text-bull font-bold">BUY / LONG</option>
                <option value="sell" className="text-bear font-bold">SELL / SHORT</option>
                <option value="wait" className="text-muted-foreground">WAIT</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Confidence
              </label>
              <select
                value={confidence}
                onChange={(e) => setConfidence(e.target.value as "high" | "medium" | "low")}
                className="h-9 w-full rounded-xl border border-border/60 bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary capitalize"
              >
                <option value="high">High A+</option>
                <option value="medium">Medium B</option>
                <option value="low">Low C</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Initial Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BacktestStatus)}
                className="h-9 w-full rounded-xl border border-border/60 bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary capitalize"
              >
                <option value="pending">Pending</option>
                <option value="active">Active (Filled)</option>
                <option value="target_1">Hit TP</option>
                <option value="stopped">Hit SL</option>
              </select>
            </div>
          </div>

          {/* ENTRY TIME & LOT SIZING */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Entry Time (Local)
              </label>
              <input
                type="datetime-local"
                value={entryTime}
                onChange={(e) => setEntryTime(e.target.value)}
                className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Lot Size
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                placeholder="0.10"
                className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* PRICES (ENTRY, SL, TP) */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Entry Price *
              </label>
              <input
                type="number"
                step="any"
                required
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                placeholder="e.g. 2650.00"
                className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-warn mb-1">
                Stop Loss
              </label>
              <input
                type="number"
                step="any"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                placeholder="e.g. 2640.00"
                className="h-9 w-full rounded-xl border border-warn/40 bg-background px-3 font-mono text-xs text-warn outline-none focus:border-warn"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-bull mb-1">
                Take Profit
              </label>
              <input
                type="number"
                step="any"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                placeholder="e.g. 2675.00"
                className="h-9 w-full rounded-xl border border-bull/40 bg-background px-3 font-mono text-xs text-bull outline-none focus:border-bull"
              />
            </div>
          </div>

          {/* HEADLINE / TITLE (OPTIONAL - AUTO GENERATES) */}
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">
              Title / Setup Name <span className="opacity-60">(Auto-generated if empty)</span>
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder={`Manual ${signal.toUpperCase()} setup on ${symbol} (${timeframe.toUpperCase()})`}
              className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 text-xs outline-none focus:border-primary"
            />
          </div>

          {/* NOTES (OPTIONAL) */}
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">
              Notes <span className="opacity-60">(Optional)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key technical reasons, execution notes..."
              className="w-full rounded-xl border border-border/60 bg-background p-2.5 text-xs outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border/40 pt-3 mt-4">
            <Button type="button" variant="outline" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button type="submit" className="text-xs font-semibold">
              Add Trade
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
