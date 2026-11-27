import { classifyGateModuleError, gateSignedGet } from "./client";
import { getGateFxRates } from "./fx";
import { loadGateCredentials } from "./runtime-config";
import type {
  GateAccountMetrics,
  GateAccountSnapshot,
  GateAllocationRole,
  GateAllocationSlice,
  GateCredentials,
  GateDividendPoint,
  GateEarnInterestRecord,
  GateEarnLend,
  GateEarnLendRecord,
  GateFeeInfo,
  GateFuturesSummary,
  GateFxRates,
  GateModuleStatus,
  GateSmallBalance,
  GateSpotBalance,
  GateStockAssets,
  GateStockOrder,
  GateStockPosition,
  GateStockTransaction,
  GateTotalBalance,
  GateTransferRecord,
  GateUnifiedSummary,
  GateWalletBucket,
} from "./types";

const SNAPSHOT_CACHE_TTL_MS = 20_000;
const ALLOC_ROLES: GateAllocationRole[] = [
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "primary",
  "info",
  "success",
  "warning",
];

const BUCKET_LABELS: Record<string, string> = {
  tradfi_spot: "Gate Stocks",
  finance: "Simple Earn",
  spot: "Spot",
  futures: "Futures",
  margin: "Margin",
  cfd: "TradFi CFD",
  delivery: "Delivery",
  options: "Options",
  quant: "Quant",
  payment: "Payment",
  meme_box: "Alpha / Meme",
  pre_ipos: "Pre-IPO",
  event_contract: "Events",
};

let lastSnapshotResult: { snapshot: GateAccountSnapshot; fx: GateFxRates } | null = null;

export function clearLastGateSnapshot(): void {
  lastSnapshotResult = null;
}

export function getLastGateSnapshot(): { snapshot: GateAccountSnapshot; fx: GateFxRates } | null {
  return lastSnapshotResult;
}

