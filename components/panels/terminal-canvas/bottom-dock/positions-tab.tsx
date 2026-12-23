"use client";

import type { Mt5AccountSummary, Mt5Position } from "@/lib/mt5/types";
import type {
  ProprAccountSummary,
  ProprDailyMetrics,
  ProprOrder,
  ProprPosition,
} from "@/lib/propr/types";
import { OpenPositionsTable, type PositionsViewMode } from "@/components/mt5/open-positions-table";

export interface PositionsTabProps {
  positions: Mt5Position[];
  account?: Mt5AccountSummary;
  serverOffsetHours?: number;
  locale: "vi" | "en";
  searchTerm: string;
  viewMode: PositionsViewMode;
  proprAccountId?: string | null;
  proprPositions?: ProprPosition[];
  openOrders?: ProprOrder[];
  proprAccount?: ProprAccountSummary | null;
  proprDailyMetrics?: ProprDailyMetrics | null;
  onRefreshPropr?: () => void;
  onSelectSymbol: (symbol: string) => void;
  disableInnerScroll: boolean;
}

export function PositionsTab({
  positions,
  account,
  serverOffsetHours,
  locale,
  searchTerm,
  viewMode,
  proprAccountId,
  proprPositions,
  openOrders,
  proprAccount,
  proprDailyMetrics,
  onRefreshPropr,
  onSelectSymbol,
  disableInnerScroll,
}: PositionsTabProps) {
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <OpenPositionsTable
        positions={positions}
        account={account}
        serverOffsetHours={serverOffsetHours}
        locale={locale}
        searchTerm={searchTerm}
        viewMode={viewMode}
        hideToolbar
        variant="terminal"
        proprAccountId={proprAccountId}
        proprPositions={proprPositions}
        proprOpenOrders={openOrders}
        proprAccount={proprAccount}
        proprDailyMetrics={proprDailyMetrics}
        onRefreshPropr={onRefreshPropr}
        onSelectSymbol={onSelectSymbol}
        disableInnerScroll={disableInnerScroll}
      />
    </div>
  );
}
