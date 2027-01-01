import type {
  Mt5AccountSummary,
  Mt5Position,
  Mt5HistoryTrade,
  Mt5PendingOrder,
} from "@/lib/mt5/types";
import type { ProprOrder } from "@/lib/propr/types";
export type GateDemoMarket = "cfd" | "futures";
export const baselineSymbols: readonly string[] = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "AUDUSD",
];
export const baselineFuturesSymbols: readonly string[] = [
  "XAU_USDT",
  "BTC_USDT",
  "ETH_USDT",
  "EURUSD_USDT",
  "NAS100_USDT",
];
export const GATE_DEMO_MARKET_STORAGE_KEY = "charterm:gate-demo:market:v1";

export function parseGateDemoMarket(raw?: string | null): GateDemoMarket {
  return raw === "futures" || raw === "perp" || raw === "perps" ? "futures" : "cfd";
}

export function gateDemoFeedSource(
  market: GateDemoMarket,
): "gate-tradfi" | "gate-futures" {
  return market === "futures" ? "gate-futures" : "gate-tradfi";
}

const CFD_TO_FUTURES_MAP: Readonly<Record<string, string>> = {
  XAUUSD: "XAU_USDT",
  XAGUSD: "XAG_USDT",
  XPTUSD: "XPT_USDT",
  XPDUSD: "XPD_USDT",
  XCU: "XCU_USDT",
  XAL: "XAL_USDT",
  XNI: "XNI_USDT",
  XPB: "XPB_USDT",
  EURUSD: "EURUSD_USDT",
  GBPUSD: "GBPUSD_USDT",
  NAS100: "NAS100_USDT",
  US500: "SPX500_USDT",
  US30: "US30_USDT",
  GER40: "GER40_USDT",
  UK100: "UK100_USDT",
  JPN225: "JPN225_USDT",
  HK50: "HK50_USDT",
  AUS200: "AUS200_USDT",
  US2000: "US2000_USDT",
  KR200: "KR200_USDT",
  XTIUSD: "CL_USDT",
  XBRUSD: "BZ_USDT",
  NG: "NG_USDT",
  BTCUSD: "BTC_USDT",
  ETHUSD: "ETH_USDT",
  SOLUSD: "SOL_USDT",
  NVDA: "NVDA_USDT",
  AAPL: "AAPL_USDT",
  TSLA: "TSLA_USDT",
  MSFT: "MSFT_USDT",
  ORCL: "ORCL_USDT",
};

const FUTURES_TO_CFD_MAP: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(CFD_TO_FUTURES_MAP).map(([cfd, perp]) => [perp, cfd]),
);

export function mapDemoSymbolBetweenMarkets(
  symbol: string,
  target: GateDemoMarket,
): string {
  const upper = symbol.trim().toUpperCase();
  if (target === "futures") {
    if (upper.endsWith("_USDT")) return upper;
    return CFD_TO_FUTURES_MAP[upper] ?? "XAU_USDT";
  }
  if (!upper.endsWith("_USDT")) return upper;
  return FUTURES_TO_CFD_MAP[upper] ?? "XAUUSD";
}

export function formatDemoSymbol(symbol: string): string {
  return symbol.replace(/_/g, "");
}
export type Instrument = string;
// Only legacy orders predate the digits field.
export const digits = (s: Instrument) => (s === "XAUUSD" ? 2 : 5);
export function scaled(input: string, precision = 2) {
  const text = input.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(text)) return 0;
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > precision) return 0;
  const n = Number(whole + fraction.padEnd(precision, "0"));
  return Number.isSafeInteger(n) ? n : 0;
}