function n(val: unknown, fallback = 0): number {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

function s(val: unknown, fallback = ""): string {
  return typeof val === "string" ? val : val == null ? fallback : String(val);
}

function parseTotalBalance(raw: any, currency: string): GateTotalBalance | null {
  if (!raw || typeof raw !== "object" || !raw.total) return null;
  const details = (raw.details && typeof raw.details === "object" ? raw.details : {}) as Record<
    string,
    Record<string, unknown>
  >;
  const buckets: GateWalletBucket[] = Object.entries(details).map(([key, item]) => ({
    key,
    currency: s(item?.currency, currency),
    amount: n(item?.amount),
    unrealisedPnl: n(item?.unrealised_pnl),
    borrowed: n(item?.borrowed),
  }));

  return {
    currency: s(raw.total.currency, currency),
    totalAmount: n(raw.total.amount),
    totalUnrealisedPnl: n(raw.total.unrealised_pnl),
    totalBorrowed: n(raw.total.borrowed),
    buckets,
  };
}

function parseFeeInfo(raw: any): GateFeeInfo | null {
  if (!raw || typeof raw !== "object") return null;
  return {
    userId: n(raw.user_id),
    takerFee: n(raw.taker_fee),
    makerFee: n(raw.maker_fee),
    futuresTakerFee: n(raw.futures_taker_fee),
    futuresMakerFee: n(raw.futures_maker_fee),
    deliveryTakerFee: n(raw.delivery_taker_fee),
    deliveryMakerFee: n(raw.delivery_maker_fee),
    gtDiscount: Boolean(raw.gt_discount),
    gtTakerFee: n(raw.gt_taker_fee),
    gtMakerFee: n(raw.gt_maker_fee),
    loanFee: n(raw.loan_fee),
  };
}

function parseStockAssets(raw: any): GateStockAssets | null {
  const d = raw?.data;
  if (!d || typeof d !== "object") return null;
  return {
    equity: n(d.equity),
    balance: n(d.balance),
    available: n(d.available),
    outable: n(d.outable),
    loanAmount: n(d.loan_amount),
    buyPower: n(d.buy_power),
    leverage: n(d.leverage),
    positionMarketValue: n(d.position_market_value),
    positionPnl: n(d.position_pnl),
    todayPnl: n(d.today_pnl),
    userExists: Boolean(d.user_exists),
    marginEnabled: Boolean(d.margin_enabled),
  };
}

function parseStockPositions(raw: any): GateStockPosition[] {
  const list = raw?.data?.list;
  if (!Array.isArray(list)) return [];
  const positions = list.map((item: any) => {
    const volume = n(item.volume);
    const avgCostPrice = n(item.avg_cost_price);
    const lastPrice = n(item.last_price);
    const costBasis = volume * avgCostPrice;
    const marketValue = volume * lastPrice;
    return {
      symbol: s(item.symbol),
      symbolDesc: s(item.symbol_desc),
      iconLink: s(item.icon_link),
      exchange: s(item.exchange),
      quoteCurrency: s(item.quote_currency, "USD"),
      tradeStatus: s(item.trade_status),
      volume,
      available: n(item.available),
      avgCostPrice,
      lastPrice,
      marketValue,
      costBasis,
      positionPnl: n(item.position_pnl),
      todayPnl: n(item.today_pnl),
      pnlRatePct: n(item.pnl_rate),
      commissionRate: n(item.commission_rate),
      weightPct: 0,
    };
  });

  const totalMv = positions.reduce((acc, p) => acc + Math.max(0, p.marketValue), 0);
  if (totalMv > 0) {
    for (const p of positions) {
      p.weightPct = (Math.max(0, p.marketValue) / totalMv) * 100;
    }
  }
  return positions;
}

function parseStockOrders(raw: any): GateStockOrder[] {
  const list = raw?.data?.list;
  if (!Array.isArray(list)) return [];
  return list.map((item: any) => ({
    orderId: s(item.order_id),
    symbol: s(item.symbol),
    symbolDesc: s(item.symbol_desc),
    exchange: s(item.exchange),
    side: Number(item.side) === 1 ? "sell" : "buy",
    priceType: s(item.price_type),
    status: n(item.status),
    statusDesc: s(item.status_desc),
    volume: n(item.volume),
    fillVolume: n(item.fill_volume),
    price: n(item.price),
    avgFillPrice: n(item.avg_fill_price),
    commission: n(item.commission),
    timeSetup: n(item.time_setup),
    timeDone: n(item.time_done),
  }));
}

function parseStockTransactions(raw: any): GateStockTransaction[] {
  const list = raw?.data?.list;
  if (!Array.isArray(list)) return [];
  return list.map((item: any) => {
    const detail = item.detail && typeof item.detail === "object" ? item.detail : {};
    return {
      refId: s(item.ref_id),
      asset: s(item.asset, "USDT"),
      symbol: s(item.symbol),
      symbolDisplay: s(item.symbol_display || item.symbol),
      type: s(item.type).toLowerCase(),
      typeDesc: s(item.type_desc || item.type),
      change: n(item.change),
      balance: n(item.balance),
      time: n(item.time),
      fee: detail.fee !== undefined ? n(detail.fee) : undefined,
      price: detail.price !== undefined ? n(detail.price) : undefined,
      qty: detail.qty !== undefined ? n(detail.qty) : undefined,
      taxRate: detail.tax_rate !== undefined ? n(detail.tax_rate) : undefined,
    };
  });
}

function parseTransfers(raw: any, kind: "deposit" | "withdraw"): GateTransferRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item: any) => ({
    id: s(item.id),
    kind,
    currency: s(item.currency),
    amount: n(item.amount),
    status: s(item.status),
    chain: item.chain ? s(item.chain) : undefined,
    txid: item.txid ? s(item.txid) : undefined,
    timestamp: n(item.timestamp),
  }));
}

function buildAllocationSlices(
  items: Array<{ id: string; label: string; valueUsdt: number }>,
  totalUsdt: number,
): GateAllocationSlice[] {
  const positive = items.filter((i) => i.valueUsdt > 0.0001).sort((a, b) => b.valueUsdt - a.valueUsdt);
  const denom = totalUsdt > 0 ? totalUsdt : positive.reduce((s0, i) => s0 + i.valueUsdt, 0);
  return positive.map((item, idx) => ({
    id: item.id,
    label: item.label,
    valueUsdt: item.valueUsdt,
    sharePct: denom > 0 ? (item.valueUsdt / denom) * 100 : 0,
    role: ALLOC_ROLES[idx % ALLOC_ROLES.length]!,
  }));
}

