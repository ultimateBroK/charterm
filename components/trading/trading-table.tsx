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

  return (
    <div
      data-slot="trading-table-container"
      className={cn(
        "relative flex flex-col w-full min-h-0 overflow-hidden",
        isTerminal
          ? "border border-border/30 bg-background"
          : "rounded-md border border-border/60 bg-card",
        containerClassName,
      )}
    >
      <Table
        density="compact"
        framed
        maxHeight={resolvedMaxHeight}
        containerClassName={cn(
          "flex-1 min-h-0 scrollbar-thin",
          isPinned && "overscroll-contain [scrollbar-gutter:stable]",
        )}
        containerProps={{
          tabIndex: scrollLabel ? 0 : undefined,
          role: scrollLabel ? "region" : undefined,
          "aria-label": scrollLabel,
        }}
        className={cn(className)}
      >
        <TableHeader
          className={cn(
            isPinned && "sticky top-0 z-10",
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
                    isTerminal ? "h-6 text-[11px]" : "h-7.5 text-[11px]",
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

        <TableBody>
          {sortedData.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={columns.length}
                align="center"
                className={cn(
                  "font-sans text-muted-foreground py-8",
                  isTerminal ? "text-xs py-6" : "text-sm",
                )}
              >
                <div className="flex flex-col items-center justify-center gap-2">
                  <span>{emptyText}</span>
                  {emptyAction && <div>{emptyAction}</div>}
                </div>
              </TableCell>
            </TableRow>
          ) : (
            sortedData.map((row, index) => {
              const key = rowKey(row, index);
              const isClickable = Boolean(onRowClick);

              return (
                <TableRow
                  key={key}
                  onClick={() => onRowClick?.(row)}
                  className={cn(
                    "transition-colors",
                    isTerminal
                      ? "border-b border-border/25 hover:bg-muted/30"
                      : "border-b border-border/40 hover:bg-muted/40",
                    isClickable && "cursor-pointer active:bg-muted/60",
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
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
