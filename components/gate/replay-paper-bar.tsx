"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcwIcon, XIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Badge } from "@/components/panelui/badge";
import { Input } from "@/components/panelui/input";
import {
  advanceReplayBar,
  closeReplayPosition,
  createReplayState,
  placeReplayOrder,
  replayMetrics,
  validateReplayProtection,
  type ReplayBar,
  type ReplayPaperState,
} from "@/lib/gate/replay-paper";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function ReplayPaperBar({
  symbol,
  contractSize = 100,
  fx = 1,
  initialUsd = 10_000,
  currentBar,
  vi,
}: {
  symbol: string;
  contractSize?: number;
  fx?: number;
  initialUsd?: number;
  currentBar: ReplayBar | null;
  vi: boolean;
}) {
  const [state, setState] = useState<ReplayPaperState>(() =>
    createReplayState(initialUsd, contractSize, fx),
  );
  const [lots, setLots] = useState("0.10");
  const [slInput, setSlInput] = useState("");
  const [tpInput, setTpInput] = useState("");
  const [validationError, setValidationError] = useState("");
  const lastSymbolRef = useRef(symbol);

  useEffect(() => {
    if (lastSymbolRef.current !== symbol) {
      lastSymbolRef.current = symbol;
      setValidationError("");
      setState(createReplayState(initialUsd, contractSize, fx));
    } else {
      // Keep live spec contract/fx aligned when snapshot arrives right after symbol switch.
      setState((prev) =>
        prev.contractSize === contractSize && prev.fx === fx
          ? prev
          : { ...prev, contractSize: Math.max(1, contractSize), fx: fx > 0 ? fx : 1 },
      );
    }
  }, [symbol, initialUsd, contractSize, fx]);

  useEffect(() => {
    if (!currentBar) return;
    setState((prev) => advanceReplayBar(prev, currentBar));
  }, [currentBar]);

  const metrics = useMemo(
    () => replayMetrics(state, currentBar?.close ?? null),
    [state, currentBar?.close],
  );

  const parsedLots = Number(lots.replace(",", "."));
  const parsedSl = slInput.trim() ? Number(slInput.replace(",", ".")) : null;
  const parsedTp = tpInput.trim() ? Number(tpInput.replace(",", ".")) : null;
  const canTrade = Boolean(currentBar && Number.isFinite(parsedLots) && parsedLots > 0);

  const submit = (side: "buy" | "sell") => {
    if (!currentBar || !canTrade) return;
    const err = validateReplayProtection(side, currentBar.close, parsedSl, parsedTp);
    if (err === "sl") {
      setValidationError(
        vi
          ? `SL không hợp lệ cho lệnh ${side === "buy" ? "Mua" : "Bán"}`
          : `Invalid SL side for ${side.toUpperCase()}`,
      );
      return;
    }
    if (err === "tp") {
      setValidationError(
        vi
          ? `TP không hợp lệ cho lệnh ${side === "buy" ? "Mua" : "Bán"}`
          : `Invalid TP side for ${side.toUpperCase()}`,
      );
      return;
    }
    setValidationError("");
    setState((prev) =>
      placeReplayOrder(prev, {
        symbol,
        side,
        kind: "market",
        lots: parsedLots,
        price: currentBar.close,
        sl: parsedSl,
        tp: parsedTp,
        time: currentBar.time,
      }),
    );
  };

  return (
    <div
      data-slot="replay-paper-bar"
      className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card/95 px-2.5 py-1.5 shadow-sm backdrop-blur-md text-micro"
    >
      <Badge variant="outline" size="sm" className="font-mono text-micro border-warn/40 text-warn shrink-0">
        {vi ? "Luyện Replay" : "Replay Paper"}
      </Badge>

      <div className="flex items-center gap-1">
        <Input
          aria-label="Replay lots"
          inputMode="decimal"
          value={lots}
          onChange={(e) => {
            setLots(e.target.value);
            setValidationError("");
          }}
          className="h-6 w-14 px-1.5 font-mono text-micro tabular-nums"
          placeholder="Lot"
        />
        <Input
          aria-label="Replay SL"
          inputMode="decimal"
          value={slInput}
          onChange={(e) => {
            setSlInput(e.target.value);
            setValidationError("");
          }}
          className="h-6 w-20 px-1.5 font-mono text-micro tabular-nums"
          placeholder="SL"
        />
        <Input
          aria-label="Replay TP"
          inputMode="decimal"
          value={tpInput}
          onChange={(e) => {
            setTpInput(e.target.value);
            setValidationError("");
          }}
          className="h-6 w-20 px-1.5 font-mono text-micro tabular-nums"
          placeholder="TP"
        />
      </div>

      <Button
        type="button"
        size="xs"
        disabled={!canTrade}
        onClick={() => submit("buy")}
        className="h-6 px-2 bg-bull text-bull-foreground hover:not-disabled:bg-bull/90 font-semibold"
      >
        {vi ? "Mua" : "Buy"}
      </Button>
      <Button
        type="button"
        size="xs"
        disabled={!canTrade}
        onClick={() => submit("sell")}
        className="h-6 px-2 bg-bear text-bear-foreground hover:not-disabled:bg-bear/90 font-semibold"
      >
        {vi ? "Bán" : "Sell"}
      </Button>

      <div className="h-3.5 w-px bg-border/60" aria-hidden="true" />

      <span className="font-mono tabular-nums text-muted-foreground whitespace-nowrap">
        Eq <strong className="text-foreground">{usd.format(metrics.equity)}</strong>
      </span>
      <span
        className={
          "font-mono font-semibold tabular-nums whitespace-nowrap " +
          (metrics.floating > 0 ? "text-bull" : metrics.floating < 0 ? "text-bear" : "text-muted-foreground")
        }
      >
        {metrics.floating >= 0 ? "+" : ""}{usd.format(metrics.floating)}
      </span>
      <span className="inline-flex items-center gap-2 font-mono tabular-nums text-muted-foreground whitespace-nowrap shrink-0">
        <span>{state.positions.length} {vi ? "mở" : "open"}</span>
        <span>{state.history.length} {vi ? "đóng" : "closed"}</span>
      </span>

      {state.positions.length > 0 && currentBar && (
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={() =>
            setState((prev) =>
              prev.positions.reduce(
                (acc, pos) => closeReplayPosition(acc, pos.id, currentBar.close, currentBar.time, "manual"),
                prev,
              ),
            )
          }
          className="h-6 px-1.5 gap-1 text-micro border-border text-muted-foreground hover:not-disabled:border-bear/45 hover:not-disabled:text-bear"
        >
          <XIcon className="size-3" />
          <span>{vi ? "Đóng hết" : "Close all"}</span>
        </Button>
      )}

      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        aria-label={vi ? "Đặt lại replay" : "Reset replay paper"}
        title={vi ? "Đặt lại replay" : "Reset replay paper"}
        onClick={() => {
          setValidationError("");
          setState(createReplayState(initialUsd, contractSize, fx));
        }}
        className="size-6 text-muted-foreground hover:text-foreground"
      >
        <RotateCcwIcon className="size-3" />
      </Button>

      {validationError && (
        <span role="alert" className="text-micro font-medium text-bear whitespace-nowrap">
          {validationError}
        </span>
      )}
    </div>
  );
}
