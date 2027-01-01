"use client";

import { useMemo, useState } from "react";
import { ListOrderedIcon, Trash2Icon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { DockViewTransition } from "@/components/panels/terminal-canvas/dock-view-transition";
import { useDeckStepScroll } from "@/components/panels/terminal-canvas/bottom-dock/use-deck-step-scroll";
import { DirectionBadge, VolumeDisplay } from "@/components/trading/trading-atoms";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import { useExness } from "@/lib/exness/use-exness";
import type { Mt5PendingOrder } from "@/lib/mt5/types";
import { formatToLocalDateTime } from "@/lib/telegram/formatters";
import { cn } from "@/lib/utils";
import { adaptExnessPendingOrders } from "./exness-dock-adapters";
import { EditExnessOrderDialog } from "./exness-edit-order-dialog";

function formatOrderTypeLabel(orderType: Mt5PendingOrder["orderType"], isVi: boolean): string {
  if (orderType === "stop_limit") return "Stop Limit";
  if (orderType === "stop_market") return isVi ? "Lệnh Stop" : "Stop Order";
  return isVi ? "Lệnh Limit" : "Limit Order";
}

export function ExnessOrdersDock({
  isVi,
  deck = true,
  searchTerm = "",
  onSelectSymbol,
}: {
  isVi: boolean;
  deck?: boolean;
  searchTerm?: string;
  onSelectSymbol?: (symbol: string) => void;
}) {
  const exn = useExness();
  const [busyId, setBusyId] = useState<string | null>(null);

  const orders = useMemo(() => {
    const all = adaptExnessPendingOrders(exn?.snapshot?.orders);
    const term = searchTerm.trim().toLowerCase();
    if (!term) return all;
    return all.filter(
      (o) =>
        o.symbol.toLowerCase().includes(term) ||
        o.id.toLowerCase().includes(term) ||
        o.orderType.toLowerCase().includes(term) ||
        o.side.toLowerCase().includes(term),
    );
  }, [exn?.snapshot?.orders, searchTerm]);
  const {
    scrollRef: deckScrollRef,
    isMulti: hasMultipleDeckOrders,
    onKeyDown: handleDeckKeyDown,
  } = useDeckStepScroll({
    enabled: deck,
    itemSelector: "article",
    itemCount: orders.length,
  });

  const cancelOrd = async (id: string) => {
    setBusyId(id);
    await exn?.sendOrder({ action: "cancel_order", order_id: id });
    setBusyId(null);
  };

  const columns = useMemo<ColumnDef<Mt5PendingOrder>[]>(
    () => [
      {
        id: "symbol",
        header: isVi ? "Mã" : "Symbol",
        accessorKey: "symbol",
        sortable: true,
        cell: (row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectSymbol?.(row.symbol);
            }}
            className="font-mono font-semibold text-foreground hover:text-primary transition-colors cursor-pointer"
          >
            {row.symbol}
          </button>
        ),
      },
      {
        id: "side",
        header: isVi ? "Chiều" : "Side",
        accessorKey: "side",
        sortable: true,
        cell: (row) => <DirectionBadge type={row.side} size="xs" />,
      },
      {
        id: "type",
        header: isVi ? "Loại" : "Type",
        accessorKey: "orderType",
        sortable: true,
        cell: (row) => (
          <Badge variant="info" size="sm">
            {formatOrderTypeLabel(row.orderType, isVi)}
          </Badge>
        ),
      },
      {
        id: "volume",
        header: isVi ? "Khối lượng" : "Volume",
        accessorKey: "volume",
        align: "right",
        sortable: true,
        cell: (row) => <VolumeDisplay volume={row.volume} unit="Lot" size="xs" />,
      },
      {
        id: "price",
        header: isVi ? "Giá đặt" : "Price",
        accessorKey: "price",
        align: "right",
        sortable: true,
        cell: (row) => <span className="font-mono tabular-nums">{row.price}</span>,
      },
      {
        id: "sltp",
        header: "Stop loss / Take profit",
        align: "right",
        cell: (row) => (
          <span className="font-mono tabular-nums text-muted-foreground">
            {row.sl ? row.sl : "—"} / {row.tp ? row.tp : "—"}
          </span>
        ),
      },
      {
        id: "createdAt",
        header: isVi ? "Thời gian" : "Time",
        accessorKey: "createdAt",
        cell: (row) => (
          <span className="font-mono tabular-nums text-muted-foreground">
            {row.createdAt ? formatToLocalDateTime(row.createdAt) : "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        align: "right",
        compactLayout: "actions",
        cell: (row) => (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <EditExnessOrderDialog order={row} isVi={isVi} />
            <Button
              size="xs"
              variant="outline"
              disabled={busyId === row.id || exn?.pending}
              onClick={(e) => {
                e.stopPropagation();
                void cancelOrd(row.id);
              }}
              aria-label={isVi ? `Huỷ lệnh ${row.symbol}` : `Cancel order ${row.symbol}`}
            >
              <Trash2Icon className="size-3" />
              <span>{isVi ? "Huỷ" : "Cancel"}</span>
            </Button>
          </div>
        ),
      },
    ],
    [busyId, exn?.pending, isVi, onSelectSymbol],
  );

  const renderEmpty = (text: string) => (
    <div className="flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-contain scrollbar-thin px-4 py-2.5 text-center">
      <div className="m-auto flex flex-col items-center gap-1.5 max-w-md shrink-0">
        <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75 shrink-0">
          <ListOrderedIcon className="size-3.5" />
        </div>
        <p className="text-xs font-semibold text-foreground/90 leading-tight">
          {text}
        </p>
      </div>
    </div>
  );

  if (!exn?.configured) {
    return (
      <div data-slot="open-orders-table" className="flex flex-1 min-h-0 flex-col overflow-hidden">
        {renderEmpty(
          isVi
            ? "Kết nối Broker API để quản lý lệnh chờ"
            : "Connect Broker API to manage pending orders",
        )}
      </div>
    );
  }

  return (
    <div
      data-slot="open-orders-table"
      data-view-mode={deck ? "deck" : "table"}
      className="flex flex-1 min-h-0 h-full flex-col overflow-hidden"
    >
      {exn.error && (
        <div className="shrink-0 px-2.5 pt-2">
          <Alert tone="warning" variant="plain">
            <Alert.Icon />
            <Alert.Description className="text-caption break-words">
              {exn.error}
            </Alert.Description>
          </Alert>
        </div>
      )}
      <DockViewTransition viewKey={deck ? "deck" : "table"}>
        {deck ? (
          <div
            data-slot="orders-execution-deck"
            className="flex flex-1 min-h-0 flex-col overflow-hidden"
          >
            {orders.length === 0 ? (
              renderEmpty(isVi ? "Không có lệnh chờ" : "No pending orders")
            ) : (
              <div
                ref={deckScrollRef}
                role="region"
                aria-label={isVi ? "Lệnh chờ đang mở" : "Open orders"}
                tabIndex={hasMultipleDeckOrders ? 0 : -1}
                onKeyDown={handleDeckKeyDown}
                className={cn(
                  "flex-1 min-h-0 overscroll-contain p-1.5",
                  hasMultipleDeckOrders
                    ? "overflow-y-auto snap-y snap-mandatory scroll-pt-1.5 scrollbar-thin sm:[scrollbar-gutter:stable]"
                    : "overflow-y-hidden",
                )}
              >
                <div data-dock-measure="true" className="flex flex-col gap-1.5">
                  {orders.map((row) => (
                    <article
                      key={row.id}
                      onClick={onSelectSymbol ? () => onSelectSymbol(row.symbol) : undefined}
                      className={cn(
                        "flex flex-col h-[var(--dock-card-h,auto)] shrink-0 snap-start snap-always overflow-hidden rounded-xl border border-border/70 bg-card/85 transition-[background-color,border-color] duration-150",
                        onSelectSymbol && "cursor-pointer hover:border-border-strong hover:bg-card",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/60 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-sm font-bold text-foreground truncate">
                            {row.symbol}
                          </span>
                          <DirectionBadge type={row.side} size="xs" />
                          <Badge variant="info" size="sm">
                            {formatOrderTypeLabel(row.orderType, isVi)}
                          </Badge>
                          <VolumeDisplay volume={row.volume} unit="Lot" size="xs" />
                        </div>
                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <EditExnessOrderDialog order={row} isVi={isVi} compact />
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={busyId === row.id || exn.pending}
                            onClick={(e) => {
                              e.stopPropagation();
                              void cancelOrd(row.id);
                            }}
                            aria-label={isVi ? `Huỷ lệnh ${row.symbol}` : `Cancel order ${row.symbol}`}
                          >
                            <Trash2Icon className="size-3" />
                            <span>{isVi ? "Huỷ" : "Cancel"}</span>
                          </Button>
                        </div>
                      </div>
                      <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 content-center gap-x-4 gap-y-1.5 px-3 py-2.5 text-micro">
                        <div className="min-w-0">
                          <div className="text-muted-foreground">{isVi ? "Giá đặt" : "Price"}</div>
                          <div className="font-mono text-xs font-semibold tabular-nums text-foreground truncate">
                            {row.price}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-muted-foreground">{isVi ? "Cắt lỗ" : "Stop loss"}</div>
                          <div className="font-mono text-xs font-semibold tabular-nums text-foreground truncate">
                            {row.sl ? row.sl : "—"}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-muted-foreground">{isVi ? "Chốt lời" : "Take profit"}</div>
                          <div className="font-mono text-xs font-semibold tabular-nums text-foreground truncate">
                            {row.tp ? row.tp : "—"}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-muted-foreground">{isVi ? "Thời gian" : "Time"}</div>
                          <div className="font-mono text-xs tabular-nums text-muted-foreground truncate">
                            {row.createdAt ? formatToLocalDateTime(row.createdAt) : "—"}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <TradingTable<Mt5PendingOrder>
            data={orders}
            columns={columns}
            variant="terminal"
            rowKey={(row) => row.id}
            stickyHeader
            flushPadding
            maxHeight="100%"
            emptyText={isVi ? "Không có lệnh chờ" : "No pending orders"}
            containerClassName="flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
            compact={{
              fields: ["symbol", "price"],
              below: 640,
              isVi,
              summaryFields: ["side", "volume"],
            }}
          />
        )}
      </DockViewTransition>
    </div>
  );
}