export function computeGateFinancialMetrics(input: {
  totalBalanceUsdt: GateTotalBalance | null;
  totalBalanceBtc: GateTotalBalance | null;
  stockAssets: GateStockAssets | null;
  stockPositions: GateStockPosition[];
  stockTransactions: GateStockTransaction[];
  earnLends: GateEarnLend[];
  spotBalances: GateSpotBalance[];
  futures: GateFuturesSummary | null;
  fx: GateFxRates;
}): GateAccountMetrics {
  const stocksMarketValueUsdt =
    input.stockAssets?.positionMarketValue ??
    input.stockPositions.reduce((sum, p) => sum + p.marketValue, 0);
  const stocksCashUsdt = input.stockAssets?.balance ?? 0;
  const stocksEquityUsdt =
    input.stockAssets?.equity ?? stocksCashUsdt + stocksMarketValueUsdt;
  const stocksCostBasisUsdt = input.stockPositions.reduce((sum, p) => sum + p.costBasis, 0);
  const unrealizedPnlUsdt =
    input.totalBalanceUsdt?.totalUnrealisedPnl ?? input.stockAssets?.positionPnl ?? 0;
  const stocksRoiPct =
    stocksCostBasisUsdt > 0
      ? ((stocksMarketValueUsdt - stocksCostBasisUsdt) / stocksCostBasisUsdt) * 100
      : 0;

  const earnFromLends = input.earnLends.reduce((sum, l) => sum + l.valueUsdt, 0);
  const earnBucket = input.totalBalanceUsdt?.buckets.find((b) => b.key === "finance")?.amount ?? 0;
  const earnTotalUsdt = earnBucket > 0 ? earnBucket : earnFromLends;

  const spotFromList = input.spotBalances.reduce((sum, b) => sum + b.valueUsdt, 0);
  const spotBucket = input.totalBalanceUsdt?.buckets.find((b) => b.key === "spot")?.amount ?? 0;
  const spotTotalUsdt = spotBucket > 0 ? spotBucket : spotFromList;

  const futuresTotalUsdt =
    input.futures?.total ??
    (input.totalBalanceUsdt?.buckets.find((b) => b.key === "futures")?.amount ?? 0);

  const totalNavUsdt =
    input.totalBalanceUsdt?.totalAmount ??
    stocksEquityUsdt + earnTotalUsdt + spotTotalUsdt + futuresTotalUsdt;

  const totalNavBtc =
    input.totalBalanceBtc?.totalAmount ??
    (input.fx.btcUsdt > 0 ? totalNavUsdt / input.fx.btcUsdt : 0);

  // Dividends, fees, deposits from stock transactions
  let totalDividendsUsdt = 0;
  let totalStockFeesUsdt = 0;
  let totalStockDepositedUsdt = 0;
  const dividendEvents: Array<{ timeMs: number; symbol: string; amountUsdt: number }> = [];

  for (const tx of input.stockTransactions) {
    if (tx.type === "dividend" && tx.change > 0) {
      totalDividendsUsdt += tx.change;
      dividendEvents.push({
        timeMs: tx.time > 1e12 ? tx.time : tx.time * 1000,
        symbol: tx.symbolDisplay || tx.symbol || "ETF",
        amountUsdt: tx.change,
      });
    } else if (tx.type === "fee") {
      totalStockFeesUsdt += Math.abs(tx.change);
    } else if (tx.type === "deposit" && tx.change > 0) {
      totalStockDepositedUsdt += tx.change;
    }
  }

  dividendEvents.sort((a, b) => a.timeMs - b.timeMs);
  let runningDiv = 0;
  const dividendCurve: GateDividendPoint[] = dividendEvents.map((ev) => {
    runningDiv += ev.amountUsdt;
    return {
      timeMs: ev.timeMs,
      symbol: ev.symbol,
      amountUsdt: ev.amountUsdt,
      cumulativeUsdt: runningDiv,
    };
  });

  const walletAllocations = buildAllocationSlices(
    (input.totalBalanceUsdt?.buckets ?? []).map((b) => ({
      id: b.key,
      label: BUCKET_LABELS[b.key] ?? b.key,
      valueUsdt: b.amount,
    })),
    totalNavUsdt,
  );

  const holdingItems: Array<{ id: string; label: string; valueUsdt: number }> = [
    ...input.stockPositions.map((p) => ({
      id: `stock:${p.symbol}`,
      label: p.symbol,
      valueUsdt: p.marketValue,
    })),
    { id: "stock:cash", label: "Stocks Cash", valueUsdt: stocksCashUsdt },
    { id: "earn:total", label: "Simple Earn", valueUsdt: earnTotalUsdt },
    { id: "spot:total", label: "Spot", valueUsdt: spotTotalUsdt },
    { id: "futures:total", label: "Futures", valueUsdt: futuresTotalUsdt },
  ];
  const holdingAllocations = buildAllocationSlices(holdingItems, totalNavUsdt);

  return {
    totalNavUsdt,
    totalNavBtc,
    unrealizedPnlUsdt,
    todayPnlUsdt: input.stockAssets?.todayPnl ?? 0,
    stocksEquityUsdt,
    stocksCashUsdt,
    stocksMarketValueUsdt,
    stocksCostBasisUsdt,
    stocksRoiPct,
    totalDividendsUsdt,
    totalStockFeesUsdt,
    totalStockDepositedUsdt,
    earnTotalUsdt,
    spotTotalUsdt,
    futuresTotalUsdt,
    walletAllocations,
    holdingAllocations,
    dividendCurve,
  };
}

