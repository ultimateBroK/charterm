import * as React from "react";
import { ArrowUpDown, ChevronDown, ChevronUp } from "lucide-react";
import { buttonVariants } from "@/components/panelui/button";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type TableAlign,
} from "@/components/panelui/table";

const TEXT_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export interface ColumnDef<T> {
  id: string;
  header:
    | React.ReactNode
    | ((context: {
        isSorted: boolean;
        sortDirection: "asc" | "desc" | null;
      }) => React.ReactNode);
  accessorKey?: keyof T;
  cell: (row: T, index: number) => React.ReactNode;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
}

export interface TradingTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  variant?: "terminal" | "surface";
  rowKey: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  emptyText?: string;
  emptyAction?: React.ReactNode;
  defaultSort?: { field: string; direction: "asc" | "desc" };
  className?: string;
  containerClassName?: string;
  stickyHeader?: boolean;
  maxHeight?: React.CSSProperties["maxHeight"];
  scrollLabel?: string;
  /** Lead with the two key fields when the available panel is narrower than the table. */
  compact?: { fields: [string, string]; below: number; isVi: boolean };
}

function toTableAlign(align?: "left" | "center" | "right"): TableAlign {
  if (align === "right") return "end";
  if (align === "center") return "center";
  return "start";
}

export function TradingTable<T>({
  data,
  columns,
  variant = "surface",
  rowKey,
  onRowClick,
  emptyText = "No records found",
  emptyAction,
  defaultSort,
  className,
  containerClassName,
  stickyHeader = false,
  maxHeight,
  scrollLabel,
  compact,
}: TradingTableProps<T>) {
  const [sortField, setSortField] = React.useState<string | null>(
    defaultSort?.field ?? null,
  );
  const [sortDirection, setSortDirection] = React.useState<"asc" | "desc" | null>(
    defaultSort?.direction ?? null,
  );

  const handleHeaderClick = (col: ColumnDef<T>) => {
    if (!col.sortable) return;

    if (sortField !== col.id) {
      setSortField(col.id);
      setSortDirection("asc");
    } else if (sortDirection === "asc") {
      setSortDirection("desc");
    } else if (sortDirection === "desc") {
      setSortField(null);
      setSortDirection(null);
    } else {
      setSortDirection("asc");
    }
  };

  const sortedData = React.useMemo(() => {
    if (!sortField || !sortDirection) return data;
    const col = columns.find((c) => c.id === sortField);
    if (!col || !col.accessorKey) return data;

    const key = col.accessorKey;
    return [...data].sort((a, b) => {
      const aVal = a[key];
      const bVal = b[key];

      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return sortDirection === "asc" ? -1 : 1;
      if (bVal == null) return sortDirection === "asc" ? 1 : -1;

      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }

      const cmp = TEXT_COLLATOR.compare(String(aVal), String(bVal));
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [data, sortField, sortDirection, columns]);

  const isTerminal = variant === "terminal";
  const resolvedMaxHeight = maxHeight ?? (stickyHeader ? "100%" : undefined);
  const isPinned = resolvedMaxHeight != null;
  const tableRef = React.useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = React.useState(false);
  const breakpoint = compact?.below;
  React.useEffect(() => {
    const node = tableRef.current;
    if (!node || !breakpoint || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      setNarrow(entry.contentRect.width < breakpoint);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [breakpoint]);

  const first = narrow && compact && columns.find((col) => col.id === compact.fields[0]);
  const second = narrow && compact && columns.find((col) => col.id === compact.fields[1]);
  const showList = Boolean(first && second);
  const shouldVirtualize = !showList && isPinned && resolvedMaxHeight !== "none" && sortedData.length > 30;

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const tableBodyRef = React.useRef<HTMLTableSectionElement>(null);
  const [scrollTop, setScrollTop] = React.useState(0);
  const [viewportHeight, setViewportHeight] = React.useState(0);
  const [rowHeight, setRowHeight] = React.useState(isTerminal ? 29 : 34);
  const scrollRafRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!shouldVirtualize) return;
    const container = scrollContainerRef.current;
    if (!container || typeof window === "undefined") return;

    const measureViewport = () => {
      const nextH = container.clientHeight;
      if (nextH > 0) {
        setViewportHeight((prev) => (Math.abs(prev - nextH) > 4 ? nextH : prev));
      }
    };
    measureViewport();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measureViewport);
      ro.observe(container);
    }
    return () => {
      ro?.disconnect();
      if (scrollRafRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, [shouldVirtualize]);

  React.useEffect(() => {
    if (!shouldVirtualize || viewportHeight <= 0) return;
    const firstRow = tableBodyRef.current?.querySelector<HTMLTableRowElement>(
      'tr:not([data-virtual-spacer])',
    );
    const measured = firstRow?.offsetHeight ?? 0;
    if (measured >= 20 && measured <= 80 && Math.abs(measured - rowHeight) > 1) {
      setRowHeight(measured);
    }
  }, [shouldVirtualize, viewportHeight, sortedData.length, rowHeight]);

  const handleContainerScroll = React.useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (!shouldVirtualize) return;
      const nextTop = e.currentTarget.scrollTop;
      if (typeof requestAnimationFrame === "undefined") {
        setScrollTop(nextTop);
        return;
      }
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        const el = scrollContainerRef.current;
        if (el) {
          setScrollTop(el.scrollTop);
        }
      });
    },
    [shouldVirtualize],
  );

  const isVirtualActive = shouldVirtualize && viewportHeight > 0;
  const maxStartIdx = isVirtualActive
    ? Math.max(0, sortedData.length - Math.ceil(viewportHeight / rowHeight) - 8)
    : 0;
  const startIdx = isVirtualActive
    ? Math.min(maxStartIdx, Math.max(0, Math.floor(scrollTop / rowHeight) - 6))
    : 0;
  const endIdx = isVirtualActive
    ? Math.min(sortedData.length, Math.ceil((scrollTop + viewportHeight) / rowHeight) + 8)
    : sortedData.length;
  const visibleRows = isVirtualActive
    ? sortedData.slice(startIdx, endIdx)
    : sortedData;
  const topSpacerH = isVirtualActive ? startIdx * rowHeight : 0;
  const bottomSpacerH = isVirtualActive
    ? Math.max(0, (sortedData.length - endIdx) * rowHeight)
    : 0;

  return (
    <div
      ref={tableRef}
      data-slot="trading-table-container"
      className={cn(
        "relative flex flex-col w-full min-h-0 overflow-hidden [contain:layout_style]",
        isTerminal
          ? "border border-border/30 bg-background"
          : "rounded-md border border-border/60 bg-card",
        containerClassName,
      )}
    >
      {compact && first && second ? (
        <CompactRows
          data={sortedData}
          columns={columns}
          rowKey={rowKey}
          first={first}
          second={second}
          isVi={compact.isVi}
          maxHeight={resolvedMaxHeight}
          scrollLabel={scrollLabel}
          emptyText={emptyText}
          emptyAction={emptyAction}
          sortField={sortField}
          sortDirection={sortDirection}
          onSort={(field, direction) => {
            setSortField(field);
            setSortDirection(direction);
          }}
        />
      ) : <Table
        density="compact"
        framed
        maxHeight={resolvedMaxHeight}
        containerClassName={cn(
          "flex-1 min-h-0 scrollbar-thin",
          isPinned && "overscroll-contain [scrollbar-gutter:stable]",
        )}
        containerProps={{
          ref: scrollContainerRef,
          onScroll: shouldVirtualize ? handleContainerScroll : undefined,
          tabIndex: scrollLabel ? 0 : undefined,
          role: scrollLabel ? "region" : undefined,
          "aria-label": scrollLabel,
        }}
        className={cn(isPinned && "border-separate border-spacing-0", className)}
      >
        <TableHeader
          className={cn(
            isPinned && "sticky top-0 z-30",
            isTerminal
              ? cn("border-b border-border/40 [&_tr]:border-b-0", isPinned ? "bg-background" : "bg-muted/30")
              : cn("border-b border-border/60", isPinned ? "bg-card" : "bg-muted/50"),
          )}
        >
          <TableRow className="hover:bg-transparent border-0">
            {columns.map((col) => {
              const isSorted = sortField === col.id;
              const panelAlign = toTableAlign(col.align);
              const headerContent =
                typeof col.header === "function"
                  ? col.header({ isSorted, sortDirection: isSorted ? sortDirection : null })
                  : col.header;

              return (
                <TableHead
                  key={col.id}
                  align={panelAlign}
                  aria-sort={
                    col.sortable && isSorted && sortDirection
                      ? sortDirection === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className={cn(
                    "select-none font-sans font-medium text-muted-foreground",
                    isTerminal ? "h-6 text-micro" : "h-7.5 text-micro",
                    col.sortable ? "p-0" : isTerminal ? "px-2 py-0" : "px-3 py-1",
                    col.headerClassName,
                  )}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => handleHeaderClick(col)}
                      className={cn(
                        buttonVariants({ variant: "ghost", size: "xs" }),
                        "h-auto w-full min-h-6 gap-1.5 rounded-none font-sans font-medium text-muted-foreground hover:not-disabled:bg-transparent hover:not-disabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
                        isTerminal
                          ? "px-2 py-0.5 in-data-[framed]:[th:first-child>&]:ps-4 in-data-[framed]:[th:last-child>&]:pe-4"
                          : "px-3 py-1 in-data-[framed]:[th:first-child>&]:ps-4 in-data-[framed]:[th:last-child>&]:pe-4",
                        col.align === "right"
                          ? "justify-end"
                          : col.align === "center"
                            ? "justify-center"
                            : "justify-start",
                      )}
                    >
                      <span>{headerContent}</span>
                      <span aria-hidden="true" className="shrink-0 text-muted-foreground/60">
                        {isSorted && sortDirection === "asc" ? (
                          <ChevronUp className="size-3 text-primary" />
                        ) : isSorted && sortDirection === "desc" ? (
                          <ChevronDown className="size-3 text-primary" />
                        ) : (
                          <ArrowUpDown className="size-2.5 opacity-40 hover:opacity-100" />
                        )}
                      </span>
                    </button>
                  ) : (
                    <div
                      className={cn(
                        "inline-flex items-center gap-1.5",
                        col.align === "right"
                          ? "justify-end w-full"
                          : col.align === "center"
                            ? "justify-center w-full"
                            : "justify-start",
                      )}
                    >
                      <span>{headerContent}</span>
                    </div>
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>

        <TableBody ref={tableBodyRef} className={cn(isPinned && "relative z-0")}>
          {sortedData.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={columns.length}
                align="center"
                className={cn(
                  "font-sans text-muted-foreground py-8 px-4",
                  isTerminal ? "text-xs py-6" : "text-sm",
                )}
              >
                <div className="sticky left-0 inline-flex flex-col items-center justify-center gap-2 max-w-[calc(100vw-3rem)] text-center whitespace-normal">
                  <span>{emptyText}</span>
                  {emptyAction && <div>{emptyAction}</div>}
                </div>
              </TableCell>
            </TableRow>
          ) : (
            <>
              {topSpacerH > 0 && (
                <tr aria-hidden="true" data-virtual-spacer="top" className="border-0">
                  <td colSpan={columns.length} style={{ height: topSpacerH, padding: 0, border: 0 }} />
                </tr>
              )}
              {visibleRows.map((row, localIdx) => {
                const index = startIdx + localIdx;
                const key = rowKey(row, index);
                const isClickable = Boolean(onRowClick);

                return (
                  <TableRow
                    key={key}
                    onClick={isClickable ? () => onRowClick?.(row) : undefined}
                    tabIndex={isClickable ? 0 : undefined}
                    role={isClickable ? "button" : undefined}
                    onKeyDown={
                      isClickable
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onRowClick?.(row);
                            }
                          }
                        : undefined
                    }
                    className={cn(
                      "transition-colors",
                      isTerminal
                        ? "border-b border-border/25 hover:bg-muted/40"
                        : "border-b border-border/40 hover:bg-muted/40",
                      isClickable &&
                        "cursor-pointer active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    )}
                  >
                    {columns.map((col) => (
                      <TableCell
                        key={col.id}
                        align={toTableAlign(col.align)}
                        className={cn(
                          col.align === "right" ? "font-mono tabular-nums" : "font-sans",
                          isTerminal ? "py-1 px-2 text-xs" : "py-1.5 px-2.5 text-xs",
                          col.className,
                        )}
                      >
                        {col.cell(row, index)}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
              {bottomSpacerH > 0 && (
                <tr aria-hidden="true" data-virtual-spacer="bottom" className="border-0">
                  <td colSpan={columns.length} style={{ height: bottomSpacerH, padding: 0, border: 0 }} />
                </tr>
              )}
            </>
          )}
        </TableBody>
      </Table>}
    </div>
  );
}

type CompactRowsProps<T> = Pick<TradingTableProps<T>,
  "data" | "columns" | "rowKey" | "maxHeight" | "scrollLabel" | "emptyText" | "emptyAction"
> & {
  first: ColumnDef<T>;
  second: ColumnDef<T>;
  isVi: boolean;
  sortField: string | null;
  sortDirection: "asc" | "desc" | null;
  onSort: (field: string | null, direction: "asc" | "desc" | null) => void;
};

function CompactRows<T>({
  data, columns, first, second, rowKey, maxHeight, scrollLabel, emptyText,
  emptyAction, isVi, sortField, sortDirection, onSort,
}: CompactRowsProps<T>) {
  const [limit, setLimit] = React.useState(50);
  const remaining = columns.filter((col) => col !== first && col !== second);
  const sortable = columns.filter((col) => col.sortable && col.accessorKey);
  const title = (col: ColumnDef<T>) => typeof col.header === "function"
    ? col.header({ isSorted: col.id === sortField, sortDirection })
    : col.header;

  if (!data.length) return (
    <div className="p-4 text-center text-xs text-muted-foreground">{emptyText}{emptyAction}</div>
  );

  return (
    <div role={scrollLabel ? "region" : undefined} aria-label={scrollLabel}
      style={{ maxHeight }} className="min-h-0 overflow-y-auto scrollbar-thin text-xs tabular-nums">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 bg-card px-2 py-1 text-micro text-muted-foreground">
        <span>{title(first)}</span>
        {sortable.length > 0 && (
          <select
            aria-label={isVi ? "Sắp xếp" : "Sort by"}
            className="h-8 min-w-0 max-w-full flex-1 rounded border border-border bg-background px-1 text-foreground"
            value={sortField ? `${sortField}:${sortDirection}` : ""}
            onChange={(event) => {
              const [field, direction] = event.target.value.split(":");
              onSort(field || null, field ? direction === "asc" ? "asc" : "desc" : null);
            }}
          >
            <option value="">{isVi ? "Sắp xếp" : "Sort by"}</option>
            {sortable.map((col) => (
              <React.Fragment key={col.id}>
                <option value={`${col.id}:asc`}>{title(col)} ↑</option>
                <option value={`${col.id}:desc`}>{title(col)} ↓</option>
              </React.Fragment>
            ))}
          </select>
        )}
        <span className="max-w-[45%] text-right">{title(second)}</span>
      </div>
      {data.slice(0, limit).map((row, index) => (
        <details key={rowKey(row, index)} className="group/row border-t border-border/60">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 p-2 hover:bg-muted/40 focus-visible:outline-primary focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
            <ChevronDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground group-open/row:rotate-180" />
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-1 [overflow-wrap:anywhere] [&>div]:min-w-0 [&>div]:max-w-full">
              {first.cell(row, index)}
              <div className="ml-auto text-right">{second.cell(row, index)}</div>
            </div>
          </summary>
          <dl className="space-y-2 bg-muted/20 px-3 py-2">
            {remaining.map((col) => (
              <div key={col.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <dt className="text-muted-foreground">{title(col)}</dt>
                <dd className="min-w-0 max-w-full [overflow-wrap:anywhere]">{col.cell(row, index)}</dd>
              </div>
            ))}
          </dl>
        </details>
      ))}
      {data.length > limit && (
        <button type="button" className="w-full py-3 text-primary" onClick={() => setLimit(limit + 50)}>
          {isVi ? "Xem thêm" : "Show more"} ({data.length - limit})
        </button>
      )}
    </div>
  );
}
