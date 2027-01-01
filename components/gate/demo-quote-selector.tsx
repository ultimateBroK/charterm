"use client";

import { ArrowDownRightIcon, ArrowUpRightIcon, ClockIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";
import { time } from "./demo-format";
import type { DemoTicketModel } from "./demo-desk";

export function DemoQuoteSelector({ model }: { model: DemoTicketModel }) {
  const {
    kind, setKind, setTarget, setNotice, vi, side, setSide, price, quote, spreadTicks,
    countdownText, statusText, limit, targetInputId, ticket, target, marketEntry, dir, step,
  } = model;

  return (
    <>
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
          <span
            title={
              quote?.serverAt
                ? vi
                  ? `Cập nhật giá khớp cuối: ${time(quote.at)}`
                  : `Last trade update: ${time(quote.at)}`
                : undefined
            }
          >
            {quote ? time(quote.serverAt ?? quote.at) : "—"}
          </span>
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

    </>
  );
}
