import { sanitizeOhlcValues, toUnixSeconds, type CandleDatum } from "@/lib/forex/candle";

export interface SignalCriterion {
  id: string;
  label: string;
  labelVi?: string;
  passed: boolean;
  reason: string;
  reasonVi?: string;
  score?: number;
  maxScore?: number;
}

export interface SignalComparableStats {
  count: number;
  /** Fraction in [0, 1], e.g. 0.58 for 58%. */
  winRate: number | null;
  avgR: number | null;
}

export interface TrackedSignalView {
  id: string;
  symbol: string;
  timeframe: string;
  setup: string;
  direction: "BUY" | "SELL";
  score: number;
  maxScore: number;
  rr: number;
  status: string;
  signalSource: string;
  executionSource: string;
  simulatedFillPrice: number | null;
  actualFillPrice: number | null;
  mt5Ticket: number | null;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  invalidation: string | null;
  confirmedBarTime: number;
  criteria: SignalCriterion[];
  missingConditions: string[];
  comparableStats: SignalComparableStats | null;
  htfTimeframe?: string;
  setupNameVi?: string;
  setupNameEn?: string;
  executionModel?: string;
  activeStopLoss?: number | null;
  takeProfit2?: number | null;
  executionVenueOrderId?: string | null;
  slippagePoints?: number | null;
  sourceDivergenceBps?: number | null;
  verifiedByBroker?: boolean;
  scoreGrade?: string | null;
  notesVi?: string[];
  snapshotCandles?: CandleDatum[];
  snapshotTimeframe?: string;
}

export interface SignalStateEvent {
  id: string;
  signalId: string;
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  barTimeMs: number | null;
  source: string | null;
  createdAtMs: number;
}

export interface ExecutionSplitStats {
  liveLinkedCount: number;
  unverifiedLinkedCount?: number;
  shadowOnlyCount: number;
  avgLiveSlippagePoints: number | null;
  /** Fraction in [0, 1] for broker-verified closed live trades only (broker entry + exit confirmation). */
  liveWinRate: number | null;
  /** Fraction in [0, 1] for candle-evaluated outcomes on broker-verified live entries (not broker exit P&L). */
  signalWinRate?: number | null;
  /** Fraction in [0, 1] for shadow-only simulated closed trades only. */
  shadowWinRate: number | null;
}

export interface DeskSignalsFilter {
  symbol?: string;
  timeframe?: string;
  setup?: string;
  executionModel?: string;
  statusGroup?: string;
  status?: string;
  executionSource?: string;
  source?: string;
  limit?: number;
}

export interface DeskSignalsResponse {
  success: boolean;
  signals: TrackedSignalView[];
  executionSplit: ExecutionSplitStats;
  error?: string;
}

export interface DeskSignalDetailResponse {
  success: boolean;
  signal: TrackedSignalView | null;
  events: SignalStateEvent[];
  error?: string;
}

