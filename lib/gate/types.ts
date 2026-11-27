export type DisplayCurrency = "USDT" | "BTC" | "VND";

export type GateEquityRange = "24h" | "7d" | "30d" | "all";

export type GateModuleState =
  | "ok"
  | "no_permission"
  | "not_activated"
  | "rate_limited"
  | "error";

export type GateModuleStatus = {
  key: string;
  label: string;
  state: GateModuleState;
  statusCode?: number;
  errorLabel?: string;
  message?: string;
};

export type GateCredentials = {
  apiKey: string;
  apiSecret: string;
  updatedAt?: string;
};

export type GateConfigStatus = {
  configured: boolean;
  source: "file" | "env" | "none";
  apiKeyPreview: string | null;
  hasSecret: boolean;
  updatedAt: string | null;
};

export type GateWalletBucket = {
  key: string;
  currency: string;
  amount: number;
  unrealisedPnl: number;
  borrowed: number;
};

export type GateTotalBalance = {
  currency: string;
  totalAmount: number;
  totalUnrealisedPnl: number;
  totalBorrowed: number;
  buckets: GateWalletBucket[];
};

export type GateStockAssets = {
  equity: number;
  balance: number;
  available: number;
  outable: number;
  loanAmount: number;
  buyPower: number;
  leverage: number;
  positionMarketValue: number;
  positionPnl: number;
  todayPnl: number;
  userExists: boolean;
  marginEnabled: boolean;
};

export type GateStockPosition = {
  symbol: string;
  symbolDesc: string;
  iconLink: string;
  exchange: string;
  quoteCurrency: string;
  tradeStatus: string;
  volume: number;
  available: number;
  avgCostPrice: number;
  lastPrice: number;
  marketValue: number;
  costBasis: number;
  positionPnl: number;
  todayPnl: number;
  pnlRatePct: number;
  commissionRate: number;
  weightPct: number;
};

export type GateStockOrder = {
  orderId: string;
  symbol: string;
  symbolDesc: string;
  exchange: string;
  side: "buy" | "sell";
  priceType: string;
  status: number;
  statusDesc: string;
  volume: number;
  fillVolume: number;
  price: number;
  avgFillPrice: number;
  commission: number;
  timeSetup: number;
  timeDone: number;
};

export type GateStockTransaction = {
  refId: string;
  asset: string;
  symbol: string;
  symbolDisplay: string;
  type: string;
  typeDesc: string;
  change: number;
  balance: number;
  time: number;
  fee?: number;
  price?: number;
  qty?: number;
  taxRate?: number;
};

export type GateEarnLend = {
  currency: string;
  amount: number;
  lentAmount: number;
  frozenAmount: number;
  minRate: number;
  interestStatus: string;
  reinvestLeftAmount: number;
  valueUsdt: number;
  createTime: number;
  updateTime: number;
};

export type GateEarnInterestRecord = {
  currency: string;
  interest: number;
  actualRate: number;
  status: number;
  createTime: number;
  valueUsdt: number;
};

export type GateEarnLendRecord = {
  currency: string;
  amount: number;
  lastWalletAmount: number;
  lastLentAmount: number;
  type: string;
  createTime: number;
};

export type GateSpotBalance = {
  currency: string;
  available: number;
  locked: number;
  total: number;
  priceUsdt: number;
  valueUsdt: number;
};

export type GateSmallBalance = {
  currency: string;
  availableBalance: number;
  convertibleToGt: number;
  estimatedAsUsdt: number;
};

export type GateFeeInfo = {
  userId: number;
  takerFee: number;
  makerFee: number;
  futuresTakerFee: number;
  futuresMakerFee: number;
  deliveryTakerFee: number;
  deliveryMakerFee: number;
  gtDiscount: boolean;
  gtTakerFee: number;
  gtMakerFee: number;
  loanFee: number;
};

export type GateTransferRecord = {
  id: string;
  kind: "deposit" | "withdraw";
  currency: string;
  amount: number;
  status: string;
  chain?: string;
  txid?: string;
  timestamp: number;
};

export type GateFuturesSummary = {
  settle: string;
  total: number;
  available: number;
  unrealisedPnl: number;
  orderMargin: number;
  positionMargin: number;
  openPositionsCount: number;
};

export type GateUnifiedSummary = {
  mode: string;
  totalEquityUsdt?: number;
  availableMarginUsdt?: number;
  maintenanceMarginRate?: number;
  marginRatio?: number;
};

export type GateAllocationRole =
  | "chart-1"
  | "chart-2"
  | "chart-3"
  | "chart-4"
  | "chart-5"
  | "primary"
  | "info"
  | "success"
  | "warning";

export type GateAllocationSlice = {
  id: string;
  label: string;
  valueUsdt: number;
  sharePct: number;
  role: GateAllocationRole;
};

export type GateDividendPoint = {
  timeMs: number;
  symbol: string;
  amountUsdt: number;
  cumulativeUsdt: number;
};

export type GateFxRates = {
  btcUsdt: number;
  usdVnd: number;
  spotPricesUsdt: Record<string, number>;
  updatedAt: number;
  fxFallback: boolean;
};

export type GateAccountMetrics = {
  totalNavUsdt: number;
  totalNavBtc: number;
  unrealizedPnlUsdt: number;
  todayPnlUsdt: number;
  stocksEquityUsdt: number;
  stocksCashUsdt: number;
  stocksMarketValueUsdt: number;
  stocksCostBasisUsdt: number;
  stocksRoiPct: number;
  totalDividendsUsdt: number;
  totalStockFeesUsdt: number;
  totalStockDepositedUsdt: number;
  earnTotalUsdt: number;
  spotTotalUsdt: number;
  futuresTotalUsdt: number;
  walletAllocations: GateAllocationSlice[];
  holdingAllocations: GateAllocationSlice[];
  dividendCurve: GateDividendPoint[];
};

export type GateAccountSnapshot = {
  accountUid: number;
  fetchedAt: number;
  stale: boolean;
  staleReason?: string;
  unifiedMode: string;
  totalBalanceUsdt: GateTotalBalance | null;
  totalBalanceBtc: GateTotalBalance | null;
  feeInfo: GateFeeInfo | null;
  stockAssets: GateStockAssets | null;
  stockPositions: GateStockPosition[];
  stockOpenOrders: GateStockOrder[];
  stockOrderHistory: GateStockOrder[];
  stockTransactions: GateStockTransaction[];
  earnLends: GateEarnLend[];
  earnInterestRecords: GateEarnInterestRecord[];
  earnLendRecords: GateEarnLendRecord[];
  spotBalances: GateSpotBalance[];
  spotOpenOrdersCount: number;
  smallBalances: GateSmallBalance[];
  deposits: GateTransferRecord[];
  withdrawals: GateTransferRecord[];
  futures: GateFuturesSummary | null;
  unified: GateUnifiedSummary | null;
  tradfiAssets: Record<string, unknown> | null;
  metrics: GateAccountMetrics;
  modules: Record<string, GateModuleStatus>;
};

export type GateEquityPoint = {
  recordedAt: number;
  totalUsdt: number;
  totalBtc: number;
  unrealizedPnlUsdt: number;
  stocksEquityUsdt: number;
  earnUsdt: number;
  spotUsdt: number;
  futuresUsdt: number;
  todayPnlUsdt: number;
  cumulativeDividendsUsdt: number;
};
