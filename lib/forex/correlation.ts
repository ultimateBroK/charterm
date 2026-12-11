import type { OhlcBar } from "./analyze";
import { getChartermCore } from "./native-core";

export type CorrelationPair = {
  a: string;
  b: string;
  /** null when sample too small or zero variance (not the same as r=0) */
  pearson: number | null;
  samples: number;
  /** Real rolling Pearson series across aligned return sub-windows (up to 12 points) */
  rolling?: number[];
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
    if (Number.isFinite(prev) && Number.isFinite(cur) && prev > 0 && cur > 0) {
      out.push(Math.log(cur / prev));
    }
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

function rollingPearsonSeries(
  x: number[],
  y: number[],
  maxPoints = 12,
): number[] | undefined {
  const n = Math.min(x.length, y.length);
  if (n < 18) return undefined;
  const xs = x.slice(-n);
  const ys = y.slice(-n);
  const win = Math.max(6, Math.floor(n / 3));
  const span = n - win;
  if (span < 2) return undefined;

  const points: number[] = [];
  const count = Math.min(maxPoints, span + 1);
  for (let k = 0; k < count; k++) {
    const start = Math.round((k * span) / (count - 1));
    const r = pearson(xs.slice(start, start + win), ys.slice(start, start + win));
    if (r != null) points.push(Number(r.toFixed(3)));
  }
  return points.length >= 3 ? points : undefined;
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

export function computeCorrelationMatrixTs(
  seriesList: Array<{ symbol: string; bars: OhlcBar[] }>,
  options?: { toleranceMs?: number },
): CorrelationMatrix | { error: string } {
  const aligned = alignClosesByTimestamp(seriesList, options);
  if (!aligned) {
    return {
      error:
        "Need ≥2 series with ≥5 common timestamp bars to compute correlation (time-aligned).",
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
      const rolling = rollingPearsonSeries(returns[i]!, returns[j]!);
      matrix[i]![j] = val;
      matrix[j]![i] = val;
      pairs.push({
        a: symbols[i]!,
        b: symbols[j]!,
        pearson: val,
        samples,
        ...(rolling ? { rolling } : {}),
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

export function computeCorrelationMatrix(
  seriesList: Array<{ symbol: string; bars: OhlcBar[] }>,
  options?: { toleranceMs?: number },
): CorrelationMatrix | { error: string } {
  const core = getChartermCore();
  if (core && seriesList.length >= 2) {
    try {
      const payload = JSON.stringify({
        series: seriesList.map((s) => ({
          symbol: s.symbol,
          timestamps: s.bars.map((b) => b.timestamp),
          closes: s.bars.map((b) => b.close),
        })),
        toleranceMs: options?.toleranceMs ?? 0,
      });
      const buf = Buffer.from(payload);
      const ptr = core.symbols.charterm_correlation_matrix(
        core.ffi.ptr(buf),
        BigInt(buf.length),
      );
      if (ptr) {
        let raw: string;
        try {
          raw = new core.ffi.CString(ptr).toString();
        } finally {
          core.symbols.charterm_free_string(ptr);
        }
        const parsed = JSON.parse(raw) as
          | CorrelationMatrix
          | { error: string }
          | { ffiError: string };
        if (parsed && typeof parsed === "object" && "ffiError" in parsed) {
          throw new Error(parsed.ffiError);
        }
        return parsed;
      }
    } catch {
      // Fall back silently to TypeScript implementation
    }
  }
  return computeCorrelationMatrixTs(seriesList, options);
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
