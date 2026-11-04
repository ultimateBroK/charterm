import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { useBarReplay } from "./use-bar-replay";
import type { TradingCandle } from "@/components/charts/trading-chart";
import type { CommitteeVerdictEvent } from "@/lib/chat/event-log";

function ReplayTestConsumer({
  candles,
  events,
  initialStart = false,
  cursor = 2,
}: {
  candles: TradingCandle[];
  events?: CommitteeVerdictEvent[];
  initialStart?: boolean;
  cursor?: number;
}) {
  const replay = useBarReplay({
    candles,
    timeframe: "m15",
    symbol: "EURUSD",
    events,
  });

  // For testing active state:
  if (initialStart && !replay.isReplayActive) {
    replay.startReplay(cursor);
  }

  return (
    <div data-testid="replay-state">
      <div data-active={String(replay.isReplayActive)} />
      <div data-cursor={String(replay.cursorIndex)} />
      <div data-verdicts-count={String(replay.historicalVerdicts.length)} />
      <div data-active-verdicts={String(replay.activeVerdictsAtCursor.length)} />
      <div data-markers-count={String(replay.replayMarkers.length)} />
      {replay.historicalVerdicts.map((v) => (
        <span key={v.id} data-verdict={v.verdict}>
          {`${v.symbol}:${v.verdict}:${v.confluenceScore}`}
        </span>
      ))}
      {replay.replayMarkers.map((m, i) => (
        <span key={i} data-marker={m.type}>
          {`marker-${m.candleIndex}-${m.type}`}
        </span>
      ))}
    </div>
  );
}

describe("useBarReplay with DeepSeek Event Log Sync", () => {
  const baseTime = 1700000000;
  const mockCandles: TradingCandle[] = Array.from({ length: 5 }, (_, i) => ({
    time: baseTime + i * 900,
    open: 1.085 + i * 0.0005,
    high: 1.086 + i * 0.0005,
    low: 1.0845 + i * 0.0005,
    close: 1.0855 + i * 0.0005,
  }));

  const mockEvents: CommitteeVerdictEvent[] = [
    {
      id: "evt-1",
      sessionId: "sess-test",
      type: "committee/verdict",
      timestamp: (baseTime + 900) * 1000,
      candleIndex: 1,
      symbol: "EURUSD",
      timeframe: "M15",
      verdict: "BUY",
      confluenceScore: 85,
      keyThesis: "Bullish setup bar 1",
    },
    {
      id: "evt-2",
      sessionId: "sess-test",
      type: "committee/verdict",
      timestamp: (baseTime + 2700) * 1000,
      candleIndex: 3,
      symbol: "EURUSD",
      timeframe: "M15",
      verdict: "SELL",
      confluenceScore: 90,
      keyThesis: "Bearish reversal bar 3",
    },
  ];

  it("loads historical committee verdicts into replay state", () => {
    const html = renderToString(
      <ReplayTestConsumer candles={mockCandles} events={mockEvents} />,
    );

    expect(html).toContain('data-active="false"');
    expect(html).toContain('data-verdicts-count="2"');
    expect(html).toContain("EURUSD:BUY:85");
    expect(html).toContain("EURUSD:SELL:90");
    // When replay is inactive, markers are empty
    expect(html).toContain('data-markers-count="0"');
  });

  it("synchronizes committee verdict markers with replay playback cursor", () => {
    // When replay is active at cursorIndex 2 (bars 0, 1, 2 visible):
    // Bar 1 has a BUY signal -> should be included in replay markers.
    // Bar 3 (SELL) is in the future (> cursorIndex 2) -> should NOT be visible yet!
    const html = renderToString(
      <ReplayTestConsumer
        candles={mockCandles}
        events={mockEvents}
        initialStart={true}
        cursor={2}
      />,
    );

    expect(html).toContain('data-active="true"');
    expect(html).toContain('data-cursor="2"');
    // Only 1 marker visible (bar 1)
    expect(html).toContain('data-markers-count="1"');
    expect(html).toContain("marker-1-BUY");
    expect(html).not.toContain("marker-3-SELL");
  });
});
