"use client";

import { useEffect, useState } from "react";
import { RefreshCwIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { Tabs } from "@/components/panelui/tabs";
import { useExness } from "@/lib/exness/use-exness";
import { fmtExnessMoney, fmtExnessPrice, type ExnessDeal, type ExnessOrder, type ExnessPosition } from "@/lib/exness/types";
import { cn } from "@/lib/utils";
import { exnessPnl, numOr } from "./exness-calc";

function posSide(pos: ExnessPosition & { raw?: { direction?: string } }): "buy" | "sell" {
  const s = (pos.side || pos.raw?.direction || "").toLowerCase();
  return s === "buy" ? "buy" : "sell";
}

export function ExnessPositionsDock({ isVi }: { isVi: boolean }) {
  const exn = useExness();
  const positions = exn?.snapshot?.positions ?? [];
  const pending = exn?.snapshot?.orders ?? [];
  const [closingId, setClosingId] = useState<string | null>(null);

  const closePos = async (id: string) => {
    setClosingId(id);
    await exn?.sendOrder({ action: "close_position", position_id: id });
    setClosingId(null);
  };

  const cancelOrd = async (id: string) => {
    setClosingId(id);
    await exn?.sendOrder({ action: "cancel_order", order_id: id });
    setClosingId(null);
  };

  return (
    <div className="flex flex-col gap-3 p-3 text-micro">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-caption">
          {isVi ? `Vị thế mở (${positions.length})` : `Open positions (${positions.length})`}
        </span>
        <div className="flex items-center gap-1.5">
          {positions.length > 0 ? (
            <Button
              size="xs"
              variant="outline"
              disabled={exn?.pending}
              onClick={() => exn?.sendOrder({ action: "close_all" })}
            >
              {isVi ? "Đóng tất cả" : "Close all"}
            </Button>
          ) : null}
          {pending.length > 0 ? (
            <Button
              size="xs"
              variant="ghost"
              disabled={exn?.pending}
              onClick={() => exn?.sendOrder({ action: "cancel_all" })}
            >
              {isVi ? "Hủy lệnh chờ" : "Cancel pending"}
            </Button>
          ) : null}
        </div>
      </div>

      {positions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/70 p-3 text-muted-foreground">
          {isVi ? "Chưa có vị thế mở trên Exness." : "No open positions on Exness."}
        </div>
      ) : (
        <div className="grid gap-1.5">
          {positions.map((pos) => {
            const side = posSide(pos as ExnessPosition & { raw?: { direction?: string } });
            const inst = pos.instrument.toUpperCase();
            const posTick = exn?.liveTicks?.[inst] ?? exn?.snapshot?.ticks?.[inst] ?? null;
            const posCond =
              exn?.snapshot?.positionConditions?.[inst] ??
              (exn?.snapshot?.conditions?.instrument?.toUpperCase() === inst
                ? exn.snapshot.conditions
                : undefined);
            const markPrice = posTick
              ? side === "buy"
                ? posTick.bid
                : posTick.ask
              : null;
            const liveProfit =
              pos.profit != null && pos.profit !== ""
                ? numOr(pos.profit, NaN)
                : markPrice != null && posCond
                  ? exnessPnl(
                      posCond,
                      numOr(pos.openPrice, 0),
                      markPrice,
                      numOr(pos.volume, 0),
                      side,
                      exn?.snapshot?.account?.currency || "USD",
                      exn?.liveTicks,
                    )
                  : null;
            const digits = posCond?.pointDigits ?? exn?.snapshot?.conditions?.pointDigits ?? 2;
            const currency = exn?.snapshot?.account?.currency || "USD";
            return (
              <div
                key={pos.positionId}
                className={cn(
                  "rounded-lg px-2.5 py-2 flex flex-wrap items-center justify-between gap-2",
                  FROSTED_PANEL_SUBCARD,
                )}
              >
                <div className="flex items-center gap-2 font-mono">
                  <Badge variant={side === "buy" ? "success" : "destructive"} size="sm">
                    {side.toUpperCase()}
                  </Badge>
                  <span className="font-semibold">{pos.instrument}</span>
                  <span>{pos.volume} lot</span>
                  <span className="text-muted-foreground">@ {pos.openPrice}</span>
                  {markPrice != null ? (
                    <span className="text-muted-foreground">→ {fmtExnessPrice(markPrice, digits)}</span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2 font-mono">
                  {pos.stopLossPrice ? <span>SL {pos.stopLossPrice}</span> : null}
                  {pos.takeProfitPrice ? <span>TP {pos.takeProfitPrice}</span> : null}
                  {liveProfit != null && Number.isFinite(liveProfit) ? (
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        liveProfit >= 0 ? "text-bull" : "text-bear",
                      )}
                    >
                      {liveProfit > 0 ? "+" : ""}
                      {fmtExnessMoney(liveProfit, currency)}
                    </span>
                  ) : null}
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={closingId === pos.positionId}
                    onClick={() => closePos(pos.positionId)}
                  >
                    {isVi ? "Đóng" : "Close"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pending.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span className="font-semibold text-caption">
            {isVi ? `Lệnh chờ (${pending.length})` : `Pending orders (${pending.length})`}
          </span>
          {pending.map((ord) => (
            <div
              key={ord.orderId}
              className={cn(
                "rounded-lg px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono",
                FROSTED_PANEL_SUBCARD,
              )}
            >
              <div className="flex items-center gap-2">
                <Badge variant="info" size="sm">{ord.orderType || ord.side}</Badge>
                <span className="font-semibold">{ord.instrument}</span>
                <span>{ord.volume} lot</span>
                {ord.price ? <span className="text-muted-foreground">@ {ord.price}</span> : null}
              </div>
              <Button
                size="xs"
                variant="outline"
                disabled={closingId === ord.orderId}
                onClick={() => cancelOrd(ord.orderId)}
              >
                {isVi ? "Hủy" : "Cancel"}
              </Button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ExnessOrdersDock({ isVi }: { isVi: boolean }) {
  const exn = useExness();
  const orders = exn?.snapshot?.orders ?? [];
  const [busyId, setBusyId] = useState<string | null>(null);

  const cancelOrd = async (id: string) => {
    setBusyId(id);
    await exn?.sendOrder({ action: "cancel_order", order_id: id });
    setBusyId(null);
  };

  return (
    <div className="flex flex-col gap-2.5 p-3 text-micro">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-caption">
          {isVi ? `Lệnh chờ Exness (${orders.length})` : `Exness pending orders (${orders.length})`}
        </span>
        {orders.length > 1 ? (
          <Button
            size="xs"
            variant="outline"
            disabled={exn?.pending}
            onClick={() => exn?.sendOrder({ action: "cancel_all" })}
          >
            {isVi ? "Hủy tất cả" : "Cancel all"}
          </Button>
        ) : null}
      </div>

      {!exn?.configured ? (
        <div className="rounded-lg border border-dashed border-border/70 p-3 text-muted-foreground">
          {isVi ? "Kết nối Exness Trader API để quản lý lệnh chờ." : "Connect Exness Trader API to manage pending orders."}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/70 p-3 text-muted-foreground">
          {isVi ? "Không có lệnh chờ nào trên Exness." : "No pending orders on Exness."}
        </div>
      ) : (
        <div className="grid gap-1.5">
          {orders.map((ord) => (
            <div
              key={ord.orderId}
              className={cn(
                "rounded-lg px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono",
                FROSTED_PANEL_SUBCARD,
              )}
            >
              <div className="flex items-center gap-2">
                <Badge variant={(ord.side || "").toLowerCase() === "buy" ? "success" : "destructive"} size="sm">
                  {(ord.orderType || ord.side).toUpperCase()}
                </Badge>
                <span className="font-semibold">{ord.instrument}</span>
                <span>{ord.volume} lot</span>
                {ord.price ? <span className="text-muted-foreground">@ {ord.price}</span> : null}
                {ord.stopLossPrice ? <span>SL {ord.stopLossPrice}</span> : null}
                {ord.takeProfitPrice ? <span>TP {ord.takeProfitPrice}</span> : null}
              </div>
              <Button
                size="xs"
                variant="outline"
                disabled={busyId === ord.orderId}
                onClick={() => cancelOrd(ord.orderId)}
              >
                {isVi ? "Hủy" : "Cancel"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ExnessHistoryDock({ isVi }: { isVi: boolean }) {
  const [kind, setKind] = useState<"deals" | "orders">("deals");
  const [deals, setDeals] = useState<ExnessDeal[]>([]);
  const [orders, setOrders] = useState<ExnessOrder[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async (targetKind: "deals" | "orders", cursor?: string | null) => {
    setLoading(true);
    setErr(null);
    try {
      const qs = new URLSearchParams({ kind: targetKind, limit: "50" });
      if (cursor) qs.set("cursor", cursor);
      const res = await fetch(`/api/exness/history?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data?.error || data?.message || `HTTP ${res.status}`);
        return;
      }
      if (targetKind === "deals") {
        setDeals((prev) => (cursor ? [...prev, ...(data.items ?? [])] : (data.items ?? [])));
      } else {
        setOrders((prev) => (cursor ? [...prev, ...(data.items ?? [])] : (data.items ?? [])));
      }
      setNextCursor(data.nextCursor ?? null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(kind, null);
  }, [kind]);

  return (
    <div className="flex flex-col gap-2.5 p-3 text-micro">
      <div className="flex items-center justify-between gap-2">
        <Tabs value={kind} onValueChange={(v) => setKind(v as "deals" | "orders")}>
          <Tabs.List>
            <Tabs.Trigger value="deals">{isVi ? "Khớp lệnh (Deals)" : "Deals"}</Tabs.Trigger>
            <Tabs.Trigger value="orders">{isVi ? "Lịch sử lệnh" : "Orders"}</Tabs.Trigger>
          </Tabs.List>
        </Tabs>
        <Button size="icon-xs" variant="ghost" onClick={() => void load(kind, null)} disabled={loading}>
          <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} />
        </Button>
      </div>

      {err ? <div className="text-bear">{err}</div> : null}

      {kind === "deals" ? (
        deals.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/70 p-3 text-muted-foreground">
            {isVi ? "Chưa có lịch sử deals." : "No deal history returned."}
          </div>
        ) : (
          <div className="grid gap-1">
            {deals.map((d) => (
              <div key={d.dealId} className={cn("rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 font-mono", FROSTED_PANEL_SUBCARD)}>
                <span>#{d.dealId} · {d.instrument || d.dealType} {d.side || ""} {d.volume || ""}</span>
                <span className="tabular-nums">{d.profit ?? d.price ?? "—"}</span>
              </div>
            ))}
          </div>
        )
      ) : orders.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/70 p-3 text-muted-foreground">
          {isVi ? "Chưa có lịch sử lệnh." : "No order history returned."}
        </div>
      ) : (
        <div className="grid gap-1">
          {orders.map((o) => (
            <div key={o.orderId} className={cn("rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 font-mono", FROSTED_PANEL_SUBCARD)}>
              <span>#{o.orderId} · {o.instrument} {o.side} {o.orderType} {o.volume}</span>
              <span className="text-muted-foreground">{o.status}</span>
            </div>
          ))}
        </div>
      )}

      {nextCursor ? (
        <Button size="xs" variant="outline" disabled={loading} onClick={() => void load(kind, nextCursor)}>
          {isVi ? "Tải thêm" : "Load more"}
        </Button>
      ) : null}
    </div>
  );
}