export async function fetchGateAccountSnapshot(
  overrideCreds?: GateCredentials,
  opts?: { forceRefresh?: boolean },
): Promise<{ snapshot: GateAccountSnapshot; fx: GateFxRates }> {
  const creds = overrideCreds ?? loadGateCredentials();
  if (!creds) {
    throw new Error("Gate API credentials are not configured.");
  }

  const now = Date.now();
  if (!opts?.forceRefresh && lastSnapshotResult && now - lastSnapshotResult.snapshot.fetchedAt < SNAPSHOT_CACHE_TTL_MS) {
    return lastSnapshotResult;
  }

  const modules: Record<string, GateModuleStatus> = {};
  async function settle<T>(
    key: string,
    label: string,
    fn: () => Promise<T>,
  ): Promise<T | null> {
    try {
      const res = await fn();
      modules[key] = { key, label, state: "ok", statusCode: 200 };
      return res;
    } catch (err) {
      modules[key] = classifyGateModuleError(err, key, label);
      return null;
    }
  }

  const [
    totalUsdtRaw,
    totalBtcRaw,
    feeRaw,
    unifiedModeRaw,
    stockAssetsRaw,
    stockPositionsRaw,
    stockOpenOrdersRaw,
    stockOrderHistoryRaw,
    stockTxPage1Raw,
    earnLendsRaw,
    earnInterestRaw,
    earnLendRecordsRaw,
    spotAccountsRaw,
    spotOpenOrdersRaw,
    smallBalanceRaw,
    depositsRaw,
    withdrawalsRaw,
    futuresAccRaw,
    futuresPosRaw,
    tradfiAssetsRaw,
  ] = await Promise.all([
    settle("totalBalance", "Wallet Total Balance", () =>
      gateSignedGet<any>("/wallet/total_balance", "currency=USDT", creds),
    ),
    settle("totalBalanceBtc", "Wallet Total (BTC)", () =>
      gateSignedGet<any>("/wallet/total_balance", "currency=BTC", creds),
    ),
    settle("fee", "Fee Tier", () => gateSignedGet<any>("/wallet/fee", "", creds)),
    settle("unifiedMode", "Unified Mode", () =>
      gateSignedGet<any>("/unified/unified_mode", "", creds),
    ),
    settle("stockAssets", "Stocks Assets", () =>
      gateSignedGet<any>("/stock/users/assets", "", creds),
    ),
    settle("stockPositions", "Stocks Positions", () =>
      gateSignedGet<any>("/stock/positions", "", creds),
    ),
    settle("stockOpenOrders", "Stocks Open Orders", () =>
      gateSignedGet<any>("/stock/orders", "", creds),
    ),
    settle("stockOrderHistory", "Stocks Order History", () =>
      gateSignedGet<any>("/stock/orders/history", "page=1&limit=50", creds),
    ),
    settle("stockTransactions", "Stocks Transactions", () =>
      gateSignedGet<any>("/stock/transactions", "page=1&limit=50", creds),
    ),
    settle("earnLends", "Simple Earn Lends", () =>
      gateSignedGet<any>("/earn/uni/lends", "", creds),
    ),
    settle("earnInterest", "Simple Earn Interest", () =>
      gateSignedGet<any>("/earn/uni/interest_records", "limit=50", creds),
    ),
    settle("earnLendRecords", "Simple Earn History", () =>
      gateSignedGet<any>("/earn/uni/lend_records", "limit=30", creds),
    ),
    settle("spot", "Spot Accounts", () =>
      gateSignedGet<any>("/spot/accounts", "", creds),
    ),
    settle("spotOpenOrders", "Spot Open Orders", () =>
      gateSignedGet<any>("/spot/open_orders", "", creds),
    ),
    settle("smallBalance", "Convertible Dust", () =>
      gateSignedGet<any>("/wallet/small_balance", "", creds),
    ),
    settle("deposits", "Deposits", () =>
      gateSignedGet<any>("/wallet/deposits", "limit=30", creds),
    ),
    settle("withdrawals", "Withdrawals", () =>
      gateSignedGet<any>("/wallet/withdrawals", "limit=30", creds),
    ),
    settle("futures", "Futures USDT", () =>
      gateSignedGet<any>("/futures/usdt/accounts", "", creds),
    ),
    settle("futuresPositions", "Futures Positions", () =>
      gateSignedGet<any>("/futures/usdt/positions", "", creds),
    ),
    settle("tradfi", "TradFi CFD", () =>
      gateSignedGet<any>("/tradfi/users/assets", "", creds),
    ),
  ]);

  // If core totalBalance failed (e.g. 429 or upstream outage) and we have a previous snapshot, return stale cache
  const totalBalanceUsdt = parseTotalBalance(totalUsdtRaw, "USDT");
  if (!totalBalanceUsdt && lastSnapshotResult) {
    const reason = modules.totalBalance?.message || "Gate API temporarily unavailable";
    const fx = await getGateFxRates([]);
    return {
      snapshot: {
        ...lastSnapshotResult.snapshot,
        stale: true,
        staleReason: reason,
        modules: { ...lastSnapshotResult.snapshot.modules, ...modules },
      },
      fx,
    };
  }

  const unifiedMode = s(unifiedModeRaw?.mode, "classic");
  let unified: GateUnifiedSummary | null = null;
  if (unifiedMode !== "classic") {
    const unifiedRaw = await settle("unified", "Unified Account", () =>
      gateSignedGet<any>("/unified/accounts", "", creds),
    );
    if (unifiedRaw && typeof unifiedRaw === "object") {
      unified = {
        mode: unifiedMode,
        totalEquityUsdt: n(unifiedRaw.unified_account_total_equity || unifiedRaw.total),
        availableMarginUsdt: n(unifiedRaw.total_available_margin),
        maintenanceMarginRate: n(unifiedRaw.total_maintenance_margin_rate),
        marginRatio: n(unifiedRaw.total_initial_margin_rate),
      };
    }
  } else {
    modules.unified = {
      key: "unified",
      label: "Unified Account",
      state: "not_activated",
      message: "Account mode is classic",
    };
  }

  // Fetch page 2 of stock transactions if needed for accurate dividend/fee history
  let stockTransactions = parseStockTransactions(stockTxPage1Raw);
  const totalTxPages = n(stockTxPage1Raw?.data?.total_page, 1);
  if (totalTxPages > 1) {
    const page2 = await settle("stockTransactionsP2", "Stocks Transactions P2", () =>
      gateSignedGet<any>("/stock/transactions", "page=2&limit=50", creds),
    );
    if (page2) {
      stockTransactions = [...stockTransactions, ...parseStockTransactions(page2)];
    }
  }

  // Collect all crypto currencies from Spot & Earn to fetch USDT valuations
  const spotRawList = Array.isArray(spotAccountsRaw) ? spotAccountsRaw : [];
  const earnRawList = Array.isArray(earnLendsRaw) ? earnLendsRaw : [];
  const earnInterestRawList = Array.isArray(earnInterestRaw) ? earnInterestRaw : [];

  const currencies = Array.from(
    new Set([
      ...spotRawList
        .filter((b: any) => n(b.available) + n(b.locked) > 0)
        .map((b: any) => s(b.currency).toUpperCase()),
      ...earnRawList.map((l: any) => s(l.currency).toUpperCase()),
      ...earnInterestRawList.map((r: any) => s(r.currency).toUpperCase()),
    ]),
  ).filter(Boolean);

  const fx = await getGateFxRates(currencies);

  const spotBalances: GateSpotBalance[] = spotRawList
    .map((b: any) => {
      const currency = s(b.currency).toUpperCase();
      const available = n(b.available);
      const locked = n(b.locked);
      const total = available + locked;
      const priceUsdt = fx.spotPricesUsdt[currency] ?? 0;
      return {
        currency,
        available,
        locked,
        total,
        priceUsdt,
        valueUsdt: total * priceUsdt,
      };
    })
    .filter((b: GateSpotBalance) => b.total > 0)
    .sort((a: GateSpotBalance, b: GateSpotBalance) => b.valueUsdt - a.valueUsdt);

  const earnLends: GateEarnLend[] = earnRawList.map((l: any) => {
    const currency = s(l.currency).toUpperCase();
    const amount = n(l.amount);
    const priceUsdt = fx.spotPricesUsdt[currency] ?? 0;
    return {
      currency,
      amount,
      lentAmount: n(l.lent_amount),
      frozenAmount: n(l.frozen_amount),
      minRate: n(l.min_rate),
      interestStatus: s(l.interest_status),
      reinvestLeftAmount: n(l.reinvest_left_amount),
      valueUsdt: amount * priceUsdt,
      createTime: n(l.create_time),
      updateTime: n(l.update_time),
    };
  });

  const earnInterestRecords: GateEarnInterestRecord[] = earnInterestRawList.map((r: any) => {
    const currency = s(r.currency).toUpperCase();
    const interest = n(r.interest);
    const priceUsdt = fx.spotPricesUsdt[currency] ?? 0;
    return {
      currency,
      interest,
      actualRate: n(r.actual_rate),
      status: n(r.status),
      createTime: n(r.create_time),
      valueUsdt: interest * priceUsdt,
    };
  });

  const earnLendRecords: GateEarnLendRecord[] = (
    Array.isArray(earnLendRecordsRaw) ? earnLendRecordsRaw : []
  ).map((r: any) => ({
    currency: s(r.currency).toUpperCase(),
    amount: n(r.amount),
    lastWalletAmount: n(r.last_wallet_amount),
    lastLentAmount: n(r.last_lent_amount),
    type: s(r.type),
    createTime: n(r.create_time),
  }));

  const smallBalances: GateSmallBalance[] = (
    Array.isArray(smallBalanceRaw) ? smallBalanceRaw : []
  ).map((d: any) => ({
    currency: s(d.currency).toUpperCase(),
    availableBalance: n(d.available_balance),
    convertibleToGt: n(d.convertible_to_gt),
    estimatedAsUsdt: n(d.estimated_as_usdt),
  }));

  let futures: GateFuturesSummary | null = null;
  if (futuresAccRaw && typeof futuresAccRaw === "object") {
    const openPositions = Array.isArray(futuresPosRaw)
      ? futuresPosRaw.filter((p: any) => n(p.size) !== 0).length
      : 0;
    futures = {
      settle: "USDT",
      total: n(futuresAccRaw.total),
      available: n(futuresAccRaw.available),
      unrealisedPnl: n(futuresAccRaw.unrealised_pnl),
      orderMargin: n(futuresAccRaw.order_margin),
      positionMargin: n(futuresAccRaw.position_margin),
      openPositionsCount: openPositions,
    };
  }

  const totalBalanceBtc = parseTotalBalance(totalBtcRaw, "BTC");
  const feeInfo = parseFeeInfo(feeRaw);
  const stockAssets = parseStockAssets(stockAssetsRaw);
  const stockPositions = parseStockPositions(stockPositionsRaw);
  const stockOpenOrders = parseStockOrders(stockOpenOrdersRaw);
  const stockOrderHistory = parseStockOrders(stockOrderHistoryRaw);
  const deposits = parseTransfers(depositsRaw, "deposit");
  const withdrawals = parseTransfers(withdrawalsRaw, "withdraw");

  const metrics = computeGateFinancialMetrics({
    totalBalanceUsdt,
    totalBalanceBtc,
    stockAssets,
    stockPositions,
    stockTransactions,
    earnLends,
    spotBalances,
    futures,
    fx,
  });

  const snapshot: GateAccountSnapshot = {
    accountUid: feeInfo?.userId ?? 0,
    fetchedAt: now,
    stale: false,
    unifiedMode,
    totalBalanceUsdt,
    totalBalanceBtc,
    feeInfo,
    stockAssets,
    stockPositions,
    stockOpenOrders,
    stockOrderHistory,
    stockTransactions,
    earnLends,
    earnInterestRecords,
    earnLendRecords,
    spotBalances,
    spotOpenOrdersCount: Array.isArray(spotOpenOrdersRaw) ? spotOpenOrdersRaw.length : 0,
    smallBalances,
    deposits,
    withdrawals,
    futures,
    unified,
    tradfiAssets:
      tradfiAssetsRaw && typeof tradfiAssetsRaw === "object" && tradfiAssetsRaw.data
        ? (tradfiAssetsRaw.data as Record<string, unknown>)
        : null,
    metrics,
    modules,
  };

  lastSnapshotResult = { snapshot, fx };
  return lastSnapshotResult;
}
