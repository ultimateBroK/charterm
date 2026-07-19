"use client";

import { cn } from "@/lib/utils";

export type CorrelationPanelProps = {
  symbols: string[];
  matrix: Array<Array<number | null>>;
  pairs: Array<{
    a: string;
    b: string;
    pearson: number | null;
    samples: number;
  }>;
  timeframe: string;
  from?: string;
  to?: string;
  className?: string;
};

function corrColor(r: number | null): string {
  if (r == null) return "bg-muted/40 text-muted-foreground";
  if (r >= 0.7) return "bg-emerald-500/40 text-emerald-100";
  if (r >= 0.3) return "bg-emerald-500/20 text-emerald-200";
  if (r > -0.3) return "bg-muted/60 text-muted-foreground";
  if (r > -0.7) return "bg-red-500/20 text-red-200";
  return "bg-red-500/40 text-red-100";
}

export function CorrelationPanel({
  symbols,
  matrix,
  pairs,
  timeframe,
  from,
  to,
  className,
}: CorrelationPanelProps) {
  return (
    <div
      className={cn(
        "w-full max-w-2xl rounded-lg border border-teal-500/20 bg-card/70 px-3 py-2 backdrop-blur",
        className,
      )}
      data-slot="forex-correlation"
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">Correlation</span>
        <span className="opacity-40">·</span>
        <span className="uppercase">{timeframe}</span>
        {from && to ? (
          <>
            <span className="opacity-40">·</span>
            <span>
              {from.slice(0, 10)} → {to.slice(0, 10)}
            </span>
          </>
        ) : null}
      </div>

      <div className="mb-2 overflow-x-auto">
        <table className="w-full min-w-[240px] border-collapse text-[11px]">
          <thead>
            <tr>
              <th className="p-1 text-left text-muted-foreground" />
              {symbols.map((s) => (
                <th key={s} className="p-1 text-center font-medium text-foreground">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {symbols.map((row, i) => (
              <tr key={row}>
                <td className="p-1 font-medium text-foreground">{row}</td>
                {symbols.map((col, j) => {
                  const v = matrix[i]?.[j] ?? (i === j ? 1 : null);
                  return (
                    <td key={col} className="p-0.5">
                      <div
                        className={cn(
                          "rounded px-1 py-0.5 text-center tabular-nums",
                          i === j ? "bg-muted/40 text-muted-foreground" : corrColor(v),
                        )}
                      >
                        {v == null ? "n/a" : v.toFixed(2)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {pairs.slice(0, 6).map((p) => (
          <span
            key={`${p.a}-${p.b}`}
            className={cn(
              "rounded border px-2 py-0.5 text-[11px] tabular-nums",
              p.pearson == null
                ? "border-border text-muted-foreground"
                : p.pearson >= 0
                  ? "border-emerald-500/25 text-emerald-300"
                  : "border-red-500/25 text-red-300",
            )}
          >
            {p.a}/{p.b}{" "}
            {p.pearson == null
              ? "n/a"
              : `${p.pearson >= 0 ? "+" : ""}${p.pearson.toFixed(2)}`}
          </span>
        ))}
      </div>
      <p className="mt-1.5 text-[10px] text-muted-foreground">
        Pearson log-returns (timestamp-aligned) · n/a ≠ r=0 · không suy ra nhân quả.
      </p>
    </div>
  );
}
