export type SwingPoint = {
  index: number;
  type: "high" | "low";
  level: number;
  time?: string;
};

export type StructureEvent = {
  type: "bos" | "choch" | "mss";
  direction: "bull" | "bear";
  level: number;
  swingIndex: number;
  brokenIndex: number;
  displacement?: boolean;
  hasFvg?: boolean;
  time?: string;
  brokenTime?: string;
};

export type FvgZone = {
  direction: "bull" | "bear";
  type?: "bisi" | "sibi";
  top: number;
  bottom: number;
  /** Consequent Encroachment (50% midpoint of FVG) */
  ce: number;
  index: number;
  mitigated: boolean;
  mitigatedIndex?: number;
  /** Inversion FVG: price closed through FVG, flipping polarity */
  inversion?: boolean;
  inversionIndex?: number;
  /** ATR-normalized institutional qualification (>= 0.25 ATR gap, >= 0.85 ATR impulse, >= 0.50 body ratio) */
  qualified?: boolean;
  gapAtr?: number;
  impulseAtr?: number;
  time?: string;
  timestamp?: number;
  mitigatedTime?: string;
  mitigatedTimestamp?: number;
};

export type OrderBlockZone = {
  direction: "bull" | "bear";
  top: number;
  bottom: number;
  /** Mean Threshold (50% midpoint of the OB body/range) */
  meanThreshold: number;
  bodyTop?: number;
  bodyBottom?: number;
  index: number;
  status: "active" | "mitigated" | "breaker" | "invalidated";
  isBreaker?: boolean;
  strengthPct?: number;
  mitigatedIndex?: number;
  time?: string;
  timestamp?: number;
  mitigatedTime?: string;
  mitigatedTimestamp?: number;
};

export type DrawOnLiquidity = {
  side: "buy_side" | "sell_side";
  level: number;
  description: string;
  distancePct?: number;
};

export type SmcAnalysis = {
  swings: SwingPoint[];
  structure: StructureEvent[];
  fvg: FvgZone[];
  orderBlocks: OrderBlockZone[];
  nearestLevels: { support?: number; resistance?: number };
  drawOnLiquidity?: {
    bsl?: DrawOnLiquidity;
    ssl?: DrawOnLiquidity;
  };
  swingLength: number;
  bars: number;
};

