export type ProprEnvironment = "live" | "beta";
export type ProprLocalizedText = string | Record<string, string | null | undefined>;

export interface ProprCredentials {
  apiKey: string;
  builderCode?: string;
  env: ProprEnvironment;
  baseUrl?: string;
  wsUrl?: string;
  appUrl?: string;
  updatedAt?: string;
}

export interface ProprConfigStatus {
  configured: boolean;
  source: "file" | "env" | "none";
  env: ProprEnvironment;
  baseUrl: string;
  wsUrl: string;
  appUrl?: string;
  apiKeyPreview: string | null;
  builderCodePreview: string | null;
  hasBuilderCode: boolean;
  availableEnvs?: {
    live: boolean;
    beta: boolean;
  };
  updatedAt: string | null;
}

export interface ProprHealthServices {
  gateway?: string;
  core?: string;
  identity?: string;
  analytics?: string;
  risk?: string;
  [key: string]: string | undefined;
}

export interface ProprUserProfile {
  userId: string;
  role?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  avatar?: {
    fileId?: string;
    url?: string;
    expiresAt?: string | null;
  } | null;
  profile?: {
    userId?: string;
    name?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
    username?: string | null;
    isPublic?: boolean;
  } | null;
}

export type ProprAccountKind = "funded_a_book" | "funded_b_book" | "challenge";
export type ProprDrawdownType = "static" | "trailing";
export type ProprMarginMode = "cross" | "isolated";
export type ProprPositionSide = "long" | "short";
export type ProprOrderSide = "buy" | "sell";
export type ProprOrderType =
  | "market"
  | "limit"
  | "stop_market"
  | "stop_limit"
  | "take_profit_market"
  | "take_profit_limit";
export type ProprTimeInForce = "GTC" | "IOC" | "FOK" | "GTX";
export type ProprOrderStatus =
  | "pending"
  | "open"
  | "partially_filled"
  | "filled"
  | "cancelled"
  | "rejected"
  | "expired";

