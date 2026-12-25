"use client";

import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";
import type { PositionsViewMode } from "@/components/mt5/open-positions-table";

const HistoryTradesTable = lazy(() =>
  import("@/components/mt5/history-trades-table").then((m) => ({
    default: m.HistoryTradesTable,
  })),
);

export interface HistoryTabProps {
  isVi: boolean;
  history: Mt5HistoryTrade[];
  account?: Mt5AccountSummary;
  serverOffsetHours?: number;
  searchTerm: string;
  outcomeFilter: "all" | "win" | "loss";
  viewMode: PositionsViewMode;
  onSelectSymbol: (symbol: string) => void;
}

export function HistoryTab({
  isVi,
  history,
  account,
  serverOffsetHours,
  searchTerm,
  outcomeFilter,
  viewMode,
  onSelectSymbol,
}: HistoryTabProps) {
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <Suspense
        fallback={
          <div
            role="status"
            aria-label={isVi ? "Đang tải lịch sử giao dịch" : "Loading trade history"}
            className="flex-1 min-h-0 overflow-hidden px-2 py-1.5 divide-y divide-border/40"
          >
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="grid grid-cols-5 items-center gap-3 px-2.5 py-2.5">
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="h-3.5 w-14" />
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-3.5 w-16 ml-auto" />
                <Skeleton className="h-3.5 w-14 ml-auto" />
              </div>
            ))}
          </div>
        }
      >
        <HistoryTradesTable
          history={history}
          account={account}
          serverOffsetHours={serverOffsetHours}
          searchTerm={searchTerm}
          outcomeFilter={outcomeFilter}
          viewMode={viewMode}
          hideToolbar
          variant="terminal"
          onSelectSymbol={onSelectSymbol}
        />
      </Suspense>
    </div>
  );
}
