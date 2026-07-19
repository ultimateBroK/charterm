export type SwingPoint = {
  index: number;
  type: "high" | "low";
  level: number;
  time?: string;
};

export type StructureEvent = {
  type: "bos" | "choch";
  direction: "bull" | "bear";
  level: number;
  swingIndex: number;
  brokenIndex: number;
  time?: string;
  brokenTime?: string;
};

export type FvgZone = {
  direction: "bull" | "bear";
  top: number;
  bottom: number;
  index: number;
  mitigated: boolean;
  mitigatedIndex?: number;
  time?: string;
};

export type OrderBlockZone = {
  direction: "bull" | "bear";
  top: number;
  bottom: number;
  index: number;
  status: "active" | "breaker" | "invalidated";
  strengthPct?: number;
  mitigatedIndex?: number;
  time?: string;
};

export type SmcAnalysis = {
  swings: SwingPoint[];
  structure: StructureEvent[];
  fvg: FvgZone[];
  orderBlocks: OrderBlockZone[];
  nearestLevels: { support?: number; resistance?: number };
  swingLength: number;
  bars: number;
};
