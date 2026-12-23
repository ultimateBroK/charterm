import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SignalsTab } from "./signals-tab";
import { SignalDetailDrawer } from "./signal-detail-drawer";
import {
  normalizeTrackedSignal,
  parseDeskSignalDetailPayload,
  parseDeskSignalsPayload,
  type TrackedSignalView,
  type SignalStateEvent,
} from "@/lib/desk/signals-client";

const sampleSignal: TrackedSignalView = {
  id: "sig_1",
  symbol: "XAUUSD",
  timeframe: "m5",
  setup: "liquidity_sweep_reversal",
  direction: "BUY",
  score: 9,
  maxScore: 9,
  rr: 2.8,
  status: "confirmed",
  signalSource: "gate",
  executionSource: "shadow",
  simulatedFillPrice: 3420.1,
  actualFillPrice: null,
  mt5Ticket: null,
  entryPrice: 3420.0,
  stopLoss: 3415.0,
  takeProfit1: 3434.0,
  invalidation: "Break below 3414.5",
  confirmedBarTime: 1_797_249_300_000,
  criteria: [
    { id: "htf_bias", label: "HTF Bias", passed: true, reason: "Bullish H4" },
    { id: "killzone", label: "Killzone", passed: false, reason: "Outside NY AM" },
  ],
  missingConditions: ["Wait for London/NY overlap"],
  comparableStats: { count: 12, winRate: 0.58, avgR: 1.15 },
};

const sampleEvents: SignalStateEvent[] = [
  {
    id: "ev_1",
    signalId: "sig_1",
    fromStatus: "watching",
    toStatus: "confirmed",
    reason: "displacement_close",
    barTimeMs: 1_797_249_300_000,
    source: "gate",
    createdAtMs: 1_797_249_305_000,
  },
];

