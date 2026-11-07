import { getPipSize } from "@/lib/forex/instruments";

export type StructuralOrderLevels = {
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  takeProfit2: number;
  keyZone: string;
};

export function deriveStructuralOrderLevels(params: {
  bias: "BULLISH" | "BEARISH" | "NEUTRAL";
  lastPrice: number;
  decimals: number;
  symbol: string;
  orderBlocks: Array<{ top: number; bottom: number; direction: "bull" | "bear" }>;
  fvgs: Array<{ top: number; bottom: number; direction: "bull" | "bear"; mitigated?: boolean }>;
}): StructuralOrderLevels {
  const { bias, lastPrice, decimals, symbol, orderBlocks, fvgs } = params;
  const pip = getPipSize(symbol);
  const obBuffer = pip * 5;
  const fvgBuffer = pip * 4;
  const defaultDist = pip * 30;

  let keyZone = "Equilibrium / Mid-Range";
  let entryPrice = lastPrice;
  let stopLoss = bias === "BULLISH" ? lastPrice - defaultDist : lastPrice + defaultDist;
  let takeProfit = bias === "BULLISH" ? lastPrice + defaultDist * 2 : lastPrice - defaultDist * 2;
  let takeProfit2 = bias === "BULLISH" ? lastPrice + defaultDist * 3.5 : lastPrice - defaultDist * 3.5;

  if (bias === "BULLISH") {
    const bullOb = orderBlocks.find((b) => b.direction === "bull");
    const bullFvg = fvgs.find((f) => f.direction === "bull" && !f.mitigated);
    if (bullOb) {
      entryPrice = bullOb.top;
      stopLoss = bullOb.bottom - obBuffer;
      keyZone = `Bullish Order Block [${bullOb.bottom.toFixed(decimals)} - ${bullOb.top.toFixed(decimals)}]`;
    } else if (bullFvg) {
      entryPrice = bullFvg.top;
      stopLoss = bullFvg.bottom - fvgBuffer;
      keyZone = `Bullish FVG [${bullFvg.bottom.toFixed(decimals)} - ${bullFvg.top.toFixed(decimals)}]`;
    }
    const dist = Math.abs(entryPrice - stopLoss);
    takeProfit = Number((entryPrice + dist * 2).toFixed(decimals));
    takeProfit2 = Number((entryPrice + dist * 3.5).toFixed(decimals));
  } else if (bias === "BEARISH") {
    const bearOb = orderBlocks.find((b) => b.direction === "bear");
    const bearFvg = fvgs.find((f) => f.direction === "bear" && !f.mitigated);
    if (bearOb) {
      entryPrice = bearOb.bottom;
      stopLoss = bearOb.top + obBuffer;
      keyZone = `Bearish Order Block [${bearOb.bottom.toFixed(decimals)} - ${bearOb.top.toFixed(decimals)}]`;
    } else if (bearFvg) {
      entryPrice = bearFvg.bottom;
      stopLoss = bearFvg.top + fvgBuffer;
      keyZone = `Bearish FVG [${bearFvg.bottom.toFixed(decimals)} - ${bearFvg.top.toFixed(decimals)}]`;
    }
    const dist = Math.abs(stopLoss - entryPrice);
    takeProfit = Number((entryPrice - dist * 2).toFixed(decimals));
    takeProfit2 = Number((entryPrice - dist * 3.5).toFixed(decimals));
  }

  return {
    entryPrice: Number(entryPrice.toFixed(decimals)),
    stopLoss: Number(stopLoss.toFixed(decimals)),
    takeProfit,
    takeProfit2,
    keyZone,
  };
}

export type SmcOrderBlockLite = {
  top: number;
  bottom: number;
  direction: "bull" | "bear";
  status: string;
};

export type SmcFvgLite = {
  top: number;
  bottom: number;
  direction: "bull" | "bear";
  mitigated: boolean;
};

export type SmcRawLite = {
  orderBlocks?: SmcOrderBlockLite[];
  fvg?: SmcFvgLite[];
  nearestLevels?: {
    support?: number;
    resistance?: number;
  };
};

