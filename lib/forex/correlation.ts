import type { OhlcBar } from "./analyze";

export type CorrelationPair = {
  a: string;
  b: string;
  /** null when sample too small or zero variance (not the same as r=0) */
  pearson: number | null;
  samples: number;
};

export type CorrelationMatrix = {
  symbols: string[];
  /** Diagonal 1; off-diagonal null when undefined */
  matrix: Array<Array<number | null>>;
  pairs: CorrelationPair[];
  method: "log_return_pearson";
  note: string;
  alignedBars: number;
};

function logReturns(closes: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const prev = closes[i - 1]!;
    const cur = closes[i]!;
    if (prev > 0 && cur > 0) out.push(Math.log(cur / prev));
  }
  return out;
}

function pearson(x: number[], y: number[]): number | null {
  const n = Math.min(x.length, y.length);
  if (n < 3) return null;
  const xs = x.slice(-n);
  const ys = y.slice(-n);
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i]! - mx;
    const b = ys[i]! - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  if (den === 0) return null;
  return num / den;
}

/**
 * Align series by shared timestamps (exact match after sorting).
 * Drops bars that don't appear in every series.
 */
export function alignClosesByTimestamp(
  seriesList: Array<{ symbol: string; bars: OhlcBar[] }>,
  options?: { toleranceMs?: number },
): { symbols: string[]; closes: number[][]; timestamps: number[] } | null {
  if (seriesList.length < 2) return null;

  const toleranceMs = options?.toleranceMs ?? 0;
  const symbols = seriesList.map((s) => s.symbol);

  // Build maps timestamp → close per series
  const maps = seriesList.map((s) => {
    const m = new Map<number, number>();
    for (const b of s.bars) {
      m.set(b.timestamp, b.close);
    }
    return m;
  });

  // Use first series timestamps as base; require match in all others
  const base = [...seriesList[0]!.bars].sort((a, b) => a.timestamp - b.timestamp);
  const timestamps: number[] = [];
  const closes: number[][] = seriesList.map(() => []);

  for (const bar of base) {
    const ts = bar.timestamp;
    const row: number[] = [];
    let ok = true;
    for (let i = 0; i < maps.length; i++) {
      const map = maps[i]!;
      let close = map.get(ts);
      if (close === undefined && toleranceMs > 0) {
        // nearest within tolerance
        let best: number | undefined;
        let bestDist = Infinity;
        for (const [t, c] of map) {
          const d = Math.abs(t - ts);
          if (d <= toleranceMs && d < bestDist) {
            bestDist = d;
            best = c;
          }
        }
        close = best;
      }
      if (close === undefined) {
        ok = false;
        break;
      }
      row.push(close);
    }
    if (!ok) continue;
    timestamps.push(ts);
    for (let i = 0; i < row.length; i++) {
      closes[i]!.push(row[i]!);
    }
  }

  if (timestamps.length < 5) return null;
  return { symbols, closes, timestamps };
}

/** @deprecated Use alignClosesByTimestamp — index align is wrong across gaps */
export function alignClosesByIndex(
  seriesList: Array<{ symbol: string; bars: OhlcBar[] }>,
): { symbols: string[]; closes: number[][] } | null {
  const aligned = alignClosesByTimestamp(seriesList);
  if (!aligned) return null;
  return { symbols: aligned.symbols, closes: aligned.closes };
}

export function computeCorrelationMatrix(
  seriesList: Array<{ symbol: string; bars: OhlcBar[] }>,
  options?: { toleranceMs?: number },
): CorrelationMatrix | { error: string } {
  const aligned = alignClosesByTimestamp(seriesList, options);
  if (!aligned) {
    return {
      error:
        "Cần ≥2 series với ≥5 nến timestamp chung để tính correlation (align theo thời gian).",
    };
  }
  const { symbols, closes, timestamps } = aligned;
  const returns = closes.map(logReturns);
  const n = symbols.length;
  const matrix: Array<Array<number | null>> = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : null)),
  );
  const pairs: CorrelationPair[] = [];

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const r = pearson(returns[i]!, returns[j]!);
      const samples = Math.min(returns[i]!.length, returns[j]!.length);
      const val = r == null ? null : Number(r.toFixed(4));
      matrix[i]![j] = val;
      matrix[j]![i] = val;
      pairs.push({
        a: symbols[i]!,
        b: symbols[j]!,
        pearson: val,
        samples,
      });
    }
  }

  // Sort by |r| descending; nulls last
  pairs.sort((a, b) => {
    if (a.pearson == null && b.pearson == null) return 0;
    if (a.pearson == null) return 1;
    if (b.pearson == null) return -1;
    return Math.abs(b.pearson) - Math.abs(a.pearson);
  });

  return {
    symbols,
    matrix,
    pairs,
    method: "log_return_pearson",
    alignedBars: timestamps.length,
    note: `Pearson log-return on ${timestamps.length} timestamp-aligned bars. null = undefined (n<3 or zero variance), not r=0. Not causal.`,
  };
}

export function correlationModelBrief(m: CorrelationMatrix): string {
  const top = m.pairs
    .slice(0, 6)
    .map((p) =>
      p.pearson == null
        ? `${p.a}/${p.b}=n/a`
        : `${p.a}/${p.b}=${p.pearson}`,
    )
    .join(" · ");
  return `Correlation ${m.symbols.join(",")} n=${m.alignedBars} | ${top}`;
}
