import * as React from "react";
import { ArrowUpDown, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
  scrollLabel?: string;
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
    } else {
      if (sortDirection === "asc") {
        setSortDirection("desc");
      } else if (sortDirection === "desc") {
        setSortField(null);
        setSortDirection(null);
      } else {
        setSortDirection("asc");
      }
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

      const strA = String(aVal);
      const strB = String(bVal);
      return sortDirection === "asc"
        ? strA.localeCompare(strB)
        : strB.localeCompare(strA);
    });
  }, [data, sortField, sortDirection, columns]);

  const isTerminal = variant === "terminal";

  return (
    <div
      data-slot="trading-table-container"
      tabIndex={scrollLabel ? 0 : undefined}
      role={scrollLabel ? "region" : undefined}
      aria-label={scrollLabel}
      className={cn(
        "relative w-full overflow-auto scrollbar-thin",
        stickyHeader &&
          "overscroll-contain [scrollbar-gutter:stable] [&>[data-slot=table-container]]:overflow-visible",
        isTerminal ? "border border-border/30 bg-background" : "rounded-md border border-border/60 bg-card/60 backdrop-blur-md",
        containerClassName,
      )}
    >
      <Table className={cn("w-full border-collapse", className)}>
        <TableHeader
          className={cn(
            stickyHeader && "sticky top-0 z-10 backdrop-blur-md",
            isTerminal
              ? cn("border-b border-border/40 [&_tr]:border-b-0", stickyHeader ? "bg-card/95" : "bg-muted/30")
              : cn("border-b border-border/60", stickyHeader ? "bg-card/95" : "bg-muted/50"),
          )}
        >
          <TableRow className="hover:bg-transparent border-0">
            {columns.map((col) => {
              const isSorted = sortField === col.id;
              const alignClass =
                col.align === "right"
                  ? "text-right"
                  : col.align === "center"
                    ? "text-center"
                    : "text-left";

              return (
                <TableHead
                  key={col.id}
                  className={cn(
                    "select-none font-mono font-medium text-muted-foreground",
                    isTerminal ? "h-6 px-2 py-0 text-[10px]" : "h-7.5 px-2.5 py-1 text-[11px]",
                    col.sortable && "cursor-pointer hover:text-foreground transition-colors",
                    alignClass,
                    col.headerClassName,
                  )}
                  onClick={() => handleHeaderClick(col)}
                >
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
                    <span>
                      {typeof col.header === "function"
                        ? col.header({ isSorted, sortDirection: isSorted ? sortDirection : null })
                        : col.header}
                    </span>
                    {col.sortable && (
                      <span className="shrink-0 text-muted-foreground/60">
                        {isSorted && sortDirection === "asc" ? (
                          <ChevronUp className="size-3 text-primary" />
                        ) : isSorted && sortDirection === "desc" ? (
                          <ChevronDown className="size-3 text-primary" />
                        ) : (
                          <ArrowUpDown className="size-2.5 opacity-40 hover:opacity-100" />
                        )}
                      </span>
                    )}
                  </div>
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
                className={cn(
                  "text-center font-mono text-muted-foreground py-8",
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
                  {columns.map((col) => {
                    const alignClass =
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                          ? "text-center"
                          : "text-left";

                    return (
                      <TableCell
                        key={col.id}
                        className={cn(
                          "font-mono tabular-nums",
                          isTerminal ? "py-1 px-2 text-xs" : "py-1.5 px-2.5 text-xs",
                          alignClass,
                          col.className,
                        )}
                      >
                        {col.cell(row, index)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
