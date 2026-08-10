import type { ChartPatternId } from "@/lib/academy";

type Pt = [number, number];

type GuideKind = "resistance" | "support" | "neckline";

type ChartArt = {
  points: Pt[];
  guides?: { x1: number; y1: number; x2: number; y2: number; kind: GuideKind }[];
  expect?: "up" | "down";
};

/** Hand-tuned price paths for classic chart patterns. viewBox 0 0 240 120. */
const CHART_ART: Record<ChartPatternId, ChartArt> = {
  "head-shoulders": {
    points: [
      [20, 78], [32, 40], [48, 48], [62, 16], [78, 48], [92, 40],
      [108, 64], [122, 72], [138, 62], [152, 50], [172, 46], [195, 52],
    ],
    guides: [
      { x1: 20, y1: 48, x2: 220, y2: 48, kind: "neckline" },
    ],
    expect: "down",
  },
  "inverse-head-shoulders": {
    points: [
      [20, 26], [32, 66], [48, 60], [62, 88], [78, 60], [92, 64],
      [108, 38], [124, 32], [140, 44], [156, 52], [175, 54], [195, 44],
    ],
    guides: [
      { x1: 20, y1: 62, x2: 220, y2: 62, kind: "neckline" },
    ],
    expect: "up",
  },
  "double-top": {
    points: [
      [20, 60], [38, 24], [58, 36], [80, 24], [100, 42],
      [120, 62], [140, 68], [162, 56], [185, 74],
    ],
    guides: [{ x1: 20, y1: 36, x2: 220, y2: 36, kind: "neckline" }],
    expect: "down",
  },
  "double-bottom": {
    points: [
      [20, 62], [38, 82], [58, 68], [80, 82], [100, 58],
      [120, 42], [140, 36], [162, 48], [185, 28],
    ],
    guides: [{ x1: 20, y1: 68, x2: 220, y2: 68, kind: "neckline" }],
    expect: "up",
  },
  "triple-top": {
    points: [
      [20, 60], [30, 22], [46, 32], [62, 22], [78, 32], [94, 22],
      [112, 42], [130, 58], [150, 64], [172, 52], [190, 62],
    ],
    guides: [{ x1: 20, y1: 22, x2: 220, y2: 22, kind: "resistance" }],
    expect: "down",
  },
  "triple-bottom": {
    points: [
      [20, 62], [30, 84], [46, 72], [62, 84], [78, 72], [94, 84],
      [112, 64], [130, 44], [150, 38], [172, 50], [190, 32],
    ],
    guides: [{ x1: 20, y1: 84, x2: 220, y2: 84, kind: "support" }],
    expect: "up",
  },
  "ascending-triangle": {
    points: [
      [20, 70], [36, 58], [52, 62], [70, 50], [86, 54], [104, 42],
      [120, 46], [138, 34], [156, 40], [174, 26], [194, 32], [208, 18],
    ],
    guides: [
      { x1: 20, y1: 46, x2: 220, y2: 46, kind: "resistance" },
      { x1: 36, y1: 58, x2: 174, y2: 26, kind: "support" },
    ],
    expect: "up",
  },
  "descending-triangle": {
    points: [
      [20, 34], [36, 46], [52, 40], [70, 54], [86, 48], [104, 62],
      [120, 56], [138, 70], [156, 64], [174, 78], [194, 72], [208, 86],
    ],
    guides: [
      { x1: 20, y1: 60, x2: 220, y2: 60, kind: "support" },
      { x1: 36, y1: 46, x2: 174, y2: 78, kind: "resistance" },
    ],
    expect: "down",
  },
  "symmetrical-triangle": {
    points: [
      [20, 40], [32, 62], [46, 48], [60, 70], [74, 54], [88, 74],
      [102, 60], [116, 78], [130, 66], [142, 82], [156, 72], [170, 86],
      [184, 76], [200, 60],
    ],
    guides: [
      { x1: 32, y1: 62, x2: 170, y2: 86, kind: "resistance" },
      { x1: 20, y1: 40, x2: 156, y2: 72, kind: "support" },
    ],
    expect: "up",
  },
  "bull-flag": {
    points: [
      [20, 70], [36, 56], [52, 60], [68, 44], [84, 48], [100, 32],
      [112, 40], [128, 44], [144, 38], [160, 44], [176, 38], [192, 26], [206, 18],
    ],
    guides: [
      { x1: 112, y1: 42, x2: 176, y2: 40, kind: "resistance" },
      { x1: 112, y1: 34, x2: 176, y2: 32, kind: "support" },
    ],
    expect: "up",
  },
  "bear-flag": {
    points: [
      [20, 34], [36, 48], [52, 44], [68, 60], [84, 56], [100, 70],
      [112, 62], [128, 58], [144, 64], [160, 58], [176, 64], [192, 78], [206, 86],
    ],
    guides: [
      { x1: 112, y1: 62, x2: 176, y2: 64, kind: "resistance" },
      { x1: 112, y1: 54, x2: 176, y2: 56, kind: "support" },
    ],
    expect: "down",
  },
  "rising-wedge": {
    points: [
      [20, 70], [36, 52], [52, 58], [70, 40], [86, 46], [104, 32],
      [120, 38], [138, 26], [156, 34], [174, 24], [190, 32], [206, 40],
    ],
    guides: [
      { x1: 20, y1: 70, x2: 174, y2: 24, kind: "support" },
      { x1: 52, y1: 58, x2: 190, y2: 32, kind: "resistance" },
    ],
    expect: "down",
  },
  "falling-wedge": {
    points: [
      [20, 34], [36, 52], [52, 46], [70, 64], [86, 58], [104, 72],
      [120, 66], [138, 78], [156, 72], [174, 80], [190, 72], [206, 60],
    ],
    guides: [
      { x1: 20, y1: 34, x2: 174, y2: 80, kind: "resistance" },
      { x1: 52, y1: 46, x2: 190, y2: 72, kind: "support" },
    ],
    expect: "up",
  },
  rectangle: {
    points: [
      [20, 34], [36, 60], [52, 38], [68, 64], [84, 40], [100, 66],
      [116, 42], [132, 64], [148, 42], [164, 66], [180, 44], [196, 30], [208, 18],
    ],
    guides: [
      { x1: 20, y1: 66, x2: 220, y2: 66, kind: "resistance" },
      { x1: 20, y1: 34, x2: 220, y2: 34, kind: "support" },
    ],
    expect: "up",
  },
  "cup-handle": {
    points: [
      [20, 58], [40, 36], [70, 20], [100, 16], [130, 22], [155, 40],
      [170, 56], [182, 48], [194, 58], [206, 44],
    ],
    guides: [{ x1: 20, y1: 58, x2: 220, y2: 58, kind: "neckline" }],
    expect: "up",
  },
};

