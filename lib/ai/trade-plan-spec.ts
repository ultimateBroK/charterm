import { calculateLossPerLot } from "@/lib/forex/instruments";

export type TradePlanSide = "BUY" | "SELL" | "WAIT";
export type TradePlanConfidence = "low" | "medium" | "high";
export type TradePlanTriggerKind = "BUY" | "SELL" | "WAIT" | "RISK";

export interface TradePlanScenario {
  side: TradePlanSide;
  label?: string;
  entry?: number;
  sl?: number;
  tp: number[];
  invalidate?: string;
  note?: string;
}

export interface TradePlanTrigger {
  side?: TradePlanTriggerKind;
  text: string;
}

export interface TradePlanSpec {
  symbol: string;
  tf: string;
  verdict: TradePlanSide;
  price?: number;
  confidence?: TradePlanConfidence;
  conflict?: string;
  sessionNote?: string;
  range?: [number, number];
  atr?: number;
  balance: number;
  /** True when balance fell back to the $10,000 simulated default. */
  balanceIsDefault?: boolean;
  defaultRiskPct: number;
  scenarios: TradePlanScenario[];
  triggers: TradePlanTrigger[];
}

export interface ScenarioMetrics {
  distancePips: number;
  unitLabel: string;
  lossPerLot: number;
  lot: number;
  actualRiskUsd: number;
  targetRiskUsd: number;
  rr: number[];
}

export interface LadderBounds {
  min: number;
  max: number;
  span: number;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const cleaned = value.trim().replace(/,/g, "");
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function toPositiveNumber(value: unknown): number | null {
  const num = toFiniteNumber(value);
  return num !== null && num > 0 ? num : null;
}

function normalizeSymbol(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, "");
}

function normalizeTf(raw: unknown): string {
  if (typeof raw !== "string" || raw.trim() === "") return "M15";
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || "M15";
}

function normalizeSide(raw: unknown): TradePlanSide | null {
  if (typeof raw !== "string") return null;
  const upper = raw.trim().toUpperCase();
  if (upper === "BUY" || upper === "LONG") return "BUY";
  if (upper === "SELL" || upper === "SHORT") return "SELL";
  if (upper === "WAIT" || upper === "NEUTRAL" || upper === "HOLD") return "WAIT";
  return null;
}

function normalizeTriggerKind(raw: unknown): TradePlanTriggerKind | undefined {
  if (typeof raw !== "string") return undefined;
  const upper = raw.trim().toUpperCase();
  if (upper === "BUY" || upper === "SELL" || upper === "WAIT" || upper === "RISK") {
    return upper;
  }
  return undefined;
}

function normalizeConfidence(raw: unknown): TradePlanConfidence | undefined {
  if (typeof raw !== "string") return undefined;
  const lower = raw.trim().toLowerCase();
  if (lower === "low" || lower === "thấp" || lower === "thap") return "low";
  if (lower === "medium" || lower === "trung bình" || lower === "trung binh" || lower === "med") return "medium";
  if (lower === "high" || lower === "cao") return "high";
  return undefined;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function cleanText(raw: unknown, maxLen = 200): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

/**
 * Parses a fenced ```trade-plan JSON block.
 * Returns null while JSON is incomplete (streaming) or structurally invalid.
 */
export function parseTradePlanSpec(raw: string): TradePlanSpec | null {
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  const obj = parsed as Record<string, unknown>;
  const symbol = normalizeSymbol(obj.symbol);
  if (!symbol) return null;

  const verdict = normalizeSide(obj.verdict ?? obj.bias ?? obj.signal) ?? "WAIT";
  const tf = normalizeTf(obj.tf ?? obj.timeframe);
  const price = toPositiveNumber(obj.price ?? obj.last) ?? undefined;
  const confidence = normalizeConfidence(obj.confidence);
  const conflict = cleanText(obj.conflict, 180);
  const sessionNote = cleanText(obj.sessionNote ?? obj.session, 100);
  const atr = toPositiveNumber(obj.atr) ?? undefined;

  let range: [number, number] | undefined;
  if (Array.isArray(obj.range) && obj.range.length === 2) {
    const a = toPositiveNumber(obj.range[0]);
    const b = toPositiveNumber(obj.range[1]);
    if (a !== null && b !== null && a !== b) {
      range = a < b ? [a, b] : [b, a];
    }
  }

  const parsedBalance = toPositiveNumber(obj.balance);
  const balance = parsedBalance ?? 10_000;
  const balanceIsDefault = parsedBalance === null;
  const rawRisk = toPositiveNumber(obj.defaultRiskPct ?? obj.riskPct ?? obj.riskPercent);
  const defaultRiskPct = rawRisk !== null ? clamp(rawRisk, 0.25, 5) : 1;

  const scenarios: TradePlanScenario[] = [];
  if (Array.isArray(obj.scenarios)) {
    for (const item of obj.scenarios) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const s = item as Record<string, unknown>;
      const side = normalizeSide(s.side ?? s.direction);
      if (!side) continue;
      const entry = toPositiveNumber(s.entry) ?? undefined;
      const sl = toPositiveNumber(s.sl) ?? undefined;
      const tp: number[] = [];
      if (Array.isArray(s.tp)) {
        for (const t of s.tp) {
          const val = toPositiveNumber(t);
          if (val !== null) tp.push(val);
        }
      } else {
        const single = toPositiveNumber(s.tp);
        if (single !== null) tp.push(single);
      }
      if (side !== "WAIT" && (entry === undefined || sl === undefined || entry === sl)) {
        continue;
      }
      scenarios.push({
        side,
        label: cleanText(s.label, 48),
        entry,
        sl,
        tp: tp.slice(0, 3),
        invalidate: cleanText(s.invalidate ?? s.invalidation, 64),
        note: cleanText(s.note, 120),
      });
      if (scenarios.length >= 4) break;
    }
  }

  if (scenarios.length === 0) return null;

  const triggers: TradePlanTrigger[] = [];
  if (Array.isArray(obj.triggers)) {
    for (const item of obj.triggers) {
      if (typeof item === "string") {
        const text = cleanText(item, 220);
        if (text) triggers.push({ text });
      } else if (item && typeof item === "object" && !Array.isArray(item)) {
        const t = item as Record<string, unknown>;
        const text = cleanText(t.text ?? t.label, 220);
        if (text) {
          triggers.push({ side: normalizeTriggerKind(t.side ?? t.kind), text });
        }
      }
      if (triggers.length >= 6) break;
    }
  }

  return {
    symbol,
    tf,
    verdict,
    price,
    confidence,
    conflict,
    sessionNote,
    range,
    atr,
    balance,
    balanceIsDefault,
    defaultRiskPct,
    scenarios,
    triggers,
  };
}

