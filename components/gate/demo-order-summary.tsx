"use client";

import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { contractCents, formatDemoSymbol, overnight } from "@/lib/gate/demo";
import { money, color } from "./demo-format";
import type { DemoTicketModel } from "./demo-desk";

export function DemoOrderSummary({ model }: { model: DemoTicketModel }) {
  const {
    vi, isFutures, data, entry, validSize, spec, size, margin, spread, fee, opposite, buy, badStops, ticket,
    price, pnl, equityBase, demo, issue, submit, symbol, limit, feedbackMessage, feedbackTone, quote,
  } = model;
  const fundingHours = spec.fundingIntervalSec ? Math.round(spec.fundingIntervalSec / 3600) : 8;
  const takerPct = spec.feePct ? `${(spec.fee / 10000).toFixed(3)}%` : null;
  const isClosed =
    !demo.offline &&
    Boolean(quote && (!quote.open || (quote.until != null && quote.until <= data.now)));
  const isWaitingQuote = !demo.offline && !quote;
  const isDisabled = Boolean(issue) || demo.pending;
  const showFeedback =
    Boolean(feedbackMessage) &&
    !((isClosed || isWaitingQuote) && issue === "unavailable");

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
        <span>{isFutures ? `Taker fee${takerPct ? ` (${takerPct})` : ""}` : "Commission"}</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {validSize ? money(fee) : "—"}
        </span>
        <span>
          {isFutures
            ? `Funding / ${fundingHours}h`
            : `Swap / ${vi ? "đêm" : "night"}`}
        </span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {isFutures
            ? quote?.fundingRate != null
              ? `${(quote.fundingRate * 100).toFixed(4)}%`
              : "—"
            : validSize && opposite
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
        variant={isDisabled ? "secondary" : "default"}
        loading={demo.pending}
        className={
          "h-10 rounded-xl! font-semibold " +
          (isDisabled
            ? "cursor-not-allowed border-border/55 bg-muted/65 text-muted-foreground shadow-none opacity-100 dark:border-white/[0.08] dark:bg-white/[0.045] dark:text-muted-foreground/75"
            : buy
              ? "border-bull/40 bg-bull text-bull-foreground hover:not-disabled:bg-bull/90 dark:border-bull/40 dark:bg-bull dark:text-bull-foreground dark:hover:not-disabled:bg-bull/90"
              : "border-bear/40 bg-bear text-bear-foreground hover:not-disabled:bg-bear/90 dark:border-bear/40 dark:bg-bear dark:text-bear-foreground dark:hover:not-disabled:bg-bear/90")
        }
        disabled={isDisabled}
        onClick={submit}
      >
        {isClosed
          ? vi
            ? "Thị trường đóng cửa"
            : "Market Closed"
          : isWaitingQuote
            ? vi
              ? "Đang đồng bộ giá…"
              : "Syncing quote…"
            : `${buy ? (vi ? "Mua" : "Buy") : vi ? "Bán" : "Sell"} ${formatDemoSymbol(symbol)}${ticket.stop ? " Stop" : limit ? " Limit" : ""} Demo`}
      </Button>

      {/* Compact inline feedback */}
      {showFeedback && (
        <p
          role="status"
          className={
            "px-0.5 text-center text-micro font-medium " +
            (feedbackTone === "warning" ? "text-warn" : "text-muted-foreground")
          }
        >
          {feedbackMessage}
        </p>
      )}

      {(!spec.fetched || data.now - spec.fetched > 960000) && (
        <p className="px-0.5 text-center text-micro text-muted-foreground/80">
          {vi
            ? "Đang dùng thông số Gate đã lưu"
            : "Using cached Gate contract specs"}
        </p>
      )}
    </>
  );
}
