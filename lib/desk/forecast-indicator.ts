import type {
  TradingBand,
  TradingBox,
  TradingMarker,
  TradingPane,
  TradingPolyline,
  TradingSegment,
} from "@/lib/charts/types";
import type { IndicatorParams } from "@/lib/desk/indicator-params";

export type ForecastSignalKind = "bull" | "bear" | "neutral";
export type TurningPointSetupKind = "reversal" | "continuation";

export type ForecastBarSignal = {
  index: number;
  time: number;
  pUp: number;
  confidence: number;
  signal: ForecastSignalKind;
};

export type ForecastTrajectoryPoint = {
  step: number;
  time: number;
  p25: number;
  p50: number;
  p75: number;
};

export type ForecastTrajectory = {
  anchorIndex: number;
  anchorTime: number;
  anchorPrice: number;
  points: ForecastTrajectoryPoint[];
  analogCount: number;
  meanSimilarity: number;
};

export type ForecastTurningPoint = {
  barIndex: number;
  time: number;
  direction: ForecastSignalKind;
  setupKind: TurningPointSetupKind;
  probability: number;
  entry: number;
  stop: number;
  target: number;
  rrRatio: number;
};

export type ForecastMetrics = {
  evaluatedBars: number;
  baseRateUp?: number;
  dirAccuracy: number;
  baselineMomentumAccuracy: number;
  brierScore: number;
  pinballLossMean: number;
  baselineRwPinballLoss: number;
  trajP50HitRate?: number;
  signalCount: number;
  signalWinrate: number;
  profitFactor: number;
  maxDrawdownR: number;
  turningPointCount: number;
  turningPointWinrate: number;
  turningPointExpectancyR: number;
};

export type ForecastResult = {
  success: boolean;
  ready: boolean;
  totalBars: number;
  latestPUp: number;
  latestDirection: ForecastSignalKind;
  series: ForecastBarSignal[];
  trajectory: ForecastTrajectory | null;
  turningPoints: ForecastTurningPoint[];
  metrics: ForecastMetrics;
};

export type ForecastChartOverlays = {
  bands: TradingBand[];
  polylines: TradingPolyline[];
  markers: TradingMarker[];
  boxes: TradingBox[];
  segments: TradingSegment[];
  panes: TradingPane[];
};

const EMPTY_OVERLAYS: ForecastChartOverlays = {
  bands: [],
  polylines: [],
  markers: [],
  boxes: [],
  segments: [],
  panes: [],
};