export type Ticket = {
  symbol: Instrument;
  side: "buy" | "sell";
  size: number;
  stop?: boolean;
  limit: number | null;
  sl: number | null;
  tp: number | null;
};
export type Order = Ticket & { digits?: number; id: number; placed: number };
type Position = Order & {
  be_swap?: number;
  entry: number;
  opened: number;
  fee: number;
  swap: number;
};
export type Account = {
  revision: number;
  initial: number;
  leverage: number;
  settings?: Record<string, number>;
  next: number;
  pending: Order[];
  positions: Position[];
  history: (Position & {
    exit: number;
    closed: number;
    reason: string;
    gross: number;
  })[];
};
export type Quote = {
  symbol: Instrument;
  bid: number;
  ask: number;
  at: number;
  serverAt?: number;
  change?: number | null;
  changeAmount?: number | null;
  openPrice?: number | null;
  prevClose?: number | null;
  last?: number | null;
  mark?: number | null;
  index?: number | null;
  fundingRate?: number | null;
  category?: string | null;
  high?: number | null;
  low?: number | null;
  until?: number | null;
  reopens?: number | null;
  mode: string;
  open: boolean;
};
export type Spec = {
  symbol: Instrument;
  digits: number;
  contract: number;
  currency: string;
  fx: number;
  minimumFee: number;
  percentage: boolean;
  fee: number;
  long: number;
  short: number;
  triple: number;
  offset: number;
  min: number;
  max: number;
  step: number;
  distance: number;
  leverage: number;
  leverages: number[];
  hedge: number;
  fetched: number;
  feePct?: boolean;
  fundingRate?: number | null;
  fundingIntervalSec?: number | null;
  market?: GateDemoMarket;
  quantoMultiplier?: string | null;
};
export type Snapshot = {
  market?: GateDemoMarket;
  marks?: Record<number, { exit: number; gross: number; live: boolean }>;
  account: Account;
  spec: Spec;
  specs?: Record<string, Spec>;
  quote: Quote | null;
  live: boolean;
  now: number;
  totals: {
    balance: number;
    equity: number;
    used: number;
    free: number;
    realized: number;
    floating: number;
  } | null;
};
export function demoSpecFor(
  snapshot: Snapshot | undefined,
  symbol: string,
): Spec | null {
  if (!snapshot) return null;
  return (
    snapshot.specs?.[symbol] ??
    (snapshot.spec?.symbol === symbol ? snapshot.spec : null)
  );
}
export type Command =
  | {
      action: "modify";
      id: number;
      sl: number | null;
      tp: number | null;
      limit: number | null;
    }
  | { action: "leverage"; leverage: number }
  | { action: "balance"; balance: number }
  | { action: "clear_history"; keep_balance: boolean }
  | { action: "place"; ticket: Ticket }
  | { action: "partial_close"; id: number; size: number }
  | { action: "close_all" | "cancel_all" }
  | { action: "cancel" | "close"; id: number }
  | { action: "reset"; initial: number; leverage: number };
export function leverage(a: Account, s: Spec) {
  return (
    a.settings?.[s.symbol] ??
    (s.leverages.includes(a.leverage) ? a.leverage : s.leverage)
  );
}
// Same units as the Rust ledger. Round only once, half cents away from zero.
export function contractCents(
  s: Spec,
  ticks: number,
  size: number,
  divisor = 1,
) {
  if (!Number.isSafeInteger(ticks) || !Number.isSafeInteger(size)) return 0;
  const precision = s.digits ?? digits(s.symbol);
  const num =
    BigInt(Math.abs(ticks)) *
    BigInt(size) *
    BigInt(s.contract ?? 10 ** precision) *
    BigInt(s.fx ?? 1e8) *
    100n;
  const den =
    10n ** BigInt(precision) * 100000000n * BigInt(Math.round(divisor * 100));
  return Math.sign(ticks) * Number((num + den / 2n) / den);
}
/** The Gate ledger charges commission once. Both fee and swap already reflect partial exits. */
export function demoBreakEvenTicks(
  spec: Spec,
  position: Pick<Position, "side" | "entry" | "size" | "fee" | "swap">,
): number | null {
  const { side, entry, size, fee, swap } = position;
  const precision = spec.digits ?? digits(spec.symbol);
  const contract = spec.contract ?? 10 ** precision;
  const fx = spec.fx ?? 1e8;
  if (![entry, size, fee, swap, precision, contract, fx].every(Number.isSafeInteger) ||
      entry <= 0 || size <= 0 || contract <= 0 || fx <= 0 || precision < 0 || precision > 8) return null;

  // Invert contractCents before rounding. One tick can be worth less than a cent.
  const cost = (BigInt(fee) - BigInt(swap)) * 10n ** BigInt(precision) * 100000000n;
  const tickValue = BigInt(size) * BigInt(contract) * BigInt(fx);
  // BigInt division truncates toward zero, which already rounds credits toward safety.
  const offset = Number(cost > 0n ? (cost + tickValue - 1n) / tickValue : cost / tickValue);
  const target = entry + (side === "buy" ? offset : -offset);
  return target >= 1 && target <= 100_000_000 ? target : null;
}

