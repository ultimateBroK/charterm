import { expect, test } from "bun:test";
import { hasCandleGap, parseCanonicalFeed, timeframeToMs } from "./feed";

test("Playbook keeps stream and historical feeds distinct", () => {
  expect(parseCanonicalFeed("gate-tradfi-ws")).toBe("gate");
  expect(parseCanonicalFeed("propr-ws")).toBe("propr");
  expect(parseCanonicalFeed("shadow")).toBeNull();
  expect(parseCanonicalFeed(null)).toBeNull();
});

test("Playbook stops simulated tracking at missing candle buckets", () => {
  const t = 1736164800;
  expect(timeframeToMs("m2")).toBe(120_000);
  expect(timeframeToMs("h8")).toBe(28_800_000);
  expect(hasCandleGap("BTCUSD", "m5", "gate", t, t + 300)).toBe(false);
  expect(hasCandleGap("BTCUSD", "m5", "gate", t, t + 600)).toBe(true);
});

test("Playbook reads the broker-independent milestone timeframe from signal detail", async () => {
  const { parseDeskSignalDetailPayload } = await import("@/lib/desk/signals-client");
  const payload = {
    signal: { id: "s", symbol: "XAUUSD", timeframe: "m5", snapshotJson: null },
    snapshot: { baseTimeframe: "m5", timeframe: "m15", bars: [[1736164800, 100, 102, 99, 101]] },
  };
  const detail = parseDeskSignalDetailPayload(payload);
  expect(detail.signal?.snapshotTimeframe).toBe("m15");
  expect(detail.signal?.snapshotCandles?.[0]?.close).toBe(101);
  payload.snapshot.baseTimeframe = "h1";
  expect(parseDeskSignalDetailPayload(payload).signal?.snapshotCandles ?? []).toHaveLength(0);
});
