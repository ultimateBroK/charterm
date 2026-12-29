"use client";

import { InfoIcon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { contractCents, overnight } from "@/lib/gate/demo";
import { money, color } from "./demo-format";
import type { DemoTicketModel } from "./demo-desk";

export function DemoOrderSummary({ model }: { model: DemoTicketModel }) {
  const {
    vi, data, entry, validSize, spec, size, margin, spread, fee, opposite, buy, badStops, ticket,
    price, pnl, equityBase, demo, issue, submit, symbol, limit, feedbackMessage, feedbackTone,
    setDetailsDialogOpen, lev, maximum,
  } = model;

  return (
    <>
      {/* Flat Hairline Order Summary */}
      <div className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-border/50 pt-2.5 text-micro text-muted-foreground">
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
                  {i ? "TP" : "SL"} {price(v)}
                </span>
                <span
                  className={
                    "text-right font-mono font-semibold tabular-nums " + color(pnl(v))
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
              <span className="text-right font-mono font-semibold tabular-nums text-bull">
                1 : {(pnl(ticket.tp) / -pnl(ticket.sl)).toFixed(2)}
              </span>
            </>
          )}
      </div>

      {/* Precision Primary Submit Button */}
      <Button
        size="lg"
        fullWidth
        loading={demo.pending}
        className={
          "h-10 rounded-xl! font-semibold disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 " +
          (buy
            ? "border-bull/40 bg-bull text-bull-foreground hover:not-disabled:bg-bull/90"
            : "border-bear/40 bg-bear text-bear-foreground hover:not-disabled:bg-bear/90")
        }
        disabled={!!issue || demo.pending}
        onClick={submit}
      >
        {buy ? (vi ? "Mua" : "Buy") : vi ? "Bán" : "Sell"} {symbol}
        {ticket.stop ? " Stop" : limit ? " Limit" : ""} Demo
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

      {/* Contract Details dialog trigger */}
      <button
        type="button"
        onClick={() => setDetailsDialogOpen(true)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-border/50 pt-2 pb-0.5 text-left text-micro font-medium text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <InfoIcon className="size-3.5 shrink-0 opacity-80" />
          <span className="truncate">
            {vi ? "Thông số hợp đồng" : "Contract details"}: {symbol}
          </span>
        </span>
        <span className="font-mono text-micro text-muted-foreground shrink-0">
          1:{lev}, {spec.min / 100}–{maximum / 100} lot
        </span>
      </button>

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
    </>
  );
}