export const EMPTY_EXECUTION_SPLIT: ExecutionSplitStats = {
  liveLinkedCount: 0,
  unverifiedLinkedCount: 0,
  shadowOnlyCount: 0,
  avgLiveSlippagePoints: null,
  liveWinRate: null,
  signalWinRate: null,
  shadowWinRate: null,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function asFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asNullableInt(value: unknown): number | null {
  const n = asNullableNumber(value);
  return n !== null ? Math.trunc(n) : null;
}

/** Converts a Rust percentage (0..100) to a canonical fraction (0..1). */
function pctToFraction(value: unknown): number | null {
  const n = asNullableNumber(value);
  if (n === null) return null;
  return Math.max(0, Math.min(1, n / 100));
}

function formatBarLabel(sec: number): string {
  const d = new Date(sec * 1000);
  if (!Number.isFinite(d.getTime())) return String(sec);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function parseScorecardJson(raw: unknown): {
  maxScore: number | null;
  criteria: SignalCriterion[];
  missingConditions: string[];
} {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { maxScore: null, criteria: [], missingConditions: [] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { maxScore: null, criteria: [], missingConditions: [] };
  }
  if (!isRecord(parsed)) {
    return { maxScore: null, criteria: [], missingConditions: [] };
  }
  const maxScore = asNullableNumber(parsed.maxPossibleScore ?? parsed.maxScore);
  const items = Array.isArray(parsed.items) ? parsed.items : [];
  const criteria: SignalCriterion[] = [];
  const missingConditions: string[] = [];

  for (const item of items) {
    if (!isRecord(item)) continue;
    const score = asFiniteNumber(item.score, 0);
    const itemMax = asFiniteNumber(item.maxScore, 1);
    const passed = typeof item.passed === "boolean" ? item.passed : score >= itemMax && itemMax > 0;
    const label = asString(item.name ?? item.label, asString(item.id, "Criterion"));
    const labelVi = asNullableString(item.nameVi ?? item.labelVi) ?? undefined;
    const reason = asString(item.reason, "");
    const reasonVi = asNullableString(item.reasonVi) ?? undefined;
    criteria.push({
      id: asString(item.id, label),
      label,
      labelVi,
      passed,
      reason,
      reasonVi,
      score,
      maxScore: itemMax,
    });
    if (!passed && reason.trim().length > 0) {
      missingConditions.push(reason);
    }
  }

  return { maxScore, criteria, missingConditions };
}

export function parseSnapshotCandles(raw: unknown): CandleDatum[] {
  if (typeof raw !== "string" || raw.trim().length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!isRecord(parsed)) return [];
  const captures = isRecord(parsed.captures) ? parsed.captures : null;
  if (!captures) return [];
  const latestKey = asString(parsed.latestMilestone);
  const capture =
    (latestKey && isRecord(captures[latestKey]) ? captures[latestKey] : null) ??
    Object.values(captures).find((v): v is Record<string, unknown> => isRecord(v)) ??
    null;
  if (!capture || !Array.isArray(capture.bars)) return [];

  return parseSnapshotBars(capture.bars);
}

function parseSnapshotBars(bars: unknown[]): CandleDatum[] {
  const candles: CandleDatum[] = [];
  for (const entry of bars) {
    if (Array.isArray(entry) && entry.length >= 5) {
      const ts = asNullableNumber(entry[0]);
      const clean = sanitizeOhlcValues(
        asFiniteNumber(entry[1], NaN),
        asFiniteNumber(entry[2], NaN),
        asFiniteNumber(entry[3], NaN),
        asFiniteNumber(entry[4], NaN),
      );
      if (ts === null || !clean) continue;
      const sec = toUnixSeconds(ts);
      candles.push({
        t: formatBarLabel(sec),
        time: sec,
        open: clean.open,
        high: clean.high,
        low: clean.low,
        close: clean.close,
        isUp: clean.close >= clean.open,
      });
    } else if (isRecord(entry)) {
      const ts = asNullableNumber(entry.time ?? entry.timestamp);
      const clean = sanitizeOhlcValues(
        asFiniteNumber(entry.open, NaN),
        asFiniteNumber(entry.high, NaN),
        asFiniteNumber(entry.low, NaN),
        asFiniteNumber(entry.close, NaN),
      );
      if (ts === null || !clean) continue;
      const sec = toUnixSeconds(ts);
      candles.push({
        t: asString(entry.t, formatBarLabel(sec)),
        time: sec,
        open: clean.open,
        high: clean.high,
        low: clean.low,
        close: clean.close,
        isUp: clean.close >= clean.open,
      });
    }
  }
  return candles;
}

function buildComparableStatsMap(statsRaw: unknown): Map<string, SignalComparableStats> {
  const map = new Map<string, SignalComparableStats>();
  if (!isRecord(statsRaw) || !Array.isArray(statsRaw.setupBreakdown)) return map;
  for (const row of statsRaw.setupBreakdown) {
    if (!isRecord(row)) continue;
    const setup = asString(row.setup);
    if (!setup) continue;
    const count = asFiniteNumber(row.closedCount, 0);
    if (count <= 0) continue;
    map.set(setup, {
      count,
      winRate: pctToFraction(row.winRatePct),
      avgR: asNullableNumber(row.expectancyR),
    });
  }
  return map;
}

export function normalizeExecutionSplit(raw: unknown): ExecutionSplitStats {
  if (!isRecord(raw)) return EMPTY_EXECUTION_SPLIT;
  return {
    liveLinkedCount: Math.max(0, Math.trunc(asFiniteNumber(raw.liveLinkedCount, 0))),
    unverifiedLinkedCount: Math.max(0, Math.trunc(asFiniteNumber(raw.unverifiedLinkedCount, 0))),
    shadowOnlyCount: Math.max(0, Math.trunc(asFiniteNumber(raw.shadowOnlyCount, 0))),
    avgLiveSlippagePoints: asNullableNumber(raw.avgLiveSlippagePoints),
    liveWinRate: pctToFraction(raw.liveWinRate),
    signalWinRate: pctToFraction(raw.signalWinRate),
    shadowWinRate: pctToFraction(raw.shadowWinRate),
  };
}

export function normalizeSignalEvent(raw: unknown): SignalStateEvent | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const signalId = asString(raw.signalId);
  const toStatus = asString(raw.toStatus);
  if (!id || !toStatus) return null;
  return {
    id,
    signalId,
    fromStatus: asNullableString(raw.fromStatus),
    toStatus,
    reason: asNullableString(raw.reason),
    barTimeMs: asNullableInt(raw.barTimeMs),
    source: asNullableString(raw.source),
    createdAtMs: asFiniteNumber(raw.createdAtMs, 0),
  };
}

function normalizeCriteriaArray(raw: unknown): SignalCriterion[] {
  if (!Array.isArray(raw)) return [];
  const out: SignalCriterion[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const id = asString(entry.id);
    const label = asString(entry.label ?? entry.name, id);
    if (!label) continue;
    out.push({
      id: id || label,
      label,
      labelVi: asNullableString(entry.labelVi ?? entry.nameVi) ?? undefined,
      passed: Boolean(entry.passed),
      reason: asString(entry.reason, ""),
      reasonVi: asNullableString(entry.reasonVi) ?? undefined,
      score: asNullableNumber(entry.score) ?? undefined,
      maxScore: asNullableNumber(entry.maxScore) ?? undefined,
    });
  }
  return out;
}

export function normalizeTrackedSignal(
  raw: unknown,
  comparableBySetup?: Map<string, SignalComparableStats>,
): TrackedSignalView | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const symbol = asString(raw.symbol);
  if (!id || !symbol) return null;

  const setup = asString(raw.setup, "unknown");
  const directionRaw = asString(raw.direction ?? raw.stance, "buy").toUpperCase();
  const direction: "BUY" | "SELL" = directionRaw === "SELL" ? "SELL" : "BUY";

  const parsedScorecard = parseScorecardJson(raw.scorecardJson);
  const criteria = Array.isArray(raw.criteria)
    ? normalizeCriteriaArray(raw.criteria)
    : parsedScorecard.criteria;
  const missingConditions = Array.isArray(raw.missingConditions)
    ? raw.missingConditions.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : parsedScorecard.missingConditions;

  const score = asFiniteNumber(raw.score ?? raw.scoreTotal, 0);
  const maxScore = asFiniteNumber(raw.maxScore ?? parsedScorecard.maxScore, 9);
  const rr = asFiniteNumber(raw.rr ?? raw.rrRatio, 0);

  const rawSource = asString(raw.source, "shadow").toLowerCase();
  const actualFillPrice = asNullableNumber(raw.actualFillPrice);
  const signalSource = asNullableString(raw.signalSource) ?? rawSource;
  const executionSource =
    asNullableString(raw.executionSource) ??
    (actualFillPrice !== null && rawSource === "live" ? "mt5" : "shadow");

  const comparableStats = isRecord(raw.comparableStats)
    ? {
        count: Math.max(0, Math.trunc(asFiniteNumber(raw.comparableStats.count, 0))),
        winRate: asNullableNumber(raw.comparableStats.winRate),
        avgR: asNullableNumber(raw.comparableStats.avgR),
      }
    : (comparableBySetup?.get(setup) ?? null);

  const snapshotCandles = parseSnapshotCandles(raw.snapshotJson);
  const notesVi = Array.isArray(raw.notesVi)
    ? raw.notesVi.filter((n): n is string => typeof n === "string")
    : undefined;

  return {
    id,
    symbol,
    timeframe: asString(raw.timeframe, "m5"),
    setup,
    direction,
    score,
    maxScore,
    rr,
    status: asString(raw.status, "PENDING"),
    signalSource,
    executionSource,
    simulatedFillPrice: asNullableNumber(raw.simulatedFillPrice),
    actualFillPrice,
    mt5Ticket: asNullableInt(raw.mt5Ticket),
    entryPrice: asFiniteNumber(raw.entryPrice, 0),
    stopLoss: asFiniteNumber(raw.stopLoss, 0),
    takeProfit1: asFiniteNumber(raw.takeProfit1, 0),
    invalidation: asNullableString(raw.invalidation ?? raw.invalidationReason),
    confirmedBarTime: asFiniteNumber(raw.confirmedBarTime, 0),
    criteria,
    missingConditions,
    comparableStats,
    htfTimeframe: asNullableString(raw.htfTimeframe) ?? undefined,
    setupNameVi: asNullableString(raw.setupNameVi) ?? undefined,
    setupNameEn: asNullableString(raw.setupNameEn) ?? undefined,
    executionModel: asNullableString(raw.executionModel) ?? undefined,
    activeStopLoss: asNullableNumber(raw.activeStopLoss),
    takeProfit2: asNullableNumber(raw.takeProfit2),
    executionVenueOrderId: asNullableString(raw.executionVenueOrderId),
    slippagePoints: asNullableNumber(raw.slippagePoints),
    sourceDivergenceBps: asNullableNumber(raw.sourceDivergenceBps),
    verifiedByBroker: Boolean(raw.verifiedByBroker),
    scoreGrade: asNullableString(raw.scoreGrade),
    notesVi,
    snapshotCandles: snapshotCandles.length > 0 ? snapshotCandles : undefined,
  };
}