const GUIDE_CLASS: Record<GuideKind, string> = {
  resistance: "stroke-rose-400/80",
  support: "stroke-emerald-400/80",
  neckline: "stroke-sky-400/80",
};

export function ChartPatternSvg({ pattern }: { pattern: ChartPatternId }) {
  const art = CHART_ART[pattern];
  return (
    <svg
      viewBox="0 0 240 120"
      className="h-28 w-full max-w-[260px]"
      role="img"
      aria-label={`Chart pattern: ${pattern}`}
    >
      {/* guides */}
      {art.guides?.map((g, i) => (
        <line
          key={i}
          x1={g.x1}
          y1={g.y1}
          x2={g.x2}
          y2={g.y2}
          strokeWidth="1.5"
          strokeDasharray="6 5"
          className={GUIDE_CLASS[g.kind]}
        />
      ))}
      {/* price path */}
      <polyline
        points={art.points.map(([x, y]) => `${x},${y}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="text-foreground/80"
      />
      {art.expect ? (
        <g className="text-emerald-500">
          {art.expect === "up" ? (
            <path d="M 206 30 L 222 46 M 222 30 L 206 46" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
          ) : (
            <path d="M 206 76 L 222 60 M 222 76 L 206 60" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
          )}
        </g>
      ) : null}
    </svg>
  );
}
