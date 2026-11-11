/**
 * DeepSeek Harness Append-Only Session Event Log.
 *
 * Implements a structured event store for chat turns, specialist analyses,
 * tool executions, and trading desk committee verdicts. Enables historical
 * trade replay verification and chart synchronization.
 */

import type { TradingCandle } from "@/lib/charts/types";

export type SessionEventType =
  | "turn/start"
  | "step/start"
  | "tool/call"
  | "tool/result"
  | "specialist/analysis"
  | "committee/verdict"
  | "turn/end";

export interface BaseSessionEvent {
  id: string;
  sessionId: string;
  timestamp: number; // millisecond timestamp
  candleTime?: number; // matched bar timestamp
  candleIndex?: number; // matched bar index in history
}

export interface TurnStartEvent extends BaseSessionEvent {
  type: "turn/start";
  turnIndex: number;
  userPrompt: string;
}

export interface ToolCallEvent extends BaseSessionEvent {
  type: "tool/call";
  toolName: string;
  toolCallId: string;
  parameters: Record<string, unknown>;
}

export interface ToolResultEvent extends BaseSessionEvent {
  type: "tool/result";
  toolName: string;
  toolCallId: string;
  result: unknown;
  durationMs?: number;
}

export interface SpecialistAnalysisEvent extends BaseSessionEvent {
  type: "specialist/analysis";
  role: "smc" | "macro" | "risk" | "lead";
  bias: "BULLISH" | "BEARISH" | "NEUTRAL";
  summary: string;
  metrics?: Record<string, string | number>;
}

export interface CommitteeVerdictEvent extends BaseSessionEvent {
  type: "committee/verdict";
  symbol: string;
  timeframe: string;
  verdict: "BUY" | "SELL" | "WAIT";
  confluenceScore: number;
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  takeProfit2?: number;
  recommendedLot?: number;
  riskReward?: string;
  keyThesis: string;
}

export interface TurnEndEvent extends BaseSessionEvent {
  type: "turn/end";
  turnIndex: number;
  durationMs?: number;
}

export type SessionEvent =
  | TurnStartEvent
  | ToolCallEvent
  | ToolResultEvent
  | SpecialistAnalysisEvent
  | CommitteeVerdictEvent
  | TurnEndEvent;

export interface EventFilter {
  sessionId?: string;
  type?: SessionEventType;
  symbol?: string;
  startTime?: number;
  endTime?: number;
}

const STORAGE_KEY = "charterm_committee_events_v1";
const LEGACY_STORAGE_KEY = "chart_lab_committee_events_v1";

/**
 * Append-Only Event Store
 */
export class SessionEventStore {
  private events: SessionEvent[] = [];
  private listeners = new Set<(event: SessionEvent) => void>();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.events = parsed;
        }
      }
    } catch {
      // Ignore localStorage read errors
    }
  }

  private saveToStorage(): void {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      // Keep last 1000 events to prevent quota overflow
      const trimmed = this.events.slice(-1000);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore localStorage write errors
    }
  }

  /**
   * Appends an event to the immutable log
   */
  public append<T extends SessionEvent>(
    eventData: Omit<T, "id" | "timestamp"> & { timestamp?: number; id?: string },
  ): T {
    const timestamp = eventData.timestamp ?? Date.now();
    const id = eventData.id ?? `evt_${timestamp}_${Math.random().toString(36).slice(2, 8)}`;

    const event = {
      ...eventData,
      id,
      timestamp,
    } as unknown as T;

    this.events.push(event);
    this.saveToStorage();

    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (err) {
        console.error("[event-log] listener error:", err);
      }
    }

    return event;
  }

  public subscribe(listener: (event: SessionEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getEvents(filter?: EventFilter): SessionEvent[] {
    let list = [...this.events];

    if (filter?.sessionId) {
      list = list.filter((e) => e.sessionId === filter.sessionId);
    }
    if (filter?.type) {
      list = list.filter((e) => e.type === filter.type);
    }
    if (filter?.symbol) {
      const sym = filter.symbol.toUpperCase();
      list = list.filter((e) => {
        if ("symbol" in e && typeof (e as { symbol?: unknown }).symbol === "string") {
          return (e as { symbol: string }).symbol.toUpperCase() === sym;
        }
        return true;
      });
    }
    if (filter?.startTime) {
      list = list.filter((e) => e.timestamp >= filter.startTime!);
    }
    if (filter?.endTime) {
      list = list.filter((e) => e.timestamp <= filter.endTime!);
    }

    return list;
  }

  public getCommitteeVerdicts(symbol?: string): CommitteeVerdictEvent[] {
    const events = this.getEvents({ type: "committee/verdict", symbol });
    return events as CommitteeVerdictEvent[];
  }

  /**
   * Matches committee verdicts to historical chart candles.
   * Returns a Map where key is candle index and value is the verdicts that occurred at that candle.
   */
  public matchVerdictsToCandles(
    candles: TradingCandle[],
    symbol?: string,
  ): Map<number, CommitteeVerdictEvent[]> {
    const map = new Map<number, CommitteeVerdictEvent[]>();
    if (!candles || candles.length === 0) return map;

    const verdicts = this.getCommitteeVerdicts(symbol);
    if (verdicts.length === 0) return map;

    // Normalize candle timestamps to milliseconds if they are in seconds
    const candleTimesMs = candles.map((c) => (c.time < 1e11 ? c.time * 1000 : c.time));

    for (const v of verdicts) {
      const targetTime = v.candleTime ? (v.candleTime < 1e11 ? v.candleTime * 1000 : v.candleTime) : v.timestamp;

      // Find closest candle at or before the verdict timestamp
      let closestIdx = -1;
      let minDiff = Infinity;

      for (let i = 0; i < candleTimesMs.length; i++) {
        const cTime = candleTimesMs[i];
        if (cTime === undefined) continue;

        // If verdict was at candle index explicitly
        if (typeof v.candleIndex === "number" && v.candleIndex >= 0 && v.candleIndex < candles.length) {
          closestIdx = v.candleIndex;
          break;
        }

        const diff = Math.abs(cTime - targetTime);
        if (diff < minDiff) {
          minDiff = diff;
          closestIdx = i;
        }
      }

      if (closestIdx !== -1) {
        const existing = map.get(closestIdx) || [];
        existing.push(v);
        map.set(closestIdx, existing);
      }
    }

    return map;
  }

  public clear(): void {
    this.events = [];
    if (typeof window !== "undefined" && window.localStorage) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
  }
}

/** Global singleton instance */
export const sessionEventLog = new SessionEventStore();