export const PREPARE_SIGNAL_ORDER_EVENT = "charterm:prepare-signal-order";

export interface PrepareSignalOrderDetail {
  signalId: string;
  symbol: string;
  direction: "BUY" | "SELL";
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
}

export function hasLinkedVenueExecution(sig: TrackedSignalView): boolean {
  const exec = sig.executionSource.toLowerCase();
  return sig.actualFillPrice !== null && (exec === "mt5" || exec === "propr");
}

export function isLiveLinkedSignal(sig: TrackedSignalView): boolean {
  return Boolean(sig.verifiedByBroker) && hasLinkedVenueExecution(sig);
}

export function isConfirmedSignalStatus(status: string): boolean {
  const s = status.toLowerCase();
  return s === "confirmed" || s === "active" || s === "tp1_hit" || s === "tp2_hit" || s === "be_hit";
}

export function formatWinRatePct(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return "—";
  return `${Math.round(rate * 100)}%`;
}

export function formatSignalPrice(price: number | null | undefined, symbol: string): string {
  if (price === null || price === undefined || !Number.isFinite(price)) return "—";
  const upper = symbol.toUpperCase();
  const decimals = upper.includes("JPY") ? 3 : upper === "XAUUSD" || upper === "XAGUSD" || price >= 100 ? 2 : 5;
  return price.toFixed(decimals);
}

