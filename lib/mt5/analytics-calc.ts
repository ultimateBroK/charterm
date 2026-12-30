import type { Mt5AccountSummary } from "./types";
import { calculateTradeOverview, type TradingOverviewData } from "@charterm/analytics";
import { DEFAULT_MOCK_OVERVIEW, EMPTY_OVERVIEW } from "./analytics-mock";

import {
  type Mt5HistoryTradeWithAliases, type Mt5PositionWithAliases,
  netTradePnl as tradePnl, DEFAULT_BASE_PAIRS, commissionOf, overviewBalance, parseTradeTimeMs, round2, swapOf,
} from "./overview-input";
import { tryNativeTradingOverview } from "./overview-native";

/**
 * Calculates complete trading overview analytics from raw MT5 history and positions.
 */
export function calculateTradingOverview(
  history: Mt5HistoryTradeWithAliases[],
  positions: Mt5PositionWithAliases[],
  account: Mt5AccountSummary,
  serverOffsetHours = 3,
  isMock?: boolean
): TradingOverviewData {
  const trades = (history ?? []).slice();

  const isDemoMock =
    isMock !== undefined
      ? isMock
      : account.login === 88492015 || account.name === "Prop Firm Demo Account";

  if (trades.length === 0) {
    if (isDemoMock) {
      return DEFAULT_MOCK_OVERVIEW;
    }
    return {
      ...EMPTY_OVERVIEW,
      tradingActivity: {
        ...EMPTY_OVERVIEW.tradingActivity,
        openTrades: (positions || []).length,
      },
    };
  }

  const nativeOverview = tryNativeTradingOverview(trades, positions, account, serverOffsetHours);
  if (nativeOverview) {
    return nativeOverview;
  }

  const closed = trades.filter(t => t.closeTime).map(t => ({
    ...t,
    openTime: parseTradeTimeMs(t.openTime, serverOffsetHours),
    closeTime: parseTradeTimeMs(t.closeTime, serverOffsetHours),
    netPnl: tradePnl(t),
    swap: swapOf(t),
    commission: commissionOf(t),
  }));
  const openCommission = (positions ?? []).reduce((sum, p) => sum + commissionOf(p), 0);
  const openSwap = (positions ?? []).reduce((sum, p) => sum + swapOf(p), 0);
  const overview = calculateTradeOverview(closed, {
    baseBalance: overviewBalance(account), serverOffsetHours, basePairs: DEFAULT_BASE_PAIRS,
    openTrades: positions?.length ?? 0, openCommission, openSwap,
  });
  return overview ?? (isDemoMock ? DEFAULT_MOCK_OVERVIEW : {
    ...EMPTY_OVERVIEW,
    tradingActivity: { ...EMPTY_OVERVIEW.tradingActivity, openTrades: positions?.length ?? 0 },
    costsAndFees: { totalCommissions: round2(openCommission), totalSwap: round2(openSwap) },
  });
}
