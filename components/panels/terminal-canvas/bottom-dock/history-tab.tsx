"use client";

import { lazy, Suspense } from "react";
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
          <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">
            {isVi ? "Đang tải lịch sử giao dịch..." : "Loading trade history..."}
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