export function formatSetupLabel(setup: string): string {
  return setup
    .split("_")
    .filter(Boolean)
    .map((part) => (part === "smc" ? "SMC" : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(" ");
}

function buildQueryString(filter: DeskSignalsFilter): string {
  const params = new URLSearchParams();
  if (filter.symbol) params.set("symbol", filter.symbol);
  if (filter.timeframe) params.set("timeframe", filter.timeframe);
  if (filter.setup) params.set("setup", filter.setup);
  if (filter.executionModel) params.set("executionModel", filter.executionModel);
  if (filter.statusGroup) params.set("statusGroup", filter.statusGroup);
  if (filter.status) params.set("status", filter.status);
  if (filter.executionSource) params.set("executionSource", filter.executionSource);
  if (filter.source) params.set("source", filter.source);
  if (typeof filter.limit === "number" && Number.isFinite(filter.limit)) {
    params.set("limit", String(Math.max(1, Math.trunc(filter.limit))));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function parseDeskSignalsPayload(payload: unknown): DeskSignalsResponse {
  if (!isRecord(payload)) {
    return {
      success: false,
      signals: [],
      executionSplit: EMPTY_EXECUTION_SPLIT,
      error: "Invalid signals response payload",
    };
  }
  const comparableBySetup = buildComparableStatsMap(payload.stats);
  const rawSignals = Array.isArray(payload.signals) ? payload.signals : [];
  const signals: TrackedSignalView[] = [];
  for (const item of rawSignals) {
    const normalized = normalizeTrackedSignal(item, comparableBySetup);
    if (normalized) signals.push(normalized);
  }
  return {
    success: payload.success !== false,
    signals,
    executionSplit: normalizeExecutionSplit(payload.executionSplit),
    error: asNullableString(payload.error) ?? undefined,
  };
}

export function parseDeskSignalDetailPayload(payload: unknown): DeskSignalDetailResponse {
  if (!isRecord(payload)) {
    return {
      success: false,
      signal: null,
      events: [],
      error: "Invalid signal detail payload",
    };
  }
  const rawEvents = Array.isArray(payload.events) ? payload.events : [];
  const events: SignalStateEvent[] = [];
  for (const ev of rawEvents) {
    const normalized = normalizeSignalEvent(ev);
    if (normalized) events.push(normalized);
  }
  events.sort((a, b) => a.createdAtMs - b.createdAtMs);

  const signal = normalizeTrackedSignal(payload.signal);
  const snapshot = payload.snapshot;
  if (signal && isRecord(snapshot) && snapshot.baseTimeframe === signal.timeframe &&
      typeof snapshot.timeframe === "string" && Array.isArray(snapshot.bars)) {
    signal.snapshotCandles = parseSnapshotBars(snapshot.bars);
    signal.snapshotTimeframe = snapshot.timeframe;
  }
  return {
    success: payload.success !== false,
    signal,
    events,
    error: asNullableString(payload.error) ?? undefined,
  };
}

export async function fetchDeskSignals(
  filter: DeskSignalsFilter = {},
  signal?: AbortSignal,
): Promise<DeskSignalsResponse> {
  const res = await fetch(`/api/desk/signals${buildQueryString(filter)}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });
  const payload: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg = isRecord(payload) ? asNullableString(payload.error) : null;
    throw new Error(errMsg ?? `Failed to load signals (HTTP ${res.status})`);
  }
  return parseDeskSignalsPayload(payload);
}

export interface LinkSignalExecutionRequest {
  executionSource: "mt5" | "propr";
  executionVenueOrderId: string;
  actualFillPrice: number;
  mt5Ticket?: number;
  sourceDivergenceBps?: number;
  verifyBroker?: boolean;
}

export interface LinkSignalExecutionResponse {
  success: boolean;
  signal: TrackedSignalView | null;
  event: SignalStateEvent | null;
  verifiedByBroker: boolean;
  error?: string;
  code?: string;
}

export async function linkSignalExecution(
  id: string,
  body: LinkSignalExecutionRequest,
  signal?: AbortSignal,
): Promise<LinkSignalExecutionResponse> {
  const res = await fetch(`/api/desk/signals/${encodeURIComponent(id)}/link-execution`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
  const payload: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg = isRecord(payload) ? asNullableString(payload.error) : null;
    const code = isRecord(payload) ? asNullableString(payload.code) : null;
    const detail = code ? `${code}: ${errMsg ?? `HTTP ${res.status}`}` : (errMsg ?? `Failed to link execution (HTTP ${res.status})`);
    throw new Error(detail);
  }
  const rec = isRecord(payload) ? payload : {};
  return {
    success: rec.success !== false,
    signal: normalizeTrackedSignal(rec.signal),
    event: normalizeSignalEvent(rec.event),
    verifiedByBroker: Boolean(rec.verifiedByBroker),
    error: asNullableString(rec.error) ?? undefined,
    code: asNullableString(rec.code) ?? undefined,
  };
}

export async function fetchDeskSignalDetail(
  id: string,
  signal?: AbortSignal,
): Promise<DeskSignalDetailResponse> {
  const res = await fetch(`/api/desk/signals/${encodeURIComponent(id)}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });
  const payload: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg = isRecord(payload) ? asNullableString(payload.error) : null;
    throw new Error(errMsg ?? `Failed to load signal detail (HTTP ${res.status})`);
  }
  return parseDeskSignalDetailPayload(payload);
}