export function computeSmcTradePlan(
  isBuy: boolean,
  lastPrice: number,
  atrVal: number,
  smcRaw: SmcRawLite | null | undefined,
  _sr: unknown,
  decimals: number,
) {
  const atr = atrVal > 0 ? atrVal : lastPrice * 0.003;

  const activeObs = (smcRaw?.orderBlocks || []).filter(
    (o) => (o.status === "active" || o.status === "breaker") && o.direction === (isBuy ? "bull" : "bear")
  );
  const activeFvgs = (smcRaw?.fvg || []).filter(
    (f) => !f.mitigated && f.direction === (isBuy ? "bull" : "bear")
  );

  let entryMin = lastPrice;
  let entryMax = lastPrice;
  let slPrice = lastPrice;
  let smcNoteVi = "";
  let smcNoteEn = "";

  if (isBuy) {
    if (activeObs.length > 0) {
      const bestOb = activeObs[0];
      entryMin = Math.min(bestOb.bottom, lastPrice);
      entryMax = Math.max(bestOb.top, lastPrice);
      slPrice = Math.min(bestOb.bottom - atr * 0.15, lastPrice - atr * 0.8);
      smcNoteVi = `Vùng Bullish OB [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
      smcNoteEn = `Bullish OB Zone [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
    } else if (activeFvgs.length > 0) {
      const bestFvg = activeFvgs[0];
      entryMin = Math.min(bestFvg.bottom, lastPrice);
      entryMax = Math.max(bestFvg.top, lastPrice);
      slPrice = Math.min(bestFvg.bottom - atr * 0.15, lastPrice - atr * 0.8);
      smcNoteVi = `Vùng Bullish FVG [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
      smcNoteEn = `Bullish FVG Zone [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
    } else {
      entryMin = lastPrice - atr * 0.2;
      entryMax = lastPrice;
      slPrice = lastPrice - atr * 0.8;
      smcNoteVi = "Vùng Equilibrium & Cấu trúc nến hỗ trợ SMC";
      smcNoteEn = "Equilibrium Zone & SMC Support Structure";
    }

    const maxAllowedSlDist = atr * 1.0;
    if (lastPrice - slPrice > maxAllowedSlDist) {
      slPrice = lastPrice - maxAllowedSlDist;
    }

    const slDist = Math.max(lastPrice - slPrice, atr * 0.4);

    let tp1Dist = Math.max(slDist * 1.6, atr * 1.5);
    let tp2Dist = Math.max(slDist * 2.8, atr * 3.0);

    if (smcRaw?.nearestLevels?.resistance && smcRaw.nearestLevels.resistance > lastPrice) {
      const distToRes = smcRaw.nearestLevels.resistance - lastPrice;
      if (distToRes >= slDist * 1.5) {
        tp1Dist = distToRes;
      }
    }

    const tp1Price = lastPrice + tp1Dist;
    const tp2Price = lastPrice + tp2Dist;
    const rrRatio1 = (tp1Dist / slDist).toFixed(1);
    const rrRatio2 = (tp2Dist / slDist).toFixed(1);

    return {
      entryMin,
      entryMax,
      slPrice,
      tp1Price,
      tp2Price,
      rrRatio1,
      rrRatio2,
      smcNoteVi,
      smcNoteEn,
    };
  } else {
    if (activeObs.length > 0) {
      const bestOb = activeObs[0];
      entryMin = Math.min(bestOb.bottom, lastPrice);
      entryMax = Math.max(bestOb.top, lastPrice);
      slPrice = Math.max(bestOb.top + atr * 0.15, lastPrice + atr * 0.8);
      smcNoteVi = `Vùng Bearish OB [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
      smcNoteEn = `Bearish OB Zone [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
    } else if (activeFvgs.length > 0) {
      const bestFvg = activeFvgs[0];
      entryMin = Math.min(bestFvg.bottom, lastPrice);
      entryMax = Math.max(bestFvg.top, lastPrice);
      slPrice = Math.max(bestFvg.top + atr * 0.15, lastPrice + atr * 0.8);
      smcNoteVi = `Vùng Bearish FVG [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
      smcNoteEn = `Bearish FVG Zone [${entryMin.toFixed(decimals)} - ${entryMax.toFixed(decimals)}]`;
    } else {
      entryMin = lastPrice;
      entryMax = lastPrice + atr * 0.2;
      slPrice = lastPrice + atr * 0.8;
      smcNoteVi = "Vùng Equilibrium & Cấu trúc nến kháng cự SMC";
      smcNoteEn = "Equilibrium Zone & SMC Resistance Structure";
    }

    const maxAllowedSlDist = atr * 1.0;
    if (slPrice - lastPrice > maxAllowedSlDist) {
      slPrice = lastPrice + maxAllowedSlDist;
    }

    const slDist = Math.max(slPrice - lastPrice, atr * 0.4);

    let tp1Dist = Math.max(slDist * 1.6, atr * 1.5);
    let tp2Dist = Math.max(slDist * 2.8, atr * 3.0);

    if (smcRaw?.nearestLevels?.support && smcRaw.nearestLevels.support < lastPrice) {
      const distToSup = lastPrice - smcRaw.nearestLevels.support;
      if (distToSup >= slDist * 1.5) {
        tp1Dist = distToSup;
      }
    }

    const tp1Price = lastPrice - tp1Dist;
    const tp2Price = lastPrice - tp2Dist;
    const rrRatio1 = (tp1Dist / slDist).toFixed(1);
    const rrRatio2 = (tp2Dist / slDist).toFixed(1);

    return {
      entryMin,
      entryMax,
      slPrice,
      tp1Price,
      tp2Price,
      rrRatio1,
      rrRatio2,
      smcNoteVi,
      smcNoteEn,
    };
  }
}