export function canSetDemoBreakEven(
  position: Pick<Position, "side" | "sl">,
  target: number | null,
  exit: number,
  distance: number,
): target is number {
  const dir = position.side === "buy" ? 1 : -1;
  return target !== null && exit > 0 && (exit - target) * dir >= Math.max(1, distance) &&
    (!position.sl || (target - position.sl) * dir > 0);
}

export type OrderSizeUnit = "lots" | "value" | "cost";

function alignLotDown(value: number, min: number, step: number): number {
  if (value < min || step <= 0) return min;
  return min + Math.floor((value - min) / step) * step;
}

/**
 * Per-symbol maximum order volume (in hundredths of a lot) for demo accounts.
 * Mirrors Rust `Spec::demo_max()` so frontend and backend enforce identical caps.
 */
export function demoMaxLot(
  spec: Pick<Spec, "symbol" | "contract" | "min" | "max" | "step">,
): number {
  const sym = spec.symbol.toUpperCase();
  const contract = spec.contract ?? 0;
  let target: number;
  if (
    sym.startsWith("XAU") ||
    sym.startsWith("XAG") ||
    sym.startsWith("XPT") ||
    sym.startsWith("XPD") ||
    sym.startsWith("BTC")
  ) {
    target = 10_000; // 100.00 lots
  } else if (contract >= 50_000) {
    target = 20_000; // 200.00 lots (standard FX)
  } else if (
    contract >= 1_000 ||
    sym.startsWith("ETH") ||
    sym.startsWith("SOL") ||
    contract > 100
  ) {
    target = 50_000; // 500.00 lots (energy/commodities/major crypto CFDs)
  } else {
    target = 100_000; // 1000.00 lots (indices/equities/small contracts)
  }
  return alignLotDown(Math.max(spec.max, target), spec.min, spec.step);
}

/** Quick-select lot presets scaled to the symbol's demo max and aligned to step. */
export function demoLotPresets(
  spec: Pick<Spec, "min" | "step">,
  maximum: number,
): number[] {
  const candidates =
    maximum <= 100
      ? [
          spec.min,
          spec.min + 4 * spec.step,
          spec.min + 9 * spec.step,
          spec.min + 49 * spec.step,
        ]
      : maximum <= 10_000
        ? [10, 50, 100, 500]
        : maximum <= 20_000
          ? [10, 100, 500, 1_000]
          : [100, 500, 1_000, 5_000];
  return Array.from(
    new Set(
      candidates
        .map((n) => Math.min(maximum, Math.max(spec.min, n)))
        .map((n) => alignLotDown(n, spec.min, spec.step)),
    ),
  ).filter((n) => n >= spec.min && n <= maximum);
}

export function feeCents(s: Spec, size: number, entry?: number) {
  if (s.feePct && entry && entry > 0) {
    const notional = contractCents(s, entry, size);
    return Math.max(s.minimumFee ?? 0, Math.round((notional * s.fee) / 1e6));
  }
  return Math.max(s.minimumFee ?? 0, Math.round((s.fee * size) / 1e6));
}