export interface ProprAccountRecord {
  accountId: string;
  userId?: string;
  challengeId?: string | null;
  challengeAttemptId?: string | null;
  bookAccountIssuanceId?: string | null;
  type: "paper" | "b_book" | "a_book" | string;
  exchange: string;
  highWaterMark: string;
  balance: string;
  totalUnrealizedPnl?: string;
  crossUnrealizedPnl?: string;
  totalMaintenanceMargin?: string;
  crossPositionMargin: string;
  crossOrderMargin: string;
  isolatedPositionMargin: string;
  isolatedOrderMargin: string;
  currency: string;
  label?: ProprLocalizedText | null;
  marginBalance?: string;
  crossWalletBalance?: string;
  availableBalance?: string;
  totalInitialMargin?: string;
  maxWithdrawAmount?: string;
  marginLevel?: string | null;
  closedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProprChallengeSummary {
  challengeId: string;
  productId?: string;
  name?: ProprLocalizedText;
  slug?: string;
  exchange?: string;
  currency?: string;
  initialBalance?: string | number;
  phases?: ProprChallengePhaseConfig[];
  [key: string]: unknown;
}

export interface ProprChallengePhaseConfig {
  phaseId: string;
  order: number;
  name: ProprLocalizedText;
  profitTargetPercent?: string | null;
  maxDailyLossPercent?: string | null;
  maxDrawdownPercent?: string | null;
  drawdownType?: ProprDrawdownType | string | null;
  maxDurationDays?: number | null;
}

export interface ProprChallengeAttemptPhase {
  attemptPhaseId: string;
  phaseId: string;
  order: number;
  status: string;
  startingBalance: string;
  endingBalance?: string;
  startedAt?: string;
  endedAt?: string | null;
}

export interface ProprChallengeAttempt {
  attemptId: string;
  userId?: string;
  challengeId?: string;
  accountId: string;
  currentPhaseId?: string | null;
  status: string;
  failureReason?: string | null;
  startedAt?: string;
  endedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  phases?: ProprChallengeAttemptPhase[];
  account?: ProprAccountRecord | null;
  challenge?: {
    challengeId?: string;
    slug?: string;
    name?: ProprLocalizedText | null;
    exchange?: string;
    initialBalance?: string;
    currency?: string;
    maxTotalNotional?: string | null;
    limitSizeToDrawdownRoom?: boolean;
    phases?: ProprChallengePhaseConfig[];
  } | null;
}

export interface ProprBookAccountIssuance {
  issuanceId: string;
  userId?: string;
  accountId: string;
  type?: "a_book" | "b_book" | string;
  status: string;
  initialBalance?: string;
  startingBalance?: string;
  maxDailyLossPercent?: string | null;
  maxDrawdownPercent?: string | null;
  drawdownType?: ProprDrawdownType | string | null;
  profitSplitPercent?: string | null;
  createdAt?: string;
  updatedAt?: string;
  account?: ProprAccountRecord | null;
}

export interface ProprDailyMetrics {
  date: string;
  snapshotAt: string;
  startingEquity: string;
  startingBalance: string;
  startingIsolatedPositionMargin: string;
}

export interface ProprLeverageLimits {
  defaults: Record<string, number>;
  overrides: Record<string, number>;
  defaultMax?: number;
}

export interface ProprMarginConfig {
  configId: string;
  accountId: string;
  exchange: string;
  asset: string;
  marginMode: ProprMarginMode;
  leverage: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProprPosition {
  autoBreakEven?: boolean;
  lastTakerRate?: string | number;
  positionId: string;
  userId?: string;
  accountId: string;
  exchange: string;
  productType: string;
  status: string;
  asset: string;
  base: string;
  quote: string;
  positionSide: ProprPositionSide;
  leverage: string;
  marginMode: ProprMarginMode;
  quantity: string;
  entryPrice: string;
  breakEvenPrice?: string;
  markPrice: string;
  liquidationPrice?: string;
  unrealizedPnl: string;
  realizedPnl: string;
  marginUsed: string;
  notionalValue: string;
  cumulativeFunding?: string;
  cumulativeTradingFees?: string;
  tradingFeeRate?: string;
  returnOnEquity?: string;
  createdAt?: string;
  updatedAt?: string;
  closedAt?: string | null;
  closeReason?: string | null;
}

export interface ProprOrder {
  orderId: string;
  intentId: string;
  orderGroupId?: string | null;
  exchangeOrderId?: string | null;
  userId?: string;
  accountId: string;
  positionId?: string | null;
  exchange: string;
  productType: string;
  asset: string;
  base: string;
  quote: string;
  type: ProprOrderType | string;
  side: ProprOrderSide;
  positionSide: ProprPositionSide;
  timeInForce: ProprTimeInForce | string;
  status: ProprOrderStatus | string;
  quantity: string;
  price?: string | null;
  triggerPrice?: string | null;
  reduceOnly: boolean;
  closePosition: boolean;
  cumulativeQuantity: string;
  cumulativeQuote: string;
  averageFillPrice?: string | null;
  cumulativeTradingFees?: string;
  tradingFeeRate?: string;
  expiresAt?: string | null;
  filledAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProprTrade {
  tradeId: string;
  userId?: string;
  accountId: string;
  orderId: string;
  positionId: string;
  exchange: string;
  productType: string;
  type: "open" | "increase" | "reduce" | "close" | "flip" | "liquidation" | string;
  liquidityType: "maker" | "taker" | string;
  asset: string;
  base: string;
  quote: string;
  side: ProprOrderSide;
  positionSide: ProprPositionSide;
  quantity: string;
  price: string;
  quoteQuantity: string;
  fee: string;
  feeAsset: string;
  feeRate: string;
  leverage: string;
  marginMode: ProprMarginMode;
  realizedPnl: string;
  positionSizeBefore: string;
  slippage: string;
  markPriceAtOrder: string;
  isLiquidation: boolean;
  executedAt: string;
  createdAt: string;
}

export interface ProprCreateOrderInput {
  accountId: string;
  intentId?: string;
  orderGroupId?: string;
  exchange?: "hyperliquid";
  productType?: "perp" | "spot";
  type: ProprOrderType;
  side: ProprOrderSide;
  positionSide: ProprPositionSide;
  timeInForce?: ProprTimeInForce;
  asset: string;
  base: string;
  quote?: string;
  quantity: string;
  price?: string;
  triggerPrice?: string;
  reduceOnly?: boolean;
  closePosition?: boolean;
}

export interface ProprAccountSummary {
  accountId: string;
  kind: ProprAccountKind;
  status: string;
  label: string;
  slug?: string | null;
  phaseName?: string | null;
  exchange: string;
  currency: string;
  initialBalance: number;
  phaseStartingBalance: number;
  balance: number;
  highWaterMark: number;
  crossPositionMargin: number;
  crossOrderMargin: number;
  isolatedPositionMargin: number;
  isolatedOrderMargin: number;
  drawdownType: ProprDrawdownType;
  maxDrawdownPercent: number;
  maxDailyLossPercent: number;
  profitTargetPercent: number | null;
  profitSplitPercent: number | null;
  kycRequired: boolean;
  startedAt?: string | null;
  updatedAt?: string | null;
}

export interface ProprDerivedPositionMetrics {
  positionId: string;
  asset: string;
  base: string;
  quote: string;
  exchange: string;
  positionSide: ProprPositionSide;
  marginMode: ProprMarginMode;
  leverage: number;
  quantity: number;
  entryPrice: number;
  breakEvenPrice: number;
  markPrice: number;
  marginUsed: number;
  unrealizedPnl: number;
  realizedPnl: number;
  notionalValue: number;
  roe: number;
  maintMargin: number;
  liquidationPrice: number;
  dailyBreachPrice: number | null;
  drawdownBreachPrice: number | null;
  cumulativeTradingFees: number;
  cumulativeFunding: number;
}

export interface ProprDerivedAccountRisk {
  balance: number;
  equity: number;
  crossWallet: number;
  availableBalance: number;
  totalUnrealizedPnl: number;
  crossUnrealizedPnl: number;
  totalMaintMargin: number;
  marginRatio: number;
  highWaterMark: number;
  initialBalance: number;
  phaseStartingBalance: number;
  dailyLossBase: number;
  dailyLimit: number;
  dailyBufferUsd: number;
  dailyLossUsedPct: number;
  ddAmount: number;
  ddLimit: number;
  ddBufferUsd: number;
  drawdownUsedPct: number;
  drawdownType: ProprDrawdownType;
  maxDrawdownPercent: number;
  maxDailyLossPercent: number;
  profitTargetPercent: number | null;
  profitTargetPct: number;
  profitTargetEquity: number | null;
  profitRemainingUsd: number | null;
  bindingLimit: "daily" | "drawdown";
  bindingBufferUsd: number;
  statusTone: "safe" | "warn" | "danger";
}

export interface ProprPortfolioSnapshot {
  configured: boolean;
  fetchedAt: number;
  stale: boolean;
  env: ProprEnvironment;
  health: ProprHealthServices | null;
  user: ProprUserProfile | null;
  accounts: ProprAccountSummary[];
  selectedAccountId: string | null;
  selectedAccount: ProprAccountSummary | null;
  dailyMetrics: ProprDailyMetrics | null;
  leverageLimits: ProprLeverageLimits;
  openPositions: ProprPosition[];
  closedPositions: ProprPosition[];
  openOrders: ProprOrder[];
  recentOrders: ProprOrder[];
  trades: ProprTrade[];
  derivedPositions: ProprDerivedPositionMetrics[];
  derivedRisk: ProprDerivedAccountRisk | null;
  marks: Record<string, number>;
  error?: string | null;
}

export type ProprWsEventType =
  | "connected"
  | "disconnected"
  | "status"
  | "mark.updated"
  | "account.updated"
  | "order.created"
  | "order.updated"
  | "order.cancelled"
  | "order.triggered"
  | "order.filled"
  | "order.partially_filled"
  | "position.opened"
  | "position.updated"
  | "position.closed"
  | "position.liquidated"
  | "position.take_profit.hit"
  | "position.stop_loss.hit"
  | "trade.created";

export interface ProprWsEvent {
  type: ProprWsEventType | string;
  userId?: string;
  data?: Record<string, unknown>;
  timestamp?: number;
}
