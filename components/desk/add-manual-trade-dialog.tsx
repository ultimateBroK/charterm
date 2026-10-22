"use client";

import { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { modalBackdropVariants, modalWindowVariants, useMotionSafe } from "@/lib/motion";
import { XIcon } from "lucide-react";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { type BacktestRecord, type BacktestStatus } from "@/lib/desk/backtest";
import { Button } from "@/components/ui/button";
import { listForexSymbols } from "@/lib/forex/instruments";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type AddManualDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (record: Omit<BacktestRecord, "id" | "updatedAt">) => void;
};

const manualTradeSchema = z.object({
  symbol: z.string().min(1, "Symbol is required"),
  timeframe: z.string().min(1, "Timeframe is required"),
  signal: z.enum(["buy", "sell", "wait"]),
  confidence: z.enum(["high", "medium", "low"]),
  status: z.enum([
    "pending",
    "filled",
    "win",
    "loss",
    "breakeven",
    "canceled",
    "invalidated",
  ]),
  entryTime: z.string(),
  lotSize: z.string(),
  entryPrice: z.string().min(1, "Entry price is required"),
  stopLoss: z.string(),
  takeProfit: z.string(),
  headline: z.string(),
  notes: z.string(),
});

function getDefaultEntryTime(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function AddManualTradeDialog({
  isOpen,
  onClose,
  onAdd,
}: AddManualDialogProps) {
  const [isMounted, setIsMounted] = useState(false);
  const { getSafeVariants } = useMotionSafe();

  useEffect(() => {
    setIsMounted(true);
  }, []);
  const { t } = useI18n();
  const symbols = useMemo(() => listForexSymbols(), []);

  const form = useForm({
    defaultValues: {
      symbol: (symbols[0] || "EURUSD") as string,
      timeframe: "15m" as string,
      signal: "buy" as "buy" | "sell" | "wait",
      confidence: "high" as "high" | "medium" | "low",
      status: "pending" as BacktestStatus,
      entryTime: getDefaultEntryTime(),
      lotSize: "0.1" as string,
      entryPrice: "" as string,
      stopLoss: "" as string,
      takeProfit: "" as string,
      headline: "" as string,
      notes: "" as string,
    },
    validators: {
      onChange: manualTradeSchema,
    },
    onSubmit: async ({ value }) => {
      const parsedEntry = value.entryPrice ? parseFloat(value.entryPrice) : 1.0;
      const decimals = value.symbol.includes("JPY")
        ? 3
        : value.symbol.includes("XAU")
          ? 2
          : 5;
      const autoHeadline =
        value.headline.trim() ||
        `Manual ${value.signal.toUpperCase()} setup on ${value.symbol} (${value.timeframe.toUpperCase()})`;
      const createdAtIso = value.entryTime
        ? new Date(value.entryTime).toISOString()
        : new Date().toISOString();

      onAdd({
        source: "manual",
        symbol: value.symbol.toUpperCase().trim(),
        timeframe: value.timeframe,
        signal: value.signal,
        confidence: value.confidence,
        headline: autoHeadline,
        priceAtSignal: parsedEntry,
        decimals,
        entryPrice: parsedEntry,
        stopLoss: value.stopLoss ? parseFloat(value.stopLoss) : undefined,
        takeProfit: value.takeProfit ? parseFloat(value.takeProfit) : undefined,
        lotSize: value.lotSize ? parseFloat(value.lotSize) : 0.1,
        status: value.status,
        notes: value.notes.trim(),
        createdAt: createdAtIso,
      });

      onClose();
    },
  });

  if (!isMounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            key="manual-trade-backdrop"
            variants={getSafeVariants(modalBackdropVariants)}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 bg-background/80 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            key="manual-trade-window"
            variants={getSafeVariants(modalWindowVariants)}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative z-10 w-full max-w-lg rounded-2xl border border-border/80 bg-card p-6 shadow-[var(--glass-shadow-elevated)] glass-elevated"
            onClick={(e) => e.stopPropagation()}
          >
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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void form.handleSubmit();
          }}
          className="space-y-3.5"
        >
          {/* SYMBOL & TIMEFRAME */}
          <div className="grid grid-cols-2 gap-3">
            <form.Field name="symbol">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                    Asset Symbol
                  </label>
                  <select
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
                  >
                    {symbols.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </form.Field>

            <form.Field name="timeframe">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                    Timeframe
                  </label>
                  <select
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
                  >
                    {["1m", "5m", "15m", "1h", "4h", "1d"].map((tf) => (
                      <option key={tf} value={tf}>
                        {tf.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </form.Field>
          </div>

          {/* DIRECTION, CONFIDENCE & STATUS */}
          <div className="grid grid-cols-3 gap-2.5">
            <form.Field name="signal">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                    Direction
                  </label>
                  <select
                    value={field.state.value}
                    onChange={(e) =>
                      field.handleChange(
                        e.target.value as "buy" | "sell" | "wait",
                      )
                    }
                    className="h-9 w-full rounded-xl border border-border/60 bg-background px-2.5 font-semibold text-xs text-foreground outline-none focus:border-primary uppercase"
                  >
                    <option value="buy" className="text-bull font-bold">
                      BUY / LONG
                    </option>
                    <option value="sell" className="text-bear font-bold">
                      SELL / SHORT
                    </option>
                    <option value="wait" className="text-muted-foreground">
                      WAIT
                    </option>
                  </select>
                </div>
              )}
            </form.Field>

            <form.Field name="confidence">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                    Confidence
                  </label>
                  <select
                    value={field.state.value}
                    onChange={(e) =>
                      field.handleChange(
                        e.target.value as "high" | "medium" | "low",
                      )
                    }
                    className="h-9 w-full rounded-xl border border-border/60 bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary capitalize"
                  >
                    <option value="high">High A+</option>
                    <option value="medium">Medium B</option>
                    <option value="low">Low C</option>
                  </select>
                </div>
              )}
            </form.Field>

            <form.Field name="status">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                    Initial Status
                  </label>
                  <select
                    value={field.state.value}
                    onChange={(e) =>
                      field.handleChange(e.target.value as BacktestStatus)
                    }
                    className="h-9 w-full rounded-xl border border-border/60 bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary capitalize"
                  >
                    <option value="pending">Pending</option>
                    <option value="filled">Filled</option>
                    <option value="win">Win (Hit TP)</option>
                    <option value="loss">Loss (Hit SL)</option>
                    <option value="breakeven">Breakeven</option>
                    <option value="canceled">Canceled</option>
                  </select>
                </div>
              )}
            </form.Field>
          </div>

          {/* ENTRY TIME & LOT SIZING */}
          <div className="grid grid-cols-2 gap-3">
            <form.Field name="entryTime">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                    Entry Time (Local)
                  </label>
                  <input
                    type="datetime-local"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="lotSize">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                    Lot Size
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="0.10"
                    className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
              )}
            </form.Field>
          </div>

          {/* PRICES (ENTRY, SL, TP) */}
          <div className="grid grid-cols-3 gap-2.5">
            <form.Field name="entryPrice">
              {(field) => {
                const hasError = field.state.meta.errors.length > 0;
                return (
                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      Entry Price *
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      onBlur={field.handleBlur}
                      placeholder="e.g. 2650.00"
                      className={cn(
                        "h-9 w-full rounded-xl border bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary",
                        hasError ? "border-destructive" : "border-border/60",
                      )}
                    />
                    {hasError && (
                      <span className="text-[10px] text-destructive mt-0.5 block">
                        {String(field.state.meta.errors[0])}
                      </span>
                    )}
                  </div>
                );
              }}
            </form.Field>

            <form.Field name="stopLoss">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-warn mb-1">
                    Stop Loss
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="e.g. 2640.00"
                    className="h-9 w-full rounded-xl border border-warn/40 bg-background px-3 font-mono text-xs text-warn outline-none focus:border-warn"
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="takeProfit">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-bull mb-1">
                    Take Profit
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="e.g. 2675.00"
                    className="h-9 w-full rounded-xl border border-bull/40 bg-background px-3 font-mono text-xs text-bull outline-none focus:border-bull"
                  />
                </div>
              )}
            </form.Field>
          </div>

          {/* HEADLINE / TITLE */}
          <form.Field name="headline">
            {(field) => (
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                  Title / Setup Name{" "}
                  <span className="opacity-60">(Auto-generated if empty)</span>
                </label>
                <input
                  type="text"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder={`Manual trade setup`}
                  className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 text-xs outline-none focus:border-primary"
                />
              </div>
            )}
          </form.Field>

          {/* NOTES */}
          <form.Field name="notes">
            {(field) => (
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                  Notes <span className="opacity-60">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="Key technical reasons, execution notes..."
                  className="w-full rounded-xl border border-border/60 bg-background p-2.5 text-xs outline-none focus:border-primary"
                />
              </div>
            )}
          </form.Field>

          <div className="flex items-center justify-end gap-2 border-t border-border/40 pt-3 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button type="submit" className="text-xs font-semibold">
              Add Trade
            </Button>
          </div>
        </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
