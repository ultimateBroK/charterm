"use client";

import { useState } from "react";
import { XIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { useI18n } from "@/lib/i18n";
import type {
  ProprDerivedPositionMetrics,
  ProprOrder,
  ProprTrade,
} from "@/lib/propr/types";
import { cn } from "@/lib/utils";

type ProprPositionsOrdersPanelProps = {
  accountId: string | null;
  positions: ProprDerivedPositionMetrics[];
  openOrders: ProprOrder[];
  trades: ProprTrade[];
  liveArmed: boolean;
  onCancelOrder: (accountId: string, orderId: string) => Promise<unknown>;
  onClosePosition: (params: {
    accountId: string;
    asset: string;
    positionSide: "long" | "short";
    quantity: string;
  }) => Promise<unknown>;
  defaultSection?: "positions" | "orders" | "trades";
};

function fmtTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function ProprPositionsOrdersPanel({
  accountId,
  positions,
  openOrders,
  trades,
  liveArmed,
  onCancelOrder,
  onClosePosition,
  defaultSection = "positions",
}: ProprPositionsOrdersPanelProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [section, setSection] = useState<"positions" | "orders" | "trades">(defaultSection);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleClose = async (p: ProprDerivedPositionMetrics) => {
    if (!accountId) return;
    if (!liveArmed) {
      toast.error(
        isVi
          ? "Bật công tắc Live Armed ở phiếu lệnh để đóng vị thế."
          : "Enable Live Armed in the order ticket to close positions.",
      );
      return;
    }
    setBusyId(p.positionId);
    try {
      await onClosePosition({
        accountId,
        asset: p.asset,
        positionSide: p.positionSide,
        quantity: String(p.quantity),
      });
      toast.success(
        isVi ? `Đã đóng vị thế ${p.asset} (reduceOnly).` : `Closed ${p.asset} position.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Close position failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (order: ProprOrder) => {
    if (!accountId) return;
    if (!liveArmed) {
      toast.error(
        isVi
          ? "Bật công tắc Live Armed ở phiếu lệnh để hủy lệnh."
          : "Enable Live Armed in the order ticket to cancel orders.",
      );
      return;
    }
    setBusyId(order.orderId);
    try {
      await onCancelOrder(accountId, order.orderId);
      toast.success(isVi ? `Đã hủy lệnh ${order.asset}.` : `Cancelled ${order.asset} order.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cancel order failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border/80 bg-card/70 shadow-none">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3 py-2">
        <div className="flex items-center gap-1">
          {(
            [
              {
                id: "positions",
                label: isVi ? "Vị Thế Mở" : "Open Positions",
                count: positions.length,
              },
              {
                id: "orders",
                label: isVi ? "Lệnh Chờ" : "Open Orders",
                count: openOrders.length,
              },
              {
                id: "trades",
                label: isVi ? "Lịch Sử Khớp" : "Trade Fills",
                count: trades.length,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                section === tab.id
                  ? "bg-foreground/12 text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span>{tab.label}</span>
              <span className="rounded bg-secondary px-1.5 py-0.2 font-mono text-[10px] tabular-nums">
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {section === "positions" && (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-card/95 text-[11px] uppercase text-muted-foreground border-b border-border/60">
              <tr>
                <th className="px-3 py-2">Asset</th>
                <th className="px-2 py-2">Side / Lev</th>
                <th className="px-2 py-2 text-right">Size</th>
                <th className="px-2 py-2 text-right">Entry / Mark</th>
                <th className="px-2 py-2 text-right">Liq / Breach</th>
                <th className="px-2 py-2 text-right">uPnL / ROE</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 font-mono tabular-nums">
              {positions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center font-sans text-xs text-muted-foreground">
                    {isVi ? "Hiện không có vị thế đang mở." : "No open positions."}
                  </td>
                </tr>
              ) : (
                positions.map((p) => {
                  const pnlPos = p.unrealizedPnl >= 0;
                  const breach =
                    p.dailyBreachPrice != null && p.drawdownBreachPrice != null
                      ? p.positionSide === "long"
                        ? Math.max(p.dailyBreachPrice, p.drawdownBreachPrice)
                        : Math.min(p.dailyBreachPrice, p.drawdownBreachPrice)
                      : (p.dailyBreachPrice ?? p.drawdownBreachPrice);
                  return (
                    <tr key={p.positionId} className="hover:bg-muted/20">
                      <td className="px-3 py-2 font-semibold text-foreground">{p.asset}</td>
                      <td className="px-2 py-2">
                        <Badge
                          size="sm"
                          variant={p.positionSide === "long" ? "success" : "destructive"}
                        >
                          {p.positionSide.toUpperCase()} {p.leverage}x {p.marginMode.slice(0, 3).toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <div>{p.quantity}</div>
                        <div className="text-[10px] text-muted-foreground">
                          ${p.notionalValue.toFixed(2)}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <div>{p.entryPrice.toFixed(2)}</div>
                        <div className="text-[10px] text-emerald-400">
                          {p.markPrice.toFixed(2)}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <div className="text-amber-400">
                          {p.liquidationPrice > 0 ? p.liquidationPrice.toFixed(2) : "—"}
                        </div>
                        <div className="text-[10px] text-rose-400">
                          {breach != null ? `DD ${breach.toFixed(2)}` : "—"}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <div className={pnlPos ? "text-emerald-400" : "text-rose-400"}>
                          {pnlPos ? "+" : ""}${p.unrealizedPnl.toFixed(2)}
                        </div>
                        <div className={cn("text-[10px]", pnlPos ? "text-emerald-400/80" : "text-rose-400/80")}>
                          {(p.roe * 100).toFixed(2)}%
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={busyId === p.positionId}
                          onClick={() => void handleClose(p)}
                        >
                          {busyId === p.positionId ? "..." : isVi ? "Đóng" : "Close"}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}

        {section === "orders" && (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-card/95 text-[11px] uppercase text-muted-foreground border-b border-border/60">
              <tr>
                <th className="px-3 py-2">Asset</th>
                <th className="px-2 py-2">Type</th>
                <th className="px-2 py-2">Side</th>
                <th className="px-2 py-2 text-right">Qty</th>
                <th className="px-2 py-2 text-right">Price / Trigger</th>
                <th className="px-2 py-2">Status</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 font-mono tabular-nums">
              {openOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center font-sans text-xs text-muted-foreground">
                    {isVi ? "Không có lệnh chờ nào." : "No open working orders."}
                  </td>
                </tr>
              ) : (
                openOrders.map((o) => (
                  <tr key={o.orderId} className="hover:bg-muted/20">
                    <td className="px-3 py-2 font-semibold text-foreground">{o.asset}</td>
                    <td className="px-2 py-2 uppercase text-[11px]">
                      {o.type}
                      {o.reduceOnly ? " · RO" : ""}
                    </td>
                    <td className="px-2 py-2">
                      <span className={o.side === "buy" ? "text-emerald-400" : "text-rose-400"}>
                        {o.side.toUpperCase()} ({o.positionSide})
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right">
                      {o.cumulativeQuantity}/{o.quantity}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {o.price ? `$${o.price}` : o.triggerPrice ? `Trg $${o.triggerPrice}` : "MKT"}
                    </td>
                    <td className="px-2 py-2">
                      <Badge size="sm" variant="secondary">
                        {o.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        disabled={busyId === o.orderId}
                        onClick={() => void handleCancel(o)}
                      >
                        <XIcon className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {section === "trades" && (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-card/95 text-[11px] uppercase text-muted-foreground border-b border-border/60">
              <tr>
                <th className="px-3 py-2">Time</th>
                <th className="px-2 py-2">Asset</th>
                <th className="px-2 py-2">Type</th>
                <th className="px-2 py-2 text-right">Qty</th>
                <th className="px-2 py-2 text-right">Price</th>
                <th className="px-2 py-2 text-right">Fee</th>
                <th className="px-3 py-2 text-right">Realized PnL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 font-mono tabular-nums">
              {trades.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center font-sans text-xs text-muted-foreground">
                    {isVi ? "Chưa có giao dịch khớp lệnh." : "No trade executions yet."}
                  </td>
                </tr>
              ) : (
                trades.map((t) => {
                  const pnl = Number(t.realizedPnl) || 0;
                  return (
                    <tr key={t.tradeId} className="hover:bg-muted/20">
                      <td className="px-3 py-2 text-[11px] text-muted-foreground">
                        {fmtTime(t.executedAt)}
                      </td>
                      <td className="px-2 py-2 font-semibold text-foreground">{t.asset}</td>
                      <td className="px-2 py-2 text-[11px]">
                        <span className={t.side === "buy" ? "text-emerald-400" : "text-rose-400"}>
                          {t.type.toUpperCase()}
                        </span>{" "}
                        <span className="text-muted-foreground">({t.liquidityType})</span>
                      </td>
                      <td className="px-2 py-2 text-right">{t.quantity}</td>
                      <td className="px-2 py-2 text-right">${Number(t.price).toFixed(2)}</td>
                      <td className="px-2 py-2 text-right text-muted-foreground">
                        ${Number(t.fee).toFixed(3)}
                      </td>
                      <td
                        className={cn(
                          "px-3 py-2 text-right font-semibold",
                          pnl > 0
                            ? "text-emerald-400"
                            : pnl < 0
                              ? "text-rose-400"
                              : "text-muted-foreground",
                        )}
                      >
                        {pnl !== 0 ? `${pnl > 0 ? "+" : ""}$${pnl.toFixed(2)}` : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}
