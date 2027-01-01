export type ExnessSavedAccount = {
  accountId: string;
  accountType: string;
  isDemo: boolean;
  currency: string;
  leverage: string;
};

export type ExnessConfigStatus = {
  configured: boolean;
  source: "file" | "env" | "none";
  accountId: string;
  apiKeyMasked: string;
  discoveryBaseUrl: string;
  hasPrivateKey: boolean;
  savedAccounts?: ExnessSavedAccount[];
};

export type ExnessAccountInfo = {
  accountId: string;
  streamId: string;
  accountType: string;
  accountName: string;
  isDemo: boolean;
  currency: string;
  leverage: string;
  marginCallLevel: string;
  stopoutLevel: string;
  tradeMode: string;
  accountStatus: string;
  executionMode: string;
};

export type ExnessAccountState = {
  balance: string;
  equity: string;
  usedMargin: string;
  leverage: string;
  updatedAtMs: number;
};

export type ExnessSwapMultiplier = {
  day: string;
  multiplier: number;
};

export type ExnessTradeSession = {
  tradeMode: string;
  weekStartTime: string;
  weekEndTime: string;
};

export type ExnessInstrumentConditions = {
  instrument: string;
  description: string;
  internationalName: string;
  category: string;
  baseCurrency: string;
  quoteCurrency: string;
  marginCurrency: string;
  pointDigits: number;
  calcMode: string;
  execMode: string;
  marginPercent: string;
  contractSize: string;
  volumeMin: string;
  volumeMax: string;
  volumeStep: string;
  swapLong: string;
  swapShort: string;
  swapMultipliers: ExnessSwapMultiplier[];
  tradeMode: string;
  tradeSessions: ExnessTradeSession[];
};

export type ExnessTick = {
  instrument: string;
  bid: number;
  ask: number;
  spread: number;
  timeMs: number;
};

export type ExnessOrder = {
  orderId: string;
  instrument: string;
  side: string;
  orderType: string;
  status: string;
  volume: string;
  price?: string | null;
  stopLossPrice?: string | null;
  takeProfitPrice?: string | null;
  positionId?: string | null;
  openTime?: string | null;
  closeTime?: string | null;
};

export type ExnessPosition = {
  positionId: string;
  instrument: string;
  side: string;
  volume: string;
  openPrice: string;
  stopLossPrice?: string | null;
  takeProfitPrice?: string | null;
  swap?: string | null;
  commission?: string | null;
  profit?: string | null;
  openTime?: string | null;
};

export type ExnessDeal = {
  dealId: string;
  orderId?: string | null;
  positionId?: string | null;
  instrument?: string | null;
  side?: string | null;
  dealType: string;
  volume?: string | null;
  price?: string | null;
  profit?: string | null;
  commission?: string | null;
  swap?: string | null;
  time?: string | null;
};

export type ExnessHmrPeriod = {
  instrument: string;
  start?: string | null;
  end?: string | null;
  marginPercent?: string | null;
  leverage?: string | null;
  raw?: Record<string, unknown>;
};

export type ExnessOperationStatus = {
  operationId: string;
  clientRequestId?: string | null;
  status: string;
  errorCode?: number | null;
  errorMessage?: string | null;
  updatedAtMs: number;
};

export type ExnessRateLimit = {
  limit: number;
  windowSeconds: number;
};

export type ExnessLimits = {
  globalAccountRate?: ExnessRateLimit | null;
  maxCandlesPerRequest?: number | null;
  historyRangeDays?: number | null;
  historyAgeDays?: number | null;
  methods: Record<string, ExnessRateLimit>;
  wsMaxActiveConnections?: number | null;
  wsMaxInboundBytes?: number | null;
  fetchedAtMs: number;
};

export type ExnessSnapshot = {
  configured: boolean;
  offline?: boolean;
  error?: string;
  errorCode?: number | null;
  cloudflareBlocked?: boolean;
  symbol?: string;
  exnessSymbol?: string;
  canonicalSymbol?: string;
  config: ExnessConfigStatus;
  account?: ExnessAccountInfo;
  accountState?: ExnessAccountState;
  positions?: ExnessPosition[];
  orders?: ExnessOrder[];
  conditions?: ExnessInstrumentConditions | null;
  positionConditions?: Record<string, ExnessInstrumentConditions>;
  tick?: ExnessTick | null;
  ticks?: Record<string, ExnessTick>;
  hmrPeriods?: ExnessHmrPeriod[];
  allHmrPeriods?: ExnessHmrPeriod[];
  limits?: ExnessLimits | null;
  ws?: {
    connectedTicks: boolean;
    connectedEvents: boolean;
    lastError?: string | null;
  };
  recentOperations?: ExnessOperationStatus[];
  serverTimeMs?: number;
};

export type ExnessOrderCommand =
  | {
      action: "open_position";
      symbol: string;
      side: "buy" | "sell";
      volume: number;
      stop_loss_price?: number;
      take_profit_price?: number;
      idempotency_key?: string;
    }
  | {
      action: "place_order";
      symbol: string;
      side: "buy" | "sell";
      order_type: "limit" | "stop";
      volume: number;
      price: number;
      stop_loss_price?: number;
      take_profit_price?: number;
      idempotency_key?: string;
    }
  | {
      action: "modify_order";
      order_id: string;
      symbol: string;
      price?: number;
      stop_loss_price?: number;
      take_profit_price?: number;
    }
  | { action: "cancel_order"; order_id: string }
  | { action: "close_position"; position_id: string; symbol?: string; volume?: number }
  | { action: "close_all" }
  | { action: "cancel_all" };

export function fmtExnessMoney(value?: string | number | null, currency = "USD"): string {
  const n = typeof value === "string" ? Number.parseFloat(value) : value;
  if (n == null || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(n);
}

export function fmtExnessPrice(value?: string | number | null, digits = 3): string {
  const n = typeof value === "string" ? Number.parseFloat(value) : value;
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(Math.max(0, Math.min(8, digits)));
}