describe("SignalsTab", () => {
  test("renders required columns and distinguishes shadow vs live execution", () => {
    const html = renderToStaticMarkup(
      <SignalsTab
        isVi={false}
        symbol="XAUUSD"
        signals={[sampleSignal]}
        executionSplit={{
          liveLinkedCount: 0,
          shadowOnlyCount: 1,
          avgLiveSlippagePoints: null,
          liveWinRate: null,
          shadowWinRate: 0.58,
        }}
        loading={false}
        error={null}
        onSelectSignal={() => {}}
        onSelectSymbol={() => {}}
      />,
    );
    expect(html).toContain("XAUUSD");
    expect(html).toContain("9/9");
    expect(html).toContain("2.8");
    expect(html).toContain("gate");
    expect(html).toContain("shadow");
    expect(html).toContain("confirmed");
    expect(html).toContain("Simulated");
  });

  test("renders SignalDetailDrawer with criteria, timeline, and fill separation", () => {
    const html = renderToStaticMarkup(
      <SignalDetailDrawer
        open={true}
        onOpenChange={() => {}}
        signal={sampleSignal}
        events={sampleEvents}
        loading={false}
        isVi={false}
      />,
    );
    expect(html).toContain("HTF Bias");
    expect(html).toContain("Outside NY AM");
    expect(html).toContain("Wait for London/NY overlap");
    expect(html).toContain("displacement_close");
    expect(html).toContain("3414.5");
    expect(html).toContain("58%");
  });

  test("parses live Rust desk_signals JSON shape into normalized views", () => {
    const payload = {
      success: true,
      signals: [
        {
          id: "sig_rust_1",
          source: "shadow",
          symbol: "XAUUSD",
          timeframe: "m15",
          stance: "sell",
          setup: "breakout_retest",
          setupNameEn: "Breakout Retest",
          setupNameVi: "Phá vỡ kiểm lại",
          confirmedBarTime: 1_797_249_300_000,
          entryPrice: 3400.0,
          stopLoss: 3408.0,
          takeProfit1: 3380.0,
          rrRatio: 2.5,
          scoreTotal: 8,
          scoreGrade: "A",
          scorecardJson: JSON.stringify({
            maxPossibleScore: 9,
            items: [
              { id: "htf", name: "HTF Structure", maxScore: 2, score: 2, reason: "Bearish H4" },
              { id: "kz", name: "Killzone", maxScore: 1, score: 0, reason: "Asian session" },
            ],
          }),
          status: "PENDING",
          invalidationReason: "Break above 3408.5",
          signalSource: "mt5",
          executionSource: "shadow",
          simulatedFillPrice: 3399.8,
          actualFillPrice: null,
          mt5Ticket: null,
        },
      ],
      stats: {
        setupBreakdown: [
          { setup: "breakout_retest", closedCount: 10, winRatePct: 60.0, expectancyR: 0.9 },
        ],
      },
      executionSplit: {
        liveLinkedCount: 2,
        shadowOnlyCount: 3,
        avgLiveSlippagePoints: 0.4,
        liveWinRate: 50.0,
        shadowWinRate: 60.0,
      },
    };

    const parsed = parseDeskSignalsPayload(payload);
    expect(parsed.success).toBe(true);
    expect(parsed.executionSplit.liveWinRate).toBe(0.5);
    expect(parsed.executionSplit.shadowWinRate).toBe(0.6);
    expect(parsed.signals).toHaveLength(1);
    const sig = parsed.signals[0]!;
    expect(sig.direction).toBe("SELL");
    expect(sig.score).toBe(8);
    expect(sig.maxScore).toBe(9);
    expect(sig.rr).toBe(2.5);
    expect(sig.invalidation).toBe("Break above 3408.5");
    expect(sig.criteria).toHaveLength(2);
    expect(sig.criteria[0]!.passed).toBe(true);
    expect(sig.criteria[1]!.passed).toBe(false);
    expect(sig.missingConditions).toEqual(["Asian session"]);
    expect(sig.comparableStats).toEqual({ count: 10, winRate: 0.6, avgR: 0.9 });

    const detail = parseDeskSignalDetailPayload({
      success: true,
      signal: { ...payload.signals[0]!, snapshotJson: null },
      events: [
        {
          id: "ev_2",
          signalId: "sig_rust_1",
          fromStatus: "PENDING",
          toStatus: "ACTIVE",
          reason: "entry_filled",
          barTimeMs: 1_797_249_900_000,
          source: "mt5",
          createdAtMs: 1_797_249_905_000,
        },
        {
          id: "ev_1",
          signalId: "sig_rust_1",
          fromStatus: null,
          toStatus: "PENDING",
          reason: "signal_created",
          barTimeMs: 1_797_249_300_000,
          source: "mt5",
          createdAtMs: 1_797_249_305_000,
        },
      ],
    });
    expect(detail.events.map((e) => e.id)).toEqual(["ev_1", "ev_2"]);
    expect(detail.signal?.snapshotCandles).toBeUndefined();
  });

  test("shows explicit fallbacks when snapshot and comparable stats are absent", () => {
    const emptySig: TrackedSignalView = {
      ...sampleSignal,
      comparableStats: null,
      snapshotCandles: undefined,
    };
    const html = renderToStaticMarkup(
      <SignalDetailDrawer
        open={true}
        onOpenChange={() => {}}
        signal={emptySig}
        events={[]}
        loading={false}
        isVi={false}
      />,
    );
    expect(html).toContain("No confirmation snapshot stored");
    expect(html).toContain("Insufficient sample");
  });

  test("avoids nested role=button on table rows and exposes separate symbol and detail buttons", () => {
    const html = renderToStaticMarkup(
      <SignalsTab
        isVi={false}
        symbol="XAUUSD"
        signals={[sampleSignal]}
        executionSplit={{
          liveLinkedCount: 0,
          shadowOnlyCount: 1,
          avgLiveSlippagePoints: null,
          liveWinRate: null,
          shadowWinRate: 0.58,
        }}
        loading={false}
        error={null}
        onSelectSignal={() => {}}
        onSelectSymbol={() => {}}
      />,
    );
    expect(html).not.toMatch(/<tr[^>]*role="button"/);
    expect(html).toContain('data-slot="signal-open-detail"');
    expect(html).toContain('aria-label="Inspect XAUUSD Liquidity Sweep Reversal signal"');
  });

  test("surfaces detail fetch error even when pre-populated signal is present", () => {
    const html = renderToStaticMarkup(
      <SignalDetailDrawer
        open={true}
        onOpenChange={() => {}}
        signal={sampleSignal}
        events={[]}
        loading={false}
        error="Failed to load signal detail (HTTP 500)"
        isVi={false}
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Failed to load signal detail (HTTP 500)");
    expect(html).toContain("Unable to load state transition events.");
    expect(html).not.toContain("No state transition events recorded.");
  });

  test("defaults executionSource to shadow when actualFillPrice and executionSource are null", () => {
    const sig = normalizeTrackedSignal({
      id: "sig_unlinked_live",
      source: "live",
      symbol: "XAUUSD",
      timeframe: "m5",
      stance: "buy",
      setup: "trend_pullback",
      entryPrice: 3400,
      stopLoss: 3395,
      takeProfit1: 3410,
      rrRatio: 2.0,
      scoreTotal: 8,
      status: "PENDING",
      executionSource: null,
      actualFillPrice: null,
    });
    expect(sig).not.toBeNull();
    expect(sig?.executionSource).toBe("shadow");
  });

  test("renders Verified badge, venue order ID, actual fill, and slippage for broker-verified fill", () => {
    const verifiedSig: TrackedSignalView = {
      ...sampleSignal,
      executionSource: "propr",
      executionVenueOrderId: "propr-ord-77",
      actualFillPrice: 3420.45,
      slippagePoints: 0.45,
      sourceDivergenceBps: 1.3,
      verifiedByBroker: true,
    };
    const html = renderToStaticMarkup(
      <SignalDetailDrawer
        open={true}
        onOpenChange={() => {}}
        signal={verifiedSig}
        events={sampleEvents}
        loading={false}
        isVi={false}
      />,
    );
    expect(html).toContain("Verified");
    expect(html).toContain("propr-ord-77");
    expect(html).toContain("3420.45");
    expect(html).toContain("slip 0.45");
    expect(html).toContain("div 1.3bps");
    expect(html).not.toContain('data-slot="signal-link-toggle"');
  });

  test("renders Simulated badge and Link Execution trigger for unlinked signal", () => {
    const html = renderToStaticMarkup(
      <SignalDetailDrawer
        open={true}
        onOpenChange={() => {}}
        signal={sampleSignal}
        events={sampleEvents}
        loading={false}
        isVi={false}
      />,
    );
    expect(html).toContain("Simulated");
    expect(html).toContain('data-slot="signal-link-toggle"');
    expect(html).toContain("Link Execution");
  });

  test("renders Linked · Unverified badge for linked signal not verified by broker", () => {
    const unverifiedLinked: TrackedSignalView = {
      ...sampleSignal,
      executionSource: "propr",
      executionVenueOrderId: "propr-ord-unv-1",
      actualFillPrice: 3420.2,
      verifiedByBroker: false,
    };
    const html = renderToStaticMarkup(
      <SignalDetailDrawer
        open={true}
        onOpenChange={() => {}}
        signal={unverifiedLinked}
        events={sampleEvents}
        loading={false}
        isVi={false}
      />,
    );
    expect(html).toContain("Linked · Unverified");
    expect(html).toContain("propr-ord-unv-1");
    expect(html).not.toContain('data-slot="signal-link-toggle"');
  });

  test("reads milestone snapshot timeframe only when baseTimeframe matches signal timeframe", () => {
    const payload = {
      signal: { id: "s", symbol: "XAUUSD", timeframe: "m5", snapshotJson: null },
      snapshot: { baseTimeframe: "m5", timeframe: "m15", bars: [[1736164800, 100, 102, 99, 101]] },
    };
    const matching = parseDeskSignalDetailPayload(payload);
    expect(matching.signal?.snapshotTimeframe).toBe("m15");
    expect(matching.signal?.snapshotCandles?.[0]?.close).toBe(101);

    payload.snapshot.baseTimeframe = "h1";
    const mismatched = parseDeskSignalDetailPayload(payload);
    expect(mismatched.signal?.snapshotCandles ?? []).toHaveLength(0);
  });
});