// Convert a USD notional value or margin cost target into a valid stepped lot size (hundredths of a lot).
export function lotSizeFromUsd(
  s: Spec,
  entry: number,
  lev: number,
  targetCents: number,
  unit: Exclude<OrderSizeUnit, "lots">,
  maximum: number,
) {
  if (!Number.isFinite(targetCents) || targetCents <= 0 || !entry || lev <= 0) {
    return 0;
  }
  const divisor = unit === "cost" ? lev : 1;
  const perOneLot = contractCents(s, entry, 100, divisor);
  if (perOneLot <= 0) return 0;
  const rawLots = Math.floor((targetCents * 100) / perOneLot);
  if (rawLots < s.min) return 0;
  const capped = Math.min(maximum, rawLots);
  const stepped = s.min + Math.floor((capped - s.min) / s.step) * s.step;
  if (unit === "cost") {
    // Ensure margin + commission never exceeds the targeted margin budget.
    let candidate = stepped;
    while (candidate >= s.min) {
      if (contractCents(s, entry, candidate, lev) + feeCents(s, candidate, entry) <= targetCents) {
        return candidate;
      }
      candidate -= s.step;
    }
    return 0;
  }
  return stepped;
}

// Compute lot size (hundredths of a lot) so stop-loss loss + round-trip commission <= equity * riskPct%.
export function lotSizeFromRisk(
  s: Spec,
  entry: number,
  sl: number,
  equityCents: number,
  riskPct: number,
  lev: number,
  freeMarginCents: number,
  maximum: number,
): number {
  if (
    !Number.isFinite(entry) ||
    !Number.isFinite(sl) ||
    !Number.isFinite(equityCents) ||
    !Number.isFinite(riskPct) ||
    entry <= 0 ||
    sl <= 0 ||
    entry === sl ||
    equityCents <= 0 ||
    riskPct <= 0 ||
    lev <= 0
  ) {
    return 0;
  }
  const distTicks = Math.abs(entry - sl);
  const riskBudgetCents = Math.floor((equityCents * riskPct) / 100);
  if (riskBudgetCents <= 0) return 0;

  const lossPerLotCents = contractCents(s, distTicks, 100);
  if (lossPerLotCents <= 0) return 0;

  const rawLots = Math.floor((riskBudgetCents * 100) / lossPerLotCents);
  if (rawLots < s.min) return 0;

  const capped = Math.min(maximum, rawLots);
  let candidate = s.min + Math.floor((capped - s.min) / s.step) * s.step;
  while (candidate >= s.min) {
    const slLoss = contractCents(s, distTicks, candidate) + feeCents(s, candidate, entry);
    const marginNeeded = contractCents(s, entry, candidate, lev) + feeCents(s, candidate, entry);
    if (slLoss <= riskBudgetCents && (freeMarginCents <= 0 || marginNeeded <= freeMarginCents)) {
      return candidate;
    }
    candidate -= s.step;
  }
  return 0;
}

export function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return days > 0
    ? `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`
    : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

// Estimate single-position counterparty liquidation price at Gate CFD's 50% stop-out level:
// Equity + deltaPnl = 0.5 * usedMargin  =>  deltaPnl = 0.5 * usedMargin - equity.
export function estimateDemoLiqPrice(
  s: Spec,
  isBuy: boolean,
  entryTicks: number,
  markTicks: number,
  size: number,
  equityCents: number,
  usedMarginCents: number,
): number | null {
  if (!entryTicks || !markTicks || size <= 0 || usedMarginCents <= 0) return null;
  const precision = s.digits ?? digits(s.symbol);
  const contract = s.contract ?? 10 ** precision;
  const fx = s.fx ?? 1e8;
  // Value in USD cents of 1 price tick for `size` (hundredths of a lot).
  const centsPerTick = (size * contract * fx * 100) / (10 ** precision * 1e8 * 100);
  if (!Number.isFinite(centsPerTick) || centsPerTick <= 0) return null;
  const stopOutEquity = usedMarginCents * 0.5;
  const neededDeltaCents = stopOutEquity - equityCents;
  const deltaTicks = neededDeltaCents / centsPerTick;
  const liqTicks = markTicks + (isBuy ? deltaTicks : -deltaTicks);
  if (!Number.isFinite(liqTicks) || liqTicks <= 0) return null;
  return Math.round(liqTicks);
}

