export type Mt5Position = {
  ticket: number;
  symbol: string;
  type: "BUY" | "SELL";
  volume: number;
  openPrice: number;
  currentPrice: number;
  sl: number;
  tp: number;
  profit: number;
  swap: number;
  commission: number;
  openTime: string;
  comment?: string;
};

export type Mt5PendingOrder = {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  orderType: "limit" | "stop_limit" | "stop_market" | "take_profit_market" | "take_profit_limit";
  volume: number;
  filledVolume?: number;
  price: number;
  sl?: number;
  tp?: number;
  reduceOnly?: boolean;
  timeInForce?: string;
  status?: string;
  createdAt?: string;
  positionId?: string | null;
  orderGroupId?: string | null;
};

export type Mt5HistoryTrade = {
  ticket: number;
  symbol: string;
  type: "BUY" | "SELL";
  volume: number;
  openPrice: number;
  closePrice: number;
  sl?: number;
  tp?: number;
  profit: number;
  swap: number;
  commission: number;
  openTime?: string;
  closeTime: string;
  comment?: string;
};

export type Mt5AccountSummary = {
  login: number;
  name?: string;
  broker: string;
  server: string;
  currency: string;
  balance: number;
  equity: number;
  margin: number;
  freeMargin: number;
  marginLevel: number; // Percentage, e.g. 540.5
  floatingProfit: number;
  leverage: number;
  isLive: boolean;
  initialBalance?: number;
  totalRealizedProfit?: number;
  dailyStartingEquity?: number;
  lastUpdated: string;
};

export type TelegramNotificationConfig = {
  botToken: string;
  chatId: string;
  chatIds?: string[];
  activeChatIds?: string[];
  enabled: boolean;
  language: "en" | "vi";
  notifySymbols: "all" | string;
  notifyTradeOpening: boolean;
  notifyTradeClosing: boolean;
  notifyTpModifications: boolean;
  notifySlModifications: boolean;
  replyToThread: boolean;
  showTakeProfit: boolean;
  showStopLoss: boolean;
  showVolume: boolean;
  showTradeId: boolean;
  showComment: boolean;
  showAtPriceClose: boolean;
  showPartialClose: boolean;
  showProfitLossClose: boolean;
  showTestTelegramButton: boolean;
  showNetProfitLoss: boolean;
  showSendCurrentOpenPositions: boolean;
  showEmoji: boolean;
  showAccountSummaryOnClose: boolean;
  useLocalTimezone: boolean;
  showTotalAccountPnl: boolean;
  requireBothTpSlToNotify: boolean;
  editMessageOnSlTpChange: boolean;
  showPositionChart: boolean;
  marginWarningThresholdPercent: number;
  maxDailyDrawdownPercent: number;
};

export const DEFAULT_TELEGRAM_CONFIG: TelegramNotificationConfig = {
  botToken: "",
  chatId: "",
  chatIds: [""],
  enabled: false,
  language: "vi",
  notifySymbols: "all",
  notifyTradeOpening: true,
  notifyTradeClosing: true,
  notifyTpModifications: true,
  notifySlModifications: true,
  replyToThread: true,
  showTakeProfit: true,
  showStopLoss: true,
  showVolume: true,
  showTradeId: true,
  showComment: true,
  showAtPriceClose: true,
  showPartialClose: true,
  showProfitLossClose: true,
  showTestTelegramButton: true,
  showNetProfitLoss: true,
  showSendCurrentOpenPositions: true,
  showEmoji: true,
  showAccountSummaryOnClose: true,
  useLocalTimezone: true,
  showTotalAccountPnl: true,
  requireBothTpSlToNotify: true,
  editMessageOnSlTpChange: true,
  showPositionChart: true,
  marginWarningThresholdPercent: 200,
  maxDailyDrawdownPercent: 5.0,
};

export type Mt5WebhookPayload = {
  secretKey?: string;
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history?: Mt5HistoryTrade[];
};
