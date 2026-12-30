import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { buttonVariants } from "@/components/panelui/button";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { Menu } from "@/components/panelui/menu";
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

/**
 * Only virtualize tables above this row count so normal trading tables
 * (positions, orders, history) measure all rows together with zero column drift.
 */
export const TRADING_TABLE_VIRTUALIZE_THRESHOLD = 150;

/**
 * Monotonically preserves locked pixel column widths during virtual scrolling
 * so unmounting wider rows never shrinks and shifts neighboring columns.
 */
export function mergeLockedColumnWidths(
  prev: number[] | null,
  measured: number[],
): { next: number[]; changed: boolean } {
  if (measured.length === 0 || measured.some((w) => !Number.isFinite(w) || w <= 0)) {
    return { next: prev ?? [], changed: false };
  }
  const rounded = measured.map((w) => Math.ceil(w));
  if (!prev || prev.length !== rounded.length) {
    return { next: rounded, changed: true };
  }
  let changed = false;
  const next = prev.map((oldW, i) => {
    if (rounded[i] > oldW + 0.5) {
      changed = true;
      return rounded[i];
    }
    return oldW;
  });
  return { next: changed ? next : prev, changed };
}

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
  /** Optional layout hint when rendered in narrow compact accordion rows. */
  compactLayout?: "full" | "actions";
  /** Optional CSS width applied via `<colgroup>` so columns fill the frame cleanly. */
  width?: string;
}

export interface TradingTableRowMeta {
  phase?: "idle" | "entering" | "exiting";
  tone?: "buy" | "sell" | "pending";
  exitTone?: "profit" | "loss" | "neutral";
  delayMs?: number;
}

