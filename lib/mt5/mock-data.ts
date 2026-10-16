import type {
  Mt5AccountSummary,
  Mt5Position,
  Mt5HistoryTrade,
} from "./types";

/**
 * Mock demo data for instant UI preview on the client side.
 */
export const MOCK_DEMO_ACCOUNT: Mt5AccountSummary = {
  login: 88492015,
  name: "Prop Firm Demo Account",
  broker: "FTMO / Exness Real Server",
  server: "FTMO-Demo",
  currency: "USD",
  balance: 100000.0,
  equity: 102450.8,
  margin: 1850.0,
  freeMargin: 100600.8,
  marginLevel: 553.78, // %
  floatingProfit: 2450.8,
  leverage: 100,
  isLive: false,
  initialBalance: 100000.0,
  dailyStartingEquity: 100000.0,
  lastUpdated: new Date().toISOString(),
};

export const MOCK_DEMO_POSITIONS: Mt5Position[] = [
  {
    ticket: 1049281,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 1.5,
    openPrice: 2412.5,
    currentPrice: 2428.8,
    sl: 2400.0,
    tp: 2450.0,
    profit: 2445.0,
    swap: -5.2,
    commission: -15.0,
    openTime: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
    comment: "Gold Scalp EA",
  },
  {
    ticket: 1049285,
    symbol: "EURUSD",
    type: "SELL",
    volume: 2.0,
    openPrice: 1.0890,
    currentPrice: 1.0880,
    sl: 1.0940,
    tp: 1.0820,
    profit: 200.0,
    swap: 2.1,
    commission: -14.0,
    openTime: new Date(Date.now() - 3600 * 1000 * 1).toISOString(),
    comment: "ICT FVG Sell",
  },
];

export const MOCK_DEMO_HISTORY: Mt5HistoryTrade[] = [
  {
    ticket: 1049102,
    symbol: "EURUSD",
    type: "SELL",
    volume: 0.5,
    openPrice: 1.0890,
    closePrice: 1.0897,
    profit: -35.64,
    swap: 0,
    commission: -5.0,
    openTime: "2026-10-15T14:10:00.000Z",
    closeTime: "2026-10-15T14:32:00.000Z",
    comment: "Session Scalp",
  },
];
