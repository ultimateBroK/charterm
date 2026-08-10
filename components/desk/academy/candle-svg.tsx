import type { CandlePatternId } from "@/lib/academy";

type Candle = { o: number; h: number; l: number; c: number };

type CandleArt = {
  candles: Candle[];
  /** Expected move after the pattern; renders a small arrow. */
  expect?: "up" | "down";
};

/**
 * Hand-tuned candle shapes (o/h/l/c in 0..100, low = low price).
 * Used by the <CandlePatternSvg /> renderer below.
 */
const CANDLE_ART: Record<CandlePatternId, CandleArt> = {
  marubozu: {
    candles: [{ o: 15, h: 15, l: 88, c: 88 }],
    expect: "up",
  },
  doji: { candles: [{ o: 50, h: 92, l: 10, c: 52 }] },
  "spinning-top": { candles: [{ o: 45, h: 86, l: 14, c: 56 }] },
  hammer: {
    candles: [{ o: 48, h: 62, l: 12, c: 56 }],
    expect: "up",
  },
  "inverted-hammer": {
    candles: [{ o: 46, h: 90, l: 42, c: 55 }],
    expect: "up",
  },
  "hanging-man": {
    candles: [{ o: 48, h: 62, l: 12, c: 56 }],
    expect: "down",
  },
  "shooting-star": {
    candles: [{ o: 46, h: 90, l: 42, c: 55 }],
    expect: "down",
  },
  "bullish-engulfing": {
    candles: [
      { o: 60, h: 72, l: 32, c: 42 },
      { o: 35, h: 76, l: 30, c: 70 },
    ],
    expect: "up",
  },
  "bearish-engulfing": {
    candles: [
      { o: 40, h: 66, l: 30, c: 58 },
      { o: 65, h: 76, l: 28, c: 35 },
    ],
    expect: "down",
  },
  "piercing-line": {
    candles: [
      { o: 72, h: 78, l: 22, c: 26 },
      { o: 32, h: 62, l: 26, c: 56 },
    ],
    expect: "up",
  },
  "dark-cloud-cover": {
    candles: [
      { o: 30, h: 78, l: 26, c: 72 },
      { o: 80, h: 86, l: 42, c: 46 },
    ],
    expect: "down",
  },
  "morning-star": {
    candles: [
      { o: 66, h: 72, l: 24, c: 26 },
      { o: 32, h: 48, l: 22, c: 36 },
      { o: 36, h: 74, l: 30, c: 68 },
    ],
    expect: "up",
  },
  "evening-star": {
    candles: [
      { o: 32, h: 70, l: 26, c: 66 },
      { o: 64, h: 82, l: 56, c: 72 },
      { o: 66, h: 74, l: 28, c: 32 },
    ],
    expect: "down",
  },
  harami: {
    candles: [
      { o: 26, h: 74, l: 22, c: 68 },
      { o: 46, h: 60, l: 40, c: 56 },
    ],
    expect: "up",
  },
  "three-white-soldiers": {
    candles: [
      { o: 28, h: 52, l: 24, c: 48 },
      { o: 44, h: 66, l: 40, c: 62 },
      { o: 58, h: 84, l: 54, c: 80 },
    ],
    expect: "up",
  },
  "three-black-crows": {
    candles: [
      { o: 72, h: 76, l: 48, c: 52 },
      { o: 56, h: 60, l: 34, c: 38 },
      { o: 42, h: 46, l: 18, c: 22 },
    ],
    expect: "down",
  },
};

function candleX(i: number, n: number): number {
  if (n === 1) return 120;
  if (n === 2) return 70 + i * 100;
  return 40 + i * 80;
}

/**
 * Renders a candlestick pattern from the CANDLE_ART table.
 * viewBox 0 0 240 120; body width 26, wick strokeWidth 2.5.
 */
export function CandlePatternSvg({ pattern }: { pattern: CandlePatternId }) {
  const art = CANDLE_ART[pattern];
  const n = art.candles.length;

  return (
    <svg
      viewBox="0 0 240 120"
      className="h-28 w-full max-w-[260px]"
      role="img"
      aria-label={`Candlestick pattern: ${pattern}`}
    >
      {/* baseline */}
      <line x1="20" y1="112" x2="220" y2="112" className="stroke-border/60" strokeWidth="1" />
      {art.candles.map((cd, i) => {
        const x = candleX(i, n);
        const up = cd.c >= cd.o;
        const color = up ? "text-emerald-500" : "text-rose-500";
        const yO = 10 + (100 - cd.o);
        const yC = 10 + (100 - cd.c);
        const yH = 10 + (100 - cd.h);
        const yL = 10 + (100 - cd.l);
        const bodyTop = Math.min(yO, yC);
        const bodyH = Math.max(Math.abs(yO - yC), 3);
        return (
          <g key={i} className={color}>
            <line x1={x} y1={yH} x2={x} y2={yL} stroke="currentColor" strokeWidth="2.5" />
            <rect
              x={x - 13}
              y={bodyTop}
              width="26"
              height={bodyH}
              rx="2"
              fill="currentColor"
              opacity={up ? 0.95 : 0.9}
            />
          </g>
        );
      })}
      {art.expect ? (
        <g className="text-foreground/70">
          {art.expect === "up" ? (
            <path d="M 214 40 L 228 54 M 228 40 L 214 54" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
          ) : (
            <path d="M 214 80 L 228 66 M 228 80 L 214 66" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
          )}
        </g>
      ) : null}
    </svg>
  );
}