export function overnight(
  s: Spec,
  buy: boolean,
  size: number,
  opposite: number,
) {
  const rate = buy ? s.long : s.short;
  if (!s.percentage) return contractCents(s, rate, size, 1e6);
  const num =
    BigInt(Math.abs(rate)) *
    BigInt(size) *
    BigInt(s.contract) *
    BigInt(s.fx) *
    BigInt(opposite);
  const den = 10n ** BigInt(s.digits) * 100000000n * 36000n * 1000000n;
  return Math.sign(rate) * Number((num + den / 2n) / den);
}
const iso = (t: number) => new Date(t).toISOString();
const px = (o: Order, n: number | null) =>
  (n ?? 0) / 10 ** (o.digits ?? digits(o.symbol));
const side = (o: Order) =>
  o.side === "buy" ? ("BUY" as const) : ("SELL" as const);
const trade = (p: Position) => ({
  ticket: p.id,
  symbol: p.symbol,
  type: side(p),
  volume: p.size / 100,
  openPrice: px(p, p.entry),
  sl: px(p, p.sl),
  tp: px(p, p.tp),
  swap: p.swap / 100,
  commission: -p.fee / 100,
  openTime: iso(p.opened),
});
export function adaptDemo(data?: Snapshot) {
  const t = data?.totals,
    a = data?.account,
    q = data?.quote;
  const isFutures = data?.market === "futures" || data?.spec?.market === "futures";
  const account: Mt5AccountSummary | null =
    data && t && a
      ? {
          login: 0,
          broker: isFutures ? "Gate Futures" : "Gate TradFi",
          server: "gate-demo",
          currency: isFutures ? "USDT" : "USD",
          name: isFutures ? "Demo Futures" : "Demo Trading",
          balance: t.balance / 100,
          equity: t.equity / 100,
          margin: t.used / 100,
          freeMargin: t.free / 100,
          marginLevel: t.used ? (t.equity * 100) / t.used : 0,
          floatingProfit: t.floating / 100,
          leverage: leverage(a, data.spec),
          isLive: false,
          initialBalance: a.initial / 100,
          totalRealizedProfit: t.realized / 100,
          lastUpdated: iso(q?.at ?? data.now),
        }
      : null;
  const positions: Mt5Position[] =
    a && data
      ? a.positions.flatMap((p) => {
          const mark = data.marks?.[p.id];
          if (!mark && (!q || (q.symbol && q.symbol !== p.symbol))) return [];

          const buy = p.side === "buy",
            exit = mark?.exit ?? (buy ? q!.bid : q!.ask);
          return {
            ...trade(p),
            currentPrice: px(p, exit),
            profit:
              (mark?.gross ??
                contractCents(
                  data.spec,
                  (exit - p.entry) * (buy ? 1 : -1),
                  p.size,
                )) / 100,
          };
        })
      : [];
  const history: Mt5HistoryTrade[] =
    a?.history.map((p) => ({
      ...trade(p),
      closePrice: px(p, p.exit),
      closeTime: iso(p.closed),
      profit: p.gross / 100,
      comment: p.reason,
    })) ?? [];
  const pendingOrders: Mt5PendingOrder[] =
    a?.pending.map((o) => ({
      id: String(o.id),
      symbol: o.symbol,
      side: side(o),
      orderType: o.stop ? "stop_market" : "limit",
      volume: o.size / 100,
      price: px(o, o.limit),
      sl: px(o, o.sl),
      tp: px(o, o.tp),
      createdAt: iso(o.placed),
    })) ?? [];
  // The existing dock uses this shape solely to render its Orders tab.
  const orders: ProprOrder[] =
    a?.pending.map((o) => ({
      orderId: String(o.id),
      intentId: String(o.id),
      accountId: "demo",
      exchange: "Gate",
      productType: isFutures ? "PERP" : "CFD",
      asset: o.symbol,
      base: isFutures ? "unit" : "lot",
      quote: isFutures ? "USDT" : "USD",
      type: o.stop ? "stop_market" : "limit",
      side: o.side,
      positionSide: o.side === "buy" ? "long" : "short",
      timeInForce: "GTC",
      status: "open",
      quantity: String(o.size / 100),
      price: String(px(o, o.limit)),
      reduceOnly: false,
      closePosition: false,
      cumulativeQuantity: "0",
      cumulativeQuote: "0",
      createdAt: iso(o.placed),
      updatedAt: iso(o.placed),
    })) ?? [];
  return { account, positions, history, pendingOrders, orders };
}
