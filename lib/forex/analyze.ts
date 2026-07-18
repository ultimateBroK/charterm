export type OhlcBar = {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type ForexAnalysis = {
  last: number;
  open: number;
  high: number;
  low: number;
  change: number;
  changePct: number;
  range: number;
  rangePct: number;
  sma: number;
  volatilityPct: number;
  trend: "up" | "down" | "sideways";
  bars: number;
};

function mean(values: number[]) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdev(values: number[]) {
  if (values.length < 2) return 0;
  const m = mean(values);
  const v = mean(values.map((x) => (x - m) ** 2));
  return Math.sqrt(v);
}

/** Compute simple technical summary from OHLC closes. */
export function analyzeBars(bars: OhlcBar[]): ForexAnalysis | null {
  if (bars.length === 0) return null;
  const closes = bars.map((b) => b.close);
  const highs = bars.map((b) => b.high);
  const lows = bars.map((b) => b.low);
  const first = bars[0]!;
  const lastBar = bars[bars.length - 1]!;
  const last = lastBar.close;
  const open = first.open;
  const high = Math.max(...highs);
  const low = Math.min(...lows);
  const change = last - open;
  const changePct = open !== 0 ? (change / open) * 100 : 0;
  const range = high - low;
  const rangePct = low !== 0 ? (range / low) * 100 : 0;
  const smaWindow = Math.min(20, closes.length);
  const sma = mean(closes.slice(-smaWindow));
  const returns: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const prev = closes[i - 1]!;
    if (prev !== 0) returns.push((closes[i]! - prev) / prev);
  }
  const volatilityPct = stdev(returns) * 100;
  let trend: ForexAnalysis["trend"] = "sideways";
  if (changePct > 0.15) trend = "up";
  else if (changePct < -0.15) trend = "down";

  return {
    last,
    open,
    high,
    low,
    change,
    changePct,
    range,
    rangePct,
    sma,
    volatilityPct,
    trend,
    bars: bars.length,
  };
}

export function formatPrice(value: number, decimals: number) {
  return Number(value.toFixed(decimals));
}
