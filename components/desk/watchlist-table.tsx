"use client";

import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  useTable,
  tableFeatures,
  stockFeatures,
  createCoreRowModel,
  createSortedRowModel,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";

import type { DeskSnapshotRow } from "@/lib/desk";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/reui/data-grid/data-grid";
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table";
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header";
import { Badge } from "@/components/ui/badge";

import { MiniSparkline } from "./mini-sparkline";

function fmt(n: number, decimals: number) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: Math.min(decimals, 5),
    maximumFractionDigits: decimals,
  });
}

export function WatchlistTable({
  items,
  compact,
  className,
  highlightSymbol = DEFAULT_FOCUS_SYMBOL,
}: {
  items: DeskSnapshotRow[];
  compact?: boolean;
  className?: string;
  /** Soft highlight row (default XAUUSD) */
  highlightSymbol?: string;
}) {
  const { t } = useI18n();
  const [sorting, setSorting] = useState<SortingState>([]);

  const columns = useMemo<ColumnDef<typeof stockFeatures, DeskSnapshotRow, any>[]>(() => {
    return [
      {
        accessorKey: "symbol",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t.watchlist.colSymbol} />
        ),
        cell: ({ row }) => {
          const item = row.original;
          const focus = item.symbol === highlightSymbol;
          return (
            <Link
              to="/"
              search={{ symbol: item.symbol, tf: item.timeframe }}
              className="group flex flex-col justify-center py-1 touch-manipulation"
            >
              <span
                className={cn(
                  "text-[13px] font-semibold tracking-tight group-hover:text-bull transition-colors",
                  focus && "text-primary font-bold",
                )}
              >
                {item.symbol}
                {focus ? (
                  <Badge variant="soft" className="ml-1.5 px-1 py-0 text-[9px] font-bold uppercase">
                    {t.common.focus}
                  </Badge>
                ) : null}
              </span>
              <span className="text-[10px] text-muted-foreground font-medium">
                {item.label}
              </span>
            </Link>
          );
        },
      },
      {
        accessorKey: "last",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t.watchlist.colLast} />
        ),
        cell: ({ row }) => {
          const item = row.original;
          const dead = Boolean(item.error) || item.bars === 0;
          return (
            <span className="font-mono text-[12px] font-medium tabular-nums text-foreground/90 sm:text-[13px]">
              {dead ? "—" : fmt(item.last, item.decimals)}
            </span>
          );
        },
      },
      {
        accessorKey: "changePct",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={t.watchlist.colChg} />
        ),
        cell: ({ row }) => {
          const item = row.original;
          const dead = Boolean(item.error) || item.bars === 0;
          const up = item.changePct >= 0;
          if (dead) return <span className="font-mono text-[12px] text-muted-foreground">—</span>;
          return (
            <Badge
              variant={up ? "bull" : "bear"}
              dot
              className="font-mono text-[12px] font-semibold tabular-nums sm:text-[13px]"
            >
              {up ? "+" : ""}
              {item.changePct.toFixed(2)}%
            </Badge>
          );
        },
      },
      ...(!compact
        ? [
            {
              accessorKey: "trend",
              header: ({ column }: { column: any }) => (
                <DataGridColumnHeader column={column} title={t.watchlist.colTrend} />
              ),
              cell: ({ row }: { row: any }) => {
                const item = row.original;
                const dead = Boolean(item.error) || item.bars === 0;
                const trendText = (trend: string) => {
                  if (trend === "up") return t.trend.up;
                  if (trend === "down") return t.trend.down;
                  if (trend === "sideways") return t.trend.sideways;
                  return trend;
                };
                return (
                  <span className="text-[12px] capitalize text-muted-foreground font-medium">
                    {dead ? "—" : trendText(item.trend)}
                  </span>
                );
              },
            } as ColumnDef<typeof stockFeatures, DeskSnapshotRow, any>,
          ]
        : []),
      {
        id: "spark",
        header: () => (
          <span className="text-[11px] font-medium text-muted-foreground uppercase">
            {t.watchlist.colSpark}
          </span>
        ),
        cell: ({ row }) => {
          const item = row.original;
          const dead = Boolean(item.error) || item.bars === 0;
          const up = item.changePct >= 0;
          return (
            <MiniSparkline
              values={item.spark}
              positive={dead ? undefined : up}
            />
          );
        },
      },
    ];
  }, [compact, highlightSymbol, t]);

  const features = useMemo(
    () =>
      tableFeatures({
        ...stockFeatures,
        sortedRowModel: createSortedRowModel(),
        coreRowModel: createCoreRowModel(),
      }),
    [],
  );

  const table = useTable({
    features,
    data: items,
    columns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
  });

  return (
    <div className={cn("w-full rounded-xl border border-border/60 bg-card shadow-xs overflow-hidden", className)}>
      <DataGrid table={table} recordCount={items.length}>
        <DataGridContainer border={false}>
          <DataGridTable />
        </DataGridContainer>
      </DataGrid>
    </div>
  );
}