export function buildForecastChartOverlays(
  result: ForecastResult | null | undefined,
  params: IndicatorParams["forecast"],
  isDark: boolean,
  stepSeconds = 900,
): ForecastChartOverlays {
  if (!result || !result.success || !result.ready) {
    return EMPTY_OVERLAYS;
  }

  const mode = params.displayMode;
  const showTrajectory = mode === "all" || mode === "trajectory";
  const showSignalPane = mode === "all" || mode === "signal_pane";
  const showStructure = mode === "all" || mode === "structure";

  const bullColor = isDark ? "#10B981" : "#059669";
  const bearColor = isDark ? "#EF4444" : "#DC2626";
  const neutralAccent = isDark ? "#38BDF8" : "#0284C7";

  const bands: TradingBand[] = [];
  const polylines: TradingPolyline[] = [];
  const markers: TradingMarker[] = [];
  const boxes: TradingBox[] = [];
  const segments: TradingSegment[] = [];
  const panes: TradingPane[] = [];

  if (showTrajectory && result.trajectory && result.trajectory.points.length > 0) {
    const traj = result.trajectory;
    const lastPt = traj.points[traj.points.length - 1]!;
    const isUp = lastPt.p50 >= traj.anchorPrice;
    const stroke = isUp ? bullColor : bearColor;
    const bandFill = isUp
      ? (isDark ? "rgba(16, 185, 129, 0.14)" : "rgba(5, 150, 105, 0.14)")
      : (isDark ? "rgba(239, 68, 68, 0.14)" : "rgba(220, 38, 38, 0.14)");

    const upperData = [
      { time: traj.anchorTime, value: traj.anchorPrice },
      ...traj.points.map((p) => ({ time: p.time, value: p.p75 })),
    ];
    const lowerData = [
      { time: traj.anchorTime, value: traj.anchorPrice },
      ...traj.points.map((p) => ({ time: p.time, value: p.p25 })),
    ];

    bands.push({
      id: "forecast-proj-cone",
      upperData,
      lowerData,
      color: bandFill,
      kind: "cloud",
    });

    polylines.push({
      id: "forecast-proj-median",
      points: [
        { time: traj.anchorTime, price: traj.anchorPrice },
        ...traj.points.map((p, idx) => ({
          time: p.time,
          price: p.p50,
          label:
            idx === traj.points.length - 1
              ? `P50 (${Math.round(result.latestPUp * 100)}%)`
              : undefined,
          labelPosition: (isUp ? "above" : "below") as "above" | "below",
        })),
      ],
      color: stroke,
      lineWidth: 2,
      lineStyle: "solid",
      endpoint: "arrow_right",
      smooth: true,
      kind: "pattern",
    });
  }

  if (showSignalPane && result.series.length > 0) {
    const recentSignals = result.series.filter((s) => s.signal !== "neutral").slice(-40);
    for (const s of recentSignals) {
      const isBull = s.signal === "bull";
      const pct = Math.round((isBull ? s.pUp : 1 - s.pUp) * 100);
      markers.push({
        time: s.time,
        position: isBull ? "belowBar" : "aboveBar",
        color: isBull ? bullColor : bearColor,
        shape: isBull ? "arrowUp" : "arrowDown",
        text: `ML ${pct}%`,
        kind: "signal",
        priority: 7,
      });
    }

    if (params.showSubPane) {
      const hi = Math.round(params.confidenceThreshold * 100);
      const lo = Math.round((1 - params.confidenceThreshold) * 100);
      panes.push({
        id: "forecast-prob",
        label: "ML P(Up) %",
        stretch: 1,
        series: [
          {
            key: "forecast-prob-hist",
            kind: "histogram",
            color: neutralAccent,
            data: result.series.map((s) => {
              const pct = s.pUp * 100;
              return {
                time: s.time,
                value: pct,
                color:
                  s.pUp >= params.confidenceThreshold
                    ? bullColor
                    : s.pUp <= 1 - params.confidenceThreshold
                    ? bearColor
                    : isDark
                    ? "rgba(148, 163, 184, 0.25)"
                    : "rgba(100, 116, 139, 0.25)",
              };
            }),
            lastValueVisible: false,
          },
          {
            key: "forecast-prob-line",
            kind: "line",
            color: neutralAccent,
            lineWidth: 1.5,
            data: result.series.map((s) => ({
              time: s.time,
              value: Math.round(s.pUp * 1000) / 10,
            })),
            lastValueVisible: true,
          },
        ],
        refs: [
          { value: 50, color: isDark ? "rgba(148, 163, 184, 0.45)" : "rgba(100, 116, 139, 0.45)", title: "50%", dashed: true },
          { value: hi, color: bullColor, title: `${hi}%`, dashed: true },
          { value: lo, color: bearColor, title: `${lo}%`, dashed: true },
        ],
      });
    }
  }

  if (showStructure && result.turningPoints.length > 0) {
    const spanSec = Math.max(stepSeconds, 60) * 6;
    for (const tp of result.turningPoints.slice(-5)) {
      if (tp.direction === "neutral") continue;
      const isBull = tp.direction === "bull";
      const color = isBull ? bullColor : bearColor;
      const pct = Math.round(tp.probability * 100);
      const tag = tp.setupKind === "reversal" ? "REV" : "CONT";
      const top = Math.max(tp.entry, tp.target, tp.stop);
      const bottom = Math.min(tp.entry, tp.target, tp.stop);

      boxes.push({
        id: `forecast-proj-tp-box-${tp.barIndex}`,
        top,
        bottom,
        startTime: tp.time,
        endTime: tp.time + spanSec,
        color: isBull
          ? (isDark ? "rgba(16, 185, 129, 0.10)" : "rgba(5, 150, 105, 0.10)")
          : (isDark ? "rgba(239, 68, 68, 0.10)" : "rgba(220, 38, 38, 0.10)"),
        borderColor: color,
        borderStyle: "dotted",
        label: `ML ${tag} ${pct}% (${tp.rrRatio.toFixed(1)}R)`,
        compactLabel: `${tag} ${pct}%`,
        kind: "risk_reward",
        direction: isBull ? "bull" : "bear",
        riskReward: {
          entry: tp.entry,
          target: tp.target,
          stop: tp.stop,
          ratio: tp.rrRatio,
        },
      });

      segments.push({
        id: `forecast-proj-tp-${tp.barIndex}`,
        t1: tp.time,
        y1: tp.entry,
        t2: tp.time + spanSec,
        y2: tp.target,
        color,
        lineWidth: 1.5,
        lineStyle: "dashed",
        endpoint: "arrow_right",
        endpointStart: "hollow_circle",
        label: `TP ${pct}%`,
        labelVisibility: "hover",
        kind: "custom",
      });
    }
  }

  return { bands, polylines, markers, boxes, segments, panes };
}