export interface TradingTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  variant?: "terminal" | "surface";
  rowKey: (row: T, index: number) => string;
  /** Optional animation metadata for live row enter/exit transitions. */
  getRowMeta?: (row: T, index: number) => TradingTableRowMeta | undefined;
  onRowClick?: (row: T) => void;
  emptyText?: string;
  emptyAction?: React.ReactNode;
  defaultSort?: { field: string; direction: "asc" | "desc" };
  className?: string;
  containerClassName?: string;
  stickyHeader?: boolean;
  maxHeight?: React.CSSProperties["maxHeight"];
  scrollLabel?: string;
  /** Tighten outer cell margins from 16px (`ps-4`/`pe-4`) to 12px (`ps-3`/`pe-3`) flush with Frame headers. */
  flushPadding?: boolean;
  /** CSS table-layout mode. Defaults to `"auto"`. */
  tableLayout?: "auto" | "fixed";
  /** Lead with the two key fields when the available panel is narrower than the table. */
  compact?: {
    fields: [string, string];
    below: number;
    isVi: boolean;
    /** Keep these fields and actions in the summary when the panel has room. */
    summaryFields?: string[];
    fitContent?: boolean;
  };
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
  getRowMeta,
  onRowClick,
  emptyText = "No records found",
  emptyAction,
  defaultSort,
  className,
  containerClassName,
  stickyHeader = false,
  maxHeight,
  scrollLabel,
  flushPadding = false,
  tableLayout = "auto",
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
  const [layout, setLayout] = React.useState<"table" | "summary" | "compact">("table");
  const narrow = layout !== "table";
  const breakpoint = compact?.below;
  const fitContent = compact?.fitContent;
  const requiredWidth = React.useRef(0);
  React.useLayoutEffect(() => {
    const node = tableRef.current;
    if (!node || !breakpoint || typeof ResizeObserver === "undefined") return;
    const scroller = scrollContainerRef.current;
    const table = scroller?.querySelector("table");
    const measure = () => {
      const available = node.clientWidth;
      if (!available) return;
      if (fitContent && scroller && table) {
        // Include the vertical scrollbar gutter. Remember the minimum while
        // compact rows are mounted so the two layouts don't oscillate.
        requiredWidth.current = scroller.scrollWidth > scroller.clientWidth + 1
          ? available + scroller.scrollWidth - scroller.clientWidth
          : 0;
      }
      const fits = available >= Math.max(breakpoint, fitContent ? requiredWidth.current : 0);
      setLayout(fits ? "table" : available >= 720 ? "summary" : "compact");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (fitContent && table) observer.observe(table);
    return () => observer.disconnect();
  }, [breakpoint, fitContent, narrow]);

  const first = narrow && compact && columns.find((col) => col.id === compact.fields[0]);
  const second = narrow && compact && columns.find((col) => col.id === compact.fields[1]);
  const showList = Boolean(first && second);
  const shouldVirtualize =
    !showList &&
    isPinned &&
    resolvedMaxHeight !== "none" &&
    sortedData.length > TRADING_TABLE_VIRTUALIZE_THRESHOLD;

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const tableHeaderRowRef = React.useRef<HTMLTableRowElement>(null);
  const tableBodyRef = React.useRef<HTMLTableSectionElement>(null);
  const [scrollTop, setScrollTop] = React.useState(0);
  const [viewportHeight, setViewportHeight] = React.useState(0);
  const [rowHeight, setRowHeight] = React.useState(isTerminal ? 29 : 34);
  const scrollRafRef = React.useRef<number | null>(null);
  const hasExplicitColWidths = columns.some((col) => Boolean(col.width));
  const columnKey = React.useMemo(() => columns.map((c) => c.id).join("|"), [columns]);
  const [lockedColWidths, setLockedColWidths] = React.useState<number[] | null>(null);
  const lockedContainerWidthRef = React.useRef<number>(0);

  // Reset locked virtual column widths only when column set or viewport width changes
  React.useEffect(() => {
    setLockedColWidths(null);
    lockedContainerWidthRef.current = 0;
  }, [columnKey, shouldVirtualize]);

  React.useEffect(() => {
    if (!shouldVirtualize) return;
    const container = scrollContainerRef.current;
    if (!container || typeof window === "undefined") return;

    const measureViewport = () => {
      const nextH = container.clientHeight;
      const nextW = container.clientWidth;
      if (nextH > 0) {
        setViewportHeight((prev) => (Math.abs(prev - nextH) > 4 ? nextH : prev));
      }
      if (nextW > 0 && Math.abs(nextW - lockedContainerWidthRef.current) > 2) {
        const hadPrev = lockedContainerWidthRef.current > 0;
        lockedContainerWidthRef.current = nextW;
        if (hadPrev) setLockedColWidths(null);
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
  const shouldAutoLockCols =
    isVirtualActive && !hasExplicitColWidths && tableLayout !== "fixed";

  // Lock natural measured widths into <colgroup> on virtualized tables so scrolling never shifts columns
  React.useLayoutEffect(() => {
    if (!shouldAutoLockCols || lockedColWidths !== null) return;
    const headerRow = tableHeaderRowRef.current;
    if (!headerRow || sortedData.length === 0) return;
    const cells = Array.from(headerRow.querySelectorAll<HTMLTableCellElement>(":scope > th"));
    if (cells.length !== columns.length) return;
    const measured = cells.map((cell) => cell.getBoundingClientRect().width);
    setLockedColWidths((prev) => {
      const { next, changed } = mergeLockedColumnWidths(prev, measured);
      return changed ? next : prev;
    });
  }, [shouldAutoLockCols, columns.length, sortedData.length, viewportHeight, lockedColWidths]);

  const effectiveTableFixed =
    tableLayout === "fixed" || (shouldAutoLockCols && lockedColWidths !== null && lockedColWidths.length === columns.length);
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
      data-flush={flushPadding ? "" : undefined}
      className={cn(
        "relative flex flex-col w-full min-h-0 overflow-hidden [contain:layout_style]",
        isTerminal
          ? "border border-border/40 bg-card"
          : "rounded-md border border-border/60 bg-card",
        containerClassName,
      )}
    >
      {compact && first && second ? (
        <CompactRows
          data={sortedData}
          columns={columns}
          rowKey={rowKey}
          getRowMeta={getRowMeta}
          summaryFields={layout === "summary" ? compact.summaryFields : undefined}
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
          sortedData.length === 0
            ? "shrink-0 overflow-x-auto scrollbar-none"
            : "flex-1 min-h-0 scrollbar-thin",
          isPinned && sortedData.length > 0 && "overscroll-contain [scrollbar-gutter:stable]",
        )}
        containerProps={{
          ref: scrollContainerRef,
          onScroll: shouldVirtualize ? handleContainerScroll : undefined,
          tabIndex: scrollLabel ? 0 : undefined,
          role: scrollLabel ? "region" : undefined,
          "aria-label": scrollLabel,
        }}
        className={cn(
          "tabular-nums",
          isPinned && "border-separate border-spacing-0",
          effectiveTableFixed && "table-fixed",
          className,
        )}
      >
        {(hasExplicitColWidths || (shouldAutoLockCols && lockedColWidths !== null && lockedColWidths.length === columns.length)) && (
          <colgroup>
            {columns.map((col, idx) => {
              const width = col.width ?? (lockedColWidths ? `${lockedColWidths[idx]}px` : undefined);
              return <col key={col.id} style={width ? { width } : undefined} />;
            })}
          </colgroup>
        )}
        <TableHeader
          className={cn(
            isPinned && "sticky top-0 z-30",
            isTerminal
              ? cn(
                  "border-b-0 [&_tr]:border-b-0 [&_tr]:shadow-[inset_0_-1px_0_var(--border)]",
                  isPinned ? "bg-card in-data-[sticky]:bg-card" : "bg-muted/60",
                )
              : cn("border-b border-border/60", isPinned ? "bg-card in-data-[sticky]:bg-card" : "bg-muted/50"),
          )}
        >
          <TableRow ref={tableHeaderRowRef} className="hover:bg-transparent border-0">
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
                    col.sortable
                      ? "p-0 in-data-[framed]:first:ps-0 in-data-[framed]:last:pe-0"
                      : isTerminal
                        ? cn("px-2 py-0", flushPadding ? "in-data-[framed]:first:ps-3 in-data-[framed]:last:pe-3" : "in-data-[framed]:first:ps-4 in-data-[framed]:last:pe-4")
                        : cn("px-2.5 py-1", flushPadding ? "in-data-[framed]:first:ps-3 in-data-[framed]:last:pe-3" : "in-data-[framed]:first:ps-4 in-data-[framed]:last:pe-4"),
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
                          ? cn("px-2 py-0.5", flushPadding ? "in-data-[framed]:[th:first-child>&]:ps-3 in-data-[framed]:[th:last-child>&]:pe-3" : "in-data-[framed]:[th:first-child>&]:ps-4 in-data-[framed]:[th:last-child>&]:pe-4")
                          : cn("px-2.5 py-1", flushPadding ? "in-data-[framed]:[th:first-child>&]:ps-3 in-data-[framed]:[th:last-child>&]:pe-3" : "in-data-[framed]:[th:first-child>&]:ps-4 in-data-[framed]:[th:last-child>&]:pe-4"),
                        col.align === "right"
                          ? "justify-end"
                          : col.align === "center"
                            ? "justify-center"
                            : "justify-start",
                      )}
                    >
                      <span>{headerContent}</span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "shrink-0 transition-colors",
                          isSorted && sortDirection
                            ? "text-foreground"
                            : "text-muted-foreground/80",
                        )}
                      >
                        {isSorted && sortDirection === "asc" ? (
                          <ChevronUp className="size-3" />
                        ) : isSorted && sortDirection === "desc" ? (
                          <ChevronDown className="size-3" />
                        ) : (
                          <ArrowUpDown className="size-3" />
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
          {sortedData.length === 0 ? null : (
            <>
              {topSpacerH > 0 && (
                <tr aria-hidden="true" data-virtual-spacer="top" className="border-0">
                  <td colSpan={columns.length} style={{ height: topSpacerH, padding: 0, border: 0 }} />
                </tr>
              )}
              {visibleRows.map((row, localIdx) => {
                const index = startIdx + localIdx;
                const key = rowKey(row, index);
                const meta = getRowMeta?.(row, index);
                const isExiting = meta?.phase === "exiting";
                const isClickable = Boolean(onRowClick) && !isExiting;
                const hasActionCol = columns.some(
                  (c) => c.id === "action" || c.id === "actions" || c.compactLayout === "actions",
                );
                const isInteractiveTarget = (target: EventTarget | null) =>
                  target instanceof Element &&
                  Boolean(
                    target.closest(
                      'button, a, input, select, textarea, [role="button"], [role="combobox"], [role="menuitem"]',
                    ),
                  );

                return (
                  <TableRow
                    key={key}
                    data-order-phase={meta?.phase && meta.phase !== "idle" ? meta.phase : undefined}
                    data-order-tone={meta?.phase === "entering" ? meta.tone : undefined}
                    data-order-exit-tone={meta?.phase === "exiting" ? meta.exitTone : undefined}
                    style={
                      meta?.phase && meta.phase !== "idle" && meta.delayMs
                        ? ({ "--ticket-delay": `${meta.delayMs}ms` } as React.CSSProperties)
                        : undefined
                    }
                    aria-hidden={isExiting || undefined}
                    inert={isExiting || undefined}
                    onClick={
                      isClickable
                        ? (e) => {
                            if (isInteractiveTarget(e.target)) return;
                            onRowClick?.(row);
                          }
                        : undefined
                    }
                    tabIndex={isClickable && !hasActionCol ? 0 : undefined}
                    role={isClickable && !hasActionCol ? "button" : undefined}
                    onKeyDown={
                      isClickable && !hasActionCol
                        ? (e) => {
                            if (isInteractiveTarget(e.target)) return;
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
                          isTerminal
                            ? cn("py-1.5 px-2 text-xs", flushPadding ? "in-data-[framed]:first:ps-3 in-data-[framed]:last:pe-3" : "in-data-[framed]:first:ps-4 in-data-[framed]:last:pe-4")
                            : cn("py-2 px-2.5 text-xs", flushPadding ? "in-data-[framed]:first:ps-3 in-data-[framed]:last:pe-3" : "in-data-[framed]:first:ps-4 in-data-[framed]:last:pe-4"),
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
      {!showList && sortedData.length === 0 && (
        <div
          role="status"
          className={cn(
            "flex flex-1 min-h-0 flex-col items-center justify-center gap-2 px-4 text-center font-sans text-muted-foreground",
            isTerminal ? "py-6 text-xs" : "py-8 text-sm",
          )}
        >
          <span className="max-w-[calc(100vw-3rem)] whitespace-normal">{emptyText}</span>
          {emptyAction && <div>{emptyAction}</div>}
        </div>
      )}
    </div>
  );
}

type CompactRowsProps<T> = Pick<TradingTableProps<T>,
  "data" | "columns" | "rowKey" | "getRowMeta" | "maxHeight" | "scrollLabel" | "emptyText" | "emptyAction"
> & {
  summaryFields?: string[];
  first: ColumnDef<T>;
  second: ColumnDef<T>;
  isVi: boolean;
  sortField: string | null;
  sortDirection: "asc" | "desc" | null;
  onSort: (field: string | null, direction: "asc" | "desc" | null) => void;
};

function CompactRows<T>({
  data, columns, first, second, summaryFields, rowKey, getRowMeta, maxHeight, scrollLabel, emptyText,
  emptyAction, isVi, sortField, sortDirection, onSort,
}: CompactRowsProps<T>) {
  const [limit, setLimit] = React.useState(50);
  const [openKeys, setOpenKeys] = React.useState<ReadonlySet<string>>(() => new Set());
  const summary = columns.filter((col) => summaryFields?.includes(col.id));
  const remaining = columns.filter((col) => col !== first && col !== second && !summary.includes(col));
  const gridCols = remaining.filter((col) => !col.compactLayout);
  const fullCols = remaining.filter((col) => col.compactLayout === "full");
  const actionCols = remaining.filter((col) => col.compactLayout === "actions");
  const inlineActions = summary.length > 0 && actionCols.length > 0;
  const sortable = columns.filter((col) => col.sortable && col.accessorKey);
  const title = (col: ColumnDef<T>) => typeof col.header === "function"
    ? col.header({ isSorted: col.id === sortField, sortDirection })
    : col.header;

  const toggleRow = (key: string) => {
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleHeaderSort = (col: ColumnDef<T>) => {
    if (!col.sortable || !col.accessorKey) return;
    if (sortField !== col.id) {
      onSort(col.id, col.align === "right" ? "desc" : "asc");
    } else if (sortDirection === "asc") {
      onSort(col.id, "desc");
    } else if (sortDirection === "desc") {
      onSort(null, null);
    } else {
      onSort(col.id, "asc");
    }
  };

  const activeSortCol = sortField ? sortable.find((col) => col.id === sortField) : undefined;
  const sortOutsideHeader = Boolean(
    activeSortCol && activeSortCol.id !== first.id && activeSortCol.id !== second.id,
  );

  const renderSortIcon = (col: ColumnDef<T>) => {
    if (!col.sortable || !col.accessorKey) return null;
    if (sortField === col.id && sortDirection === "asc") {
      return <ArrowUp aria-hidden="true" className="size-3 shrink-0" />;
    }
    if (sortField === col.id && sortDirection === "desc") {
      return <ArrowDown aria-hidden="true" className="size-3 shrink-0" />;
    }
    return <ArrowUpDown aria-hidden="true" className="size-2.5 shrink-0 text-muted-foreground/80" />;
  };

  const renderHeaderLabel = (col: ColumnDef<T>, align: "start" | "end") => {
    const label = title(col);
    const isSorted = sortField === col.id && Boolean(sortDirection);
    if (!col.sortable || !col.accessorKey) {
      return (
        <span className={cn("truncate text-micro font-medium text-muted-foreground", align === "end" && "text-right")}>
          {label}
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => toggleHeaderSort(col)}
        className={cn(
          "inline-flex min-w-0 items-center gap-1 rounded-md px-1 py-0.5 text-micro font-medium transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isSorted ? "text-foreground" : "text-muted-foreground",
          align === "end" && "justify-end",
        )}
      >
        <span className="truncate">{label}</span>
        {renderSortIcon(col)}
      </button>
    );
  };

  if (!data.length) return (
    <div
      role="status"
      className="flex flex-1 min-h-0 flex-col items-center justify-center gap-2 p-6 text-center text-xs text-muted-foreground"
    >
      <span>{emptyText}</span>
      {emptyAction}
    </div>
  );

  return (
    <div
      data-slot="compact-table"
      role={scrollLabel ? "region" : undefined}
      aria-label={scrollLabel}
      style={{ maxHeight }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-thin text-xs tabular-nums"
    >
      <div className="sticky top-0 z-10 flex h-8.5 items-center justify-between gap-2 border-b border-border/60 bg-card px-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2 ps-7">
          <div className="min-w-0 flex-1">{renderHeaderLabel(first, "start")}</div>
          {summary.map((col) => (
            <div key={col.id} className="min-w-0 flex-1">{renderHeaderLabel(col, "start")}</div>
          ))}
          {summary.length > 0 && <div className="flex flex-1 justify-end">{renderHeaderLabel(second, "end")}</div>}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!summary.length && renderHeaderLabel(second, "end")}
          {inlineActions && <span className="w-20 text-center text-micro text-muted-foreground">{title(actionCols[0])}</span>}

          {sortable.length > 0 && (
            <Menu>
              <Menu.Trigger
                data-slot="compact-sort-trigger"
                aria-label={isVi ? "Sắp xếp bảng" : "Sort table"}
                className={cn(
                  buttonVariants({ variant: "outline", size: "xs" }),
                  "h-6.5 gap-1 rounded-md px-1.5 text-micro font-medium shadow-none",
                  sortOutsideHeader
                    ? "border-primary/45 bg-primary/10 text-foreground hover:not-disabled:bg-primary/15"
                    : "border-border/60 bg-background text-muted-foreground hover:not-disabled:bg-accent hover:not-disabled:text-foreground",
                )}
              >
                {activeSortCol && sortDirection === "asc" ? (
                  <ArrowUp aria-hidden="true" className="size-3" />
                ) : activeSortCol && sortDirection === "desc" ? (
                  <ArrowDown aria-hidden="true" className="size-3" />
                ) : (
                  <ArrowUpDown aria-hidden="true" className="size-3" />
                )}
                {sortOutsideHeader && (
                  <span className="max-w-18 truncate">{title(activeSortCol!)}</span>
                )}
              </Menu.Trigger>

              <Menu.Content align="end" sideOffset={6} className="min-w-44">
                <Menu.Group>
                  <Menu.GroupLabel className="px-2 pb-0.5 pt-1 text-micro font-medium">
                    {isVi ? "Sắp xếp theo" : "Sort by"}
                  </Menu.GroupLabel>
                  {sortable.map((col) => {
                    const isSelected = sortField === col.id;
                    return (
                      <Menu.Item
                        key={col.id}
                        closeOnClick={false}
                        onClick={() => {
                          if (isSelected) {
                            onSort(col.id, sortDirection === "asc" ? "desc" : "asc");
                          } else {
                            onSort(col.id, col.align === "right" ? "desc" : "asc");
                          }
                        }}
                        className={cn(
                          "min-h-7 justify-between rounded-lg px-2 py-1 text-xs",
                          isSelected && "bg-accent/70 font-medium text-foreground",
                        )}
                      >
                        <span className="truncate">{title(col)}</span>
                        <span className="ms-3 inline-flex shrink-0 items-center gap-1 text-micro">
                          {isSelected ? (
                            <>
                              {sortDirection === "asc" ? (
                                <ArrowUp aria-hidden="true" className="size-3.5" />
                              ) : (
                                <ArrowDown aria-hidden="true" className="size-3.5" />
                              )}
                              <Check aria-hidden="true" className="size-3.5" />
                            </>
                          ) : null}
                        </span>
                      </Menu.Item>
                    );
                  })}
                </Menu.Group>

                {sortField && (
                  <>
                    <Menu.Separator />
                    <div className="grid grid-cols-2 gap-1 p-1">
                      <button
                        type="button"
                        onClick={() => onSort(sortField, "asc")}
                        className={cn(
                          "inline-flex h-7 items-center justify-center gap-1 rounded-md border text-micro font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          sortDirection === "asc"
                            ? "border-primary/40 bg-primary/10 text-foreground"
                            : "border-border/50 bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <ArrowUp aria-hidden="true" className="size-3" />
                        <span>{isVi ? "Tăng dần" : "Asc"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSort(sortField, "desc")}
                        className={cn(
                          "inline-flex h-7 items-center justify-center gap-1 rounded-md border text-micro font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          sortDirection === "desc"
                            ? "border-primary/40 bg-primary/10 text-foreground"
                            : "border-border/50 bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <ArrowDown aria-hidden="true" className="size-3" />
                        <span>{isVi ? "Giảm dần" : "Desc"}</span>
                      </button>
                    </div>
                    <Menu.Item
                      onClick={() => onSort(null, null)}
                      className="min-h-7.5 justify-center gap-1.5 rounded-lg px-2 py-1 text-micro text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw aria-hidden="true" className="size-3" />
                      <span>{isVi ? "Đặt lại mặc định" : "Reset sort"}</span>
                    </Menu.Item>
                  </>
                )}
              </Menu.Content>
            </Menu>
          )}
        </div>
      </div>

      <div className="divide-y divide-border/50">
        {data.slice(0, limit).map((row, index) => {
          const key = rowKey(row, index);
          const meta = getRowMeta?.(row, index);
          const isExiting = meta?.phase === "exiting";
          const isOpen = openKeys.has(key);
          const panelId = `compact-row-${key}`;
          return (
            <div
              key={key}
              data-slot="compact-row"
              data-open={isOpen ? "true" : "false"}
              data-order-phase={meta?.phase && meta.phase !== "idle" ? meta.phase : undefined}
              data-order-tone={meta?.phase === "entering" ? meta.tone : undefined}
              data-order-exit-tone={meta?.phase === "exiting" ? meta.exitTone : undefined}
              style={
                meta?.phase && meta.phase !== "idle" && meta.delayMs
                  ? ({ "--ticket-delay": `${meta.delayMs}ms` } as React.CSSProperties)
                  : undefined
              }
              aria-hidden={isExiting || undefined}
              inert={isExiting || undefined}
            >
              <div
                onClick={(event) => {
                  const target = event.target as HTMLElement | null;
                  if (target?.closest("button, a, input, select, textarea")) return;
                  toggleRow(key);
                }}
                className={cn(
                  "flex min-h-10.5 w-full cursor-pointer items-center gap-1.5 px-2.5 py-1.5 transition-colors hover:bg-muted/35",
                  isOpen && "bg-muted/20",
                )}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  aria-label={isOpen ? (isVi ? "Thu gọn chi tiết" : "Collapse row details") : (isVi ? "Mở rộng chi tiết" : "Expand row details")}
                  onClick={() => toggleRow(key)}
                  className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ToggleChevron
                    open={isOpen}
                    direction="right"
                    className="size-3.5"
                  />
                </button>
                <div className="flex min-w-0 flex-1 items-center justify-between gap-2 [overflow-wrap:anywhere] [&>div]:min-w-0 [&>div]:max-w-full">
                  <div className="min-w-0 flex-1 truncate">{first.cell(row, index)}</div>
                  {summary.map((col) => (
                    <div key={col.id} className="flex-1">{col.cell(row, index)}</div>
                  ))}
                  <div className={cn("shrink-0 text-right", summary.length > 0 && "flex-1")}>
                    {second.cell(row, index)}
                  </div>
                </div>
                {inlineActions && actionCols.map((col) => (
                  <div key={col.id} className="flex shrink-0">{col.cell(row, index)}</div>
                ))}
              </div>

              <CollapsibleContent open={isOpen} fast keepMountedAfterOpen>
                <div
                  id={panelId}
                  className="space-y-2 border-t border-border/40 bg-muted/15 px-3 py-2"
                >
                  {gridCols.length > 0 && (
                    <dl className={cn("grid grid-cols-2 gap-x-4 gap-y-1.5", summary.length > 0 && "grid-cols-4")}>
                      {gridCols.map((col) => (
                        <div key={col.id} className="min-w-0 flex flex-col gap-px">
                          <dt className="truncate text-micro font-medium leading-tight text-muted-foreground">
                            {title(col)}
                          </dt>
                          <dd className="min-w-0 max-w-full text-xs text-foreground [overflow-wrap:anywhere]">
                            {col.cell(row, index)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {fullCols.map((col) => (
                    <div
                      key={col.id}
                      className="flex flex-col gap-1 border-t border-border/40 pt-1.5"
                    >
                      <span className="text-micro font-medium leading-tight text-muted-foreground">
                        {title(col)}
                      </span>
                      <div className="min-w-0 w-full [&_[data-slot=trade-chronometer]]:flex-wrap [&>[data-slot=position-corridor]]:w-full [&>[data-slot=position-corridor]]:max-w-none [&_[data-slot=trade-chronometer]]:w-full [&_[data-slot=trade-chronometer]]:flex-row [&_[data-slot=trade-chronometer]]:items-center [&_[data-slot=trade-chronometer]]:justify-between [&_[data-slot=trade-chronometer]]:gap-2">
                        {col.cell(row, index)}
                      </div>
                    </div>
                  ))}

                  {!inlineActions && actionCols.map((col) => (
                    <div
                      key={col.id}
                      className="flex w-full items-center gap-2 border-t border-border/40 pt-2"
                    >
                      {col.cell(row, index)}
                    </div>
                  ))}
                </div>
              </CollapsibleContent>
            </div>
          );
        })}
      </div>

      {data.length > limit && (
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "w-full rounded-none border-t border-border/50 py-2.5 text-xs font-medium text-primary",
          )}
          onClick={() => setLimit(limit + 50)}
        >
          {isVi ? "Xem thêm" : "Show more"} ({data.length - limit})
        </button>
      )}
    </div>
  );
}