export function getPriceDecimals(symbol: string): number {
  const sym = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (sym.includes("JPY")) return 3;
  if (
    sym.includes("XAU") ||
    sym.includes("GOLD") ||
    sym.includes("XAG") ||
    sym.includes("BTC") ||
    sym.includes("ETH") ||
    sym.includes("US30") ||
    sym.includes("US500") ||
    sym.includes("NAS") ||
    sym.includes("GER") ||
    sym.includes("UK100") ||
    sym.includes("JPN") ||
    sym.includes("XTI") ||
    sym.includes("XBR")
  ) {
    return 2;
  }
  return 5;
}

export function formatPlanPrice(symbol: string, price: number): string {
  const decimals = getPriceDecimals(symbol);
  return price.toFixed(decimals);
}

/**
 * Computes exact pip distance, R:R multiples, and floored lot size for a scenario
 * using the shared instrument sizing rules in lib/forex/instruments.ts.
 */
export function computeScenarioMetrics(
  symbol: string,
  scenario: TradePlanScenario,
  balance: number,
  riskPct: number,
): ScenarioMetrics | null {
  if (
    scenario.side === "WAIT" ||
    scenario.entry === undefined ||
    scenario.sl === undefined ||
    scenario.entry === scenario.sl
  ) {
    return null;
  }

  const { lossPerLot, distancePips, unitLabel } = calculateLossPerLot(
    symbol,
    scenario.entry,
    scenario.sl,
  );
  if (!Number.isFinite(lossPerLot) || lossPerLot <= 0) return null;

  const targetRiskUsd = balance * (riskPct / 100);
  // Floor to 0.01 lot so realized risk never exceeds the selected risk percentage.
  const lot = Math.max(0, Math.floor((targetRiskUsd / lossPerLot) * 100) / 100);
  const actualRiskUsd = lot * lossPerLot;
  const riskDist = Math.abs(scenario.entry - scenario.sl);
  const rr = scenario.tp.map((tp) => Number((Math.abs(tp - scenario.entry!) / riskDist).toFixed(1)));

  return {
    distancePips,
    unitLabel,
    lossPerLot,
    lot,
    actualRiskUsd,
    targetRiskUsd,
    rr,
  };
}

/**
 * Computes clean horizontal bounds for the price ladder across current price,
 * range bounds, and active entry/SL levels so wide TP targets do not compress
 * the actionable entry-to-SL zone.
 */
export function computeLadderBounds(
  spec: TradePlanSpec,
  focus: "ALL" | "BUY" | "SELL" = "ALL",
): LadderBounds | null {
  const values: number[] = [];
  if (spec.price !== undefined) values.push(spec.price);
  if (spec.range) {
    values.push(spec.range[0], spec.range[1]);
  }
  for (const s of spec.scenarios) {
    if (s.side === "WAIT") continue;
    if (focus !== "ALL" && s.side !== focus) continue;
    if (s.entry !== undefined) values.push(s.entry);
    if (s.sl !== undefined) values.push(s.sl);
  }
  if (values.length < 2) return null;
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const rawSpan = rawMax - rawMin;
  if (rawSpan <= 0) return null;
  const pad = rawSpan * 0.14;
  const min = rawMin - pad;
  const max = rawMax + pad;
  return { min, max, span: max - min };
}
