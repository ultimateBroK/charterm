import { describe, expect, it } from "bun:test";
import type { FeedFreshness } from "@/lib/desk/types";
import type { LiveCandle } from "./candle-aggregator";
import { createCandleStreamHub, type EventSourceLike } from "./candle-stream-hub";

class FakeEventSource implements EventSourceLike {
  public readonly url: string;
  public closed = false;
  public onopen: ((ev: Event) => unknown) | null = null;
  public onmessage: ((ev: MessageEvent) => unknown) | null = null;
  public onerror: ((ev: Event) => unknown) | null = null;
  private listeners = new Map<string, Set<(ev: Event) => unknown>>();

  constructor(url: string) {
    this.url = url;
  }

  addEventListener(type: string, listener: (ev: Event) => unknown): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(type: string, listener: (ev: Event) => unknown): void {
    this.listeners.get(type)?.delete(listener);
  }

  close(): void {
    this.closed = true;
  }

  emitOpen(): void {
    this.onopen?.(new Event("open"));
  }

  emitMessage(data: unknown): void {
    this.onmessage?.(new MessageEvent("message", { data: JSON.stringify(data) }));
  }

  emitFreshness(data: unknown): void {
    const evt = new MessageEvent("freshness", { data: JSON.stringify(data) });
    this.listeners.get("freshness")?.forEach((fn) => fn(evt));
  }
}

describe("createCandleStreamHub", () => {
  const sampleCandle: LiveCandle = {
    symbol: "XAUUSD",
    timeframe: "h1",
    time: Math.floor(Date.UTC(2026, 11, 24, 10, 0, 0) / 1000),
    open: 2620,
    high: 2625,
    low: 2619,
    close: 2624,
    volume: 100,
    isClosed: false,
    timestamp: Date.UTC(2026, 11, 24, 10, 5, 0),
    source: "gate",
  };

  const sampleFreshness: FeedFreshness = {
    status: "LIVE",
    vendorTsMs: Date.UTC(2026, 11, 24, 10, 5, 0),
    serverRxMs: Date.UTC(2026, 11, 24, 10, 5, 10),
    ageMs: 10,
    ageBasis: "vendor_ts",
  };

  it("shares one EventSource for identical normalized (symbol, timeframe, source) keys", () => {
    const created: FakeEventSource[] = [];
    const hub = createCandleStreamHub({
      createEventSource: (url) => {
        const es = new FakeEventSource(url);
        created.push(es);
        return es;
      },
      isHidden: () => false,
    });

    const aCandles: LiveCandle[] = [];
    const bCandles: LiveCandle[] = [];
    const aFresh: FeedFreshness[] = [];
    const bFresh: FeedFreshness[] = [];
    const aConn: boolean[] = [];
    const bConn: boolean[] = [];

    const unsubA = hub.subscribe({
      symbol: "xauusd",
      timeframe: "H1",
      source: "GATE",
      onCandle: (c) => aCandles.push(c),
      onFreshness: (f) => aFresh.push(f),
      onConnectionChange: (v) => aConn.push(v),
    });

    const unsubB = hub.subscribe({
      symbol: "XAUUSD",
      timeframe: "h1",
      source: "gate",
      onCandle: (c) => bCandles.push(c),
      onFreshness: (f) => bFresh.push(f),
      onConnectionChange: (v) => bConn.push(v),
    });

    expect(created).toHaveLength(1);
    expect(created[0]!.url).toContain("symbol=XAUUSD");
    expect(created[0]!.url).toContain("timeframe=h1");
    expect(created[0]!.url).toContain("source=gate");

    created[0]!.emitOpen();
    created[0]!.emitFreshness(sampleFreshness);
    created[0]!.emitMessage(sampleCandle);

    expect(aConn.at(-1)).toBe(true);
    expect(bConn.at(-1)).toBe(true);
    expect(aFresh).toHaveLength(1);
    expect(bFresh).toHaveLength(1);
    expect(aCandles).toHaveLength(1);
    expect(bCandles).toHaveLength(1);

    // Late subscriber receives cached freshness + connection immediately
    const cFresh: FeedFreshness[] = [];
    const cConn: boolean[] = [];
    const unsubC = hub.subscribe({
      symbol: "XAUUSD",
      timeframe: "h1",
      source: "gate",
      onCandle: () => {},
      onFreshness: (f) => cFresh.push(f),
      onConnectionChange: (v) => cConn.push(v),
    });
    expect(created).toHaveLength(1);
    expect(cConn.at(-1)).toBe(true);
    expect(cFresh).toEqual([sampleFreshness]);

    // Unsubscribing A and C must NOT close the shared EventSource while B is active
    unsubA();
    unsubC();
    expect(created[0]!.closed).toBe(false);

    created[0]!.emitMessage({ ...sampleCandle, close: 2626 });
    expect(aCandles).toHaveLength(1);
    expect(bCandles).toHaveLength(2);

    // Unsubscribing the last listener closes the EventSource and cleans up
    unsubB();
    expect(created[0]!.closed).toBe(true);
    expect(hub.getActiveStreamCount()).toBe(0);
  });

  it("opens separate EventSources for different timeframes on the same symbol", () => {
    const created: FakeEventSource[] = [];
    const hub = createCandleStreamHub({
      createEventSource: (url) => {
        const es = new FakeEventSource(url);
        created.push(es);
        return es;
      },
      isHidden: () => false,
    });

    const unsub1 = hub.subscribe({
      symbol: "XAUUSD",
      timeframe: "h1",
      source: "gate",
      onCandle: () => {},
      onFreshness: () => {},
      onConnectionChange: () => {},
    });
    const unsub2 = hub.subscribe({
      symbol: "XAUUSD",
      timeframe: "m15",
      source: "gate",
      onCandle: () => {},
      onFreshness: () => {},
      onConnectionChange: () => {},
    });

    expect(created).toHaveLength(2);
    expect(hub.getActiveStreamCount()).toBe(2);

    unsub1();
    expect(created[0]!.closed).toBe(true);
    expect(created[1]!.closed).toBe(false);
    unsub2();
    expect(created[1]!.closed).toBe(true);
    expect(hub.getActiveStreamCount()).toBe(0);
  });
});
