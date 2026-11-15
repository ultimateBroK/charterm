import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import {
  useBarReplay,
  mapReplayMarkersToTradingMarkers,
  filterPrimitivesForReplay,
} from "./use-bar-replay";
import type { TradingCandle } from "@/lib/charts/types";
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

  it("filters future overlays strictly beyond cursorTime to prevent replay lookahead", () => {
    const cursorSec = baseTime + 1800; // bar 2
    const filtered = filterPrimitivesForReplay({
      cursorTime: cursorSec,
      boxes: [
        { id: "past-box", top: 1.1, bottom: 1.0, startTime: baseTime, endTime: baseTime + 3600, color: "#00f" },
        { id: "future-box", top: 1.1, bottom: 1.0, startTime: baseTime + 2700, color: "#f00" },
      ],
      lines: [
        {
          key: "ema-like",
          color: "#fff",
          data: [
            { time: baseTime, value: 1.08 },
            { time: baseTime + 1800, value: 1.085 },
            { time: baseTime + 2700, value: 1.09 },
          ],
        },
      ],
      segments: [
        { id: "past-seg", t1: baseTime, y1: 1.08, t2: baseTime + 900, y2: 1.085, color: "#0f0" },
        { id: "future-seg", t1: baseTime + 900, y1: 1.08, t2: baseTime + 2700, y2: 1.09, color: "#f00" },
      ],
      polylines: [
        {
          id: "zig",
          color: "#fff",
          points: [
            { time: baseTime, price: 1.08 },
            { time: baseTime + 900, price: 1.085 },
            { time: baseTime + 2700, price: 1.09 },
          ],
        },
      ],
      bands: [],
      markers: [
        { time: baseTime + 900, position: "belowBar", color: "#0f0", shape: "arrowUp" },
        { time: baseTime + 2700, position: "aboveBar", color: "#f00", shape: "arrowDown" },
      ],
      marks: [
        { id: "m1", time: baseTime + 900, title: "Past News" },
        { id: "m2", time: baseTime + 2700, title: "Future News" },
      ],
      levels: [],
    });

    expect(filtered.boxes.map((b) => b.id)).toEqual(["past-box"]);
    expect(filtered.boxes[0]!.endTime).toBe(cursorSec);
    expect(filtered.lines[0]!.data.length).toBe(2);
    expect(filtered.segments.map((s) => s.id)).toEqual(["past-seg"]);
    expect(filtered.polylines[0]!.points.length).toBe(2);
    expect(filtered.markers.length).toBe(1);
    expect(filtered.marks.map((m) => m.id)).toEqual(["m1"]);

    const replayTradingMarkers = mapReplayMarkersToTradingMarkers([
      { candleIndex: 1, time: baseTime + 900, type: "BUY", verdict: mockEvents[0]! },
    ]);
    expect(replayTradingMarkers[0]?.shape).toBe("arrowUp");
    expect(replayTradingMarkers[0]?.text).toBe("AI BUY");
  });
});
