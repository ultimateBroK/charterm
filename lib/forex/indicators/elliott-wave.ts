import type { OhlcBar } from "../analyze";
import { detectSwings } from "../smc/swing";

export type ElliottWavePoint = {
  index: number;
  timestamp: number;
  price: number;
  label: "1" | "2" | "3" | "4" | "5" | "A" | "B" | "C";
  type: "high" | "low";
};

export type ElliottWaveOverlayPoint = {
  waveLabel?: "1" | "2" | "3" | "4" | "5" | "A" | "B" | "C";
  wavePrice?: number;
};

export type ElliottWaveResult = {
  currentWave: "1" | "2" | "3" | "4" | "5" | "A" | "B" | "C" | "neutral";
  phase: "impulse_bullish" | "impulse_bearish" | "corrective_abc" | "neutral";
  confidence: number; // 0..100
  summary: string;
  targetPrice: number | null;
  points: ElliottWavePoint[];
  overlay: ElliottWaveOverlayPoint[];
  rulesValid: {
    wave2Valid: boolean;
    wave3Valid: boolean;
    wave4Valid: boolean;
  };
};

/**
 * Compute Elliott Wave pattern (5-wave motive impulse & 3-wave ABC correction)
 * based on swing points detected from OHLC bar series.
 */
export function computeElliottWave(
  bars: OhlcBar[],
  options?: { swingLength?: number; decimals?: number },
): ElliottWaveResult {
  const swingLength = options?.swingLength ?? 5;
  const decimals = options?.decimals ?? 5;
  const overlay: ElliottWaveOverlayPoint[] = Array.from({ length: bars.length }, () => ({}));

  const getTime = (p: { index: number; time?: string }): number => {
    return (
      bars[p.index]?.timestamp ??
      (p.time ? new Date(p.time).getTime() : Date.now())
    );
  };

  if (bars.length < 20) {
    return {
      currentWave: "neutral",
      phase: "neutral",
      confidence: 0,
      summary: "Insufficient bars for Elliott Wave identification",
      targetPrice: null,
      points: [],
      overlay,
      rulesValid: { wave2Valid: true, wave3Valid: true, wave4Valid: true },
    };
  }

  // Detect swing points (highs & lows)
  const rawSwings = detectSwings(bars, swingLength);
  if (rawSwings.length < 5) {
    return {
      currentWave: "neutral",
      phase: "neutral",
      confidence: 20,
      summary: "Not enough swing points for full Elliott Wave structure",
      targetPrice: null,
      points: [],
      overlay,
      rulesValid: { wave2Valid: true, wave3Valid: true, wave4Valid: true },
    };
  }

  let bestPoints: ElliottWavePoint[] = [];
  let bestPhase: ElliottWaveResult["phase"] = "neutral";
  let bestCurrentWave: ElliottWaveResult["currentWave"] = "neutral";
  let bestConfidence = 0;
  let bestTargetPrice: number | null = null;
  let bestSummary = "";
  let bestRules = { wave2Valid: true, wave3Valid: true, wave4Valid: true };

  const n = rawSwings.length;
  const maxScan = Math.min(n, 12);

  for (let startIdx = n - maxScan; startIdx <= n - 5; startIdx++) {
    if (startIdx < 0) continue;
    const window = rawSwings.slice(startIdx);

    for (let i = 0; i < window.length - 4; i++) {
      const p0 = window[i]!;
      const p1 = window[i + 1]!;
      const p2 = window[i + 2]!;
      const p3 = window[i + 3]!;
      const p4 = window[i + 4]!;
      const p5 = window[i + 5];

      // Bullish Impulse check: p0 is Low, p1 is High, p2 is Low, p3 is High, p4 is Low
      if (
        p0.type === "low" &&
        p1.type === "high" &&
        p2.type === "low" &&
        p3.type === "high" &&
        p4.type === "low"
      ) {
        const w1Len = p1.level - p0.level;
        const w2Ret = p1.level - p2.level;
        const w3Len = p3.level - p2.level;
        const w4Ret = p3.level - p4.level;
        const w5Len = p5 && p5.type === "high" ? p5.level - p4.level : 0;

        if (w1Len > 0 && w3Len > 0) {
          const wave2Valid = p2.level > p0.level;
          const wave3Valid = w3Len >= w1Len || (p5 && w3Len >= w5Len);
          const wave4Valid = p4.level > p1.level;

          let confidence = 50;
          if (wave2Valid) confidence += 15;
          if (wave3Valid) confidence += 15;
          if (wave4Valid) confidence += 20;

          const targetW3 = p2.level + w1Len * 1.618;
          const targetW5 = p4.level + w1Len * 1.0;

          const points: ElliottWavePoint[] = [
            {
              index: p1.index,
              timestamp: getTime(p1),
              price: p1.level,
              label: "1",
              type: "high",
            },
            {
              index: p2.index,
              timestamp: getTime(p2),
              price: p2.level,
              label: "2",
              type: "low",
            },
            {
              index: p3.index,
              timestamp: getTime(p3),
              price: p3.level,
              label: "3",
              type: "high",
            },
            {
              index: p4.index,
              timestamp: getTime(p4),
              price: p4.level,
              label: "4",
              type: "low",
            },
          ];

          let currWave: ElliottWaveResult["currentWave"] = "4";
          let target = targetW5;
          let summaryText = `Sóng 4 hoàn thành, hướng lên Sóng 5 (Target: ${targetW5.toFixed(decimals)})`;

          if (p5 && p5.type === "high") {
            points.push({
              index: p5.index,
              timestamp: getTime(p5),
              price: p5.level,
              label: "5",
              type: "high",
            });
            currWave = "5";
            target = p5.level;
            summaryText = `Chuỗi Sóng 5 Tăng hoàn tất @${p5.level.toFixed(decimals)}`;

            const pA = window[i + 6];
            const pB = window[i + 7];
            const pC = window[i + 8];

            if (pA && pA.type === "low") {
              points.push({
                index: pA.index,
                timestamp: getTime(pA),
                price: pA.level,
                label: "A",
                type: "low",
              });
              currWave = "A";
              summaryText = `Sóng A Điều chỉnh giảm sau chuỗi 5 sóng tăng`;
            }
            if (pB && pB.type === "high") {
              points.push({
                index: pB.index,
                timestamp: getTime(pB),
                price: pB.level,
                label: "B",
                type: "high",
              });
              currWave = "B";
              summaryText = `Sóng B Hồi phục sau Sóng A`;
            }
            if (pC && pC.type === "low") {
              points.push({
                index: pC.index,
                timestamp: getTime(pC),
                price: pC.level,
                label: "C",
                type: "low",
              });
              currWave = "C";
              summaryText = `Sóng C Hoàn tất chuỗi điều chỉnh ABC`;
            }
          }

          if (confidence > bestConfidence) {
            bestConfidence = confidence;
            bestPoints = points;
            bestPhase = p5 ? (currWave === "A" || currWave === "B" || currWave === "C" ? "corrective_abc" : "impulse_bullish") : "impulse_bullish";
            bestCurrentWave = currWave;
            bestTargetPrice = target;
            bestSummary = summaryText;
            bestRules = { wave2Valid, wave3Valid, wave4Valid };
          }
        }
      }

      // Bearish Impulse check: p0 is High, p1 is Low, p2 is High, p3 is Low, p4 is High
      if (
        p0.type === "high" &&
        p1.type === "low" &&
        p2.type === "high" &&
        p3.type === "low" &&
        p4.type === "high"
      ) {
        const w1Len = p0.level - p1.level;
        const w2Ret = p2.level - p1.level;
        const w3Len = p2.level - p3.level;
        const w4Ret = p4.level - p3.level;
        const w5Len = p5 && p5.type === "low" ? p4.level - p5.level : 0;

        if (w1Len > 0 && w3Len > 0) {
          const wave2Valid = p2.level < p0.level;
          const wave3Valid = w3Len >= w1Len || (p5 && w3Len >= w5Len);
          const wave4Valid = p4.level < p1.level;

          let confidence = 50;
          if (wave2Valid) confidence += 15;
          if (wave3Valid) confidence += 15;
          if (wave4Valid) confidence += 20;

          const targetW5 = p4.level - w1Len * 1.0;

          const points: ElliottWavePoint[] = [
            {
              index: p1.index,
              timestamp: getTime(p1),
              price: p1.level,
              label: "1",
              type: "low",
            },
            {
              index: p2.index,
              timestamp: getTime(p2),
              price: p2.level,
              label: "2",
              type: "high",
            },
            {
              index: p3.index,
              timestamp: getTime(p3),
              price: p3.level,
              label: "3",
              type: "low",
            },
            {
              index: p4.index,
              timestamp: getTime(p4),
              price: p4.level,
              label: "4",
              type: "high",
            },
          ];

          let currWave: ElliottWaveResult["currentWave"] = "4";
          let target = targetW5;
          let summaryText = `Sóng 4 Giảm hoàn thành, hướng xuống Sóng 5 (Target: ${targetW5.toFixed(decimals)})`;

          if (p5 && p5.type === "low") {
            points.push({
              index: p5.index,
              timestamp: getTime(p5),
              price: p5.level,
              label: "5",
              type: "low",
            });
            currWave = "5";
            target = p5.level;
            summaryText = `Chuỗi Sóng 5 Giảm hoàn tất @${p5.level.toFixed(decimals)}`;
          }

          if (confidence > bestConfidence) {
            bestConfidence = confidence;
            bestPoints = points;
            bestPhase = "impulse_bearish";
            bestCurrentWave = currWave;
            bestTargetPrice = target;
            bestSummary = summaryText;
            bestRules = { wave2Valid, wave3Valid, wave4Valid };
          }
        }
      }
    }
  }

  for (const pt of bestPoints) {
    if (pt.index >= 0 && pt.index < overlay.length) {
      overlay[pt.index] = {
        waveLabel: pt.label,
        wavePrice: pt.price,
      };
    }
  }

  if (bestPoints.length === 0) {
    const last3 = rawSwings.slice(-3);
    if (last3.length >= 3) {
      const s1 = last3[0]!;
      const s2 = last3[1]!;
      const s3 = last3[2]!;

      const isBull = s3.level > s1.level && s2.level > s1.level;
      bestCurrentWave = isBull ? "3" : "A";
      bestPhase = isBull ? "impulse_bullish" : "corrective_abc";
      bestConfidence = 40;
      bestSummary = isBull
        ? "Đang trong nhịp sóng tăng mở rộng (Mô hình Sóng 3 sơ bộ)"
        : "Đang trong nhịp sóng điều chỉnh (Sóng ABC sơ bộ)";
    } else {
      bestSummary = "Thị trường đi ngang, chưa tạo đủ cấu trúc Sóng Elliott rõ ràng";
    }
  }

  return {
    currentWave: bestCurrentWave,
    phase: bestPhase,
    confidence: Math.min(100, bestConfidence),
    summary: bestSummary,
    targetPrice: bestTargetPrice,
    points: bestPoints,
    overlay,
    rulesValid: bestRules,
  };
}
