import { describe, expect, it } from "bun:test";

import {
  buildTimelineNewsPins,
  classifyCalendarEventSession,
  computeNewsSurprise,
  inspectMinuteSnapshot,
  sessionLiquidityAtMinute,
} from "./macro-timeline";
import type { DeskCalendarEvent } from "./types";

describe("classifyCalendarEventSession", () => {
  it("classifies 13:30 UTC during NY AM Open into London + New York and NY AM killzone", () => {
    const result = classifyCalendarEventSession("2026-04-15T13:30:00Z");
    expect(result).not.toBeNull();
    expect(result!.sessions).toEqual(["London", "New York"]);
    expect(result!.killzone).toBe("NY AM");
  });

  it("classifies 13:55 UTC into NY First PM Macro (13:50-14:10 ET during EDT = 17:50-18:10 UTC) or 14:00 UTC NY AM Silver Bullet", () => {
    // 10:00 ET in April (EDT = UTC-4) is 14:00 UTC -> NY Pre-Open Macro (09:50-10:10 ET) + NY AM Silver Bullet (10:00-11:00 ET)
    const result = classifyCalendarEventSession("2026-04-15T14:00:00Z");
    expect(result).not.toBeNull();
    expect(result!.macro).toBe("NY Pre-Open Macro (09:50-10:10)");
    expect(result!.silverBullet).toBe("NY AM Silver Bullet");
  });

  it("returns null for invalid ISO timestamps", () => {
    expect(classifyCalendarEventSession("not-a-date")).toBeNull();
    expect(classifyCalendarEventSession("")).toBeNull();
  });
});

describe("computeNewsSurprise", () => {
  it("computes positive percentage surprise", () => {
    expect(computeNewsSurprise("3.4%", "3.1%")).toEqual({
      delta: 0.3,
      formattedDelta: "+0.3%",
      direction: "beat",
    });
  });

  it("computes negative K surprise", () => {
    expect(computeNewsSurprise("180K", "200K")).toEqual({
      delta: -20,
      formattedDelta: "-20K",
      direction: "miss",
    });
  });

  it("computes inline surprise when equal", () => {
    expect(computeNewsSurprise("2.5%", "2.5%")).toEqual({
      delta: 0,
      formattedDelta: "0%",
      direction: "inline",
    });
  });

  it("returns null when missing or non-numeric", () => {
    expect(computeNewsSurprise(undefined, "3.1%")).toBeNull();
    expect(computeNewsSurprise("3.1%", "")).toBeNull();
    expect(computeNewsSurprise("n/a", "2.0%")).toBeNull();
  });
});

describe("buildTimelineNewsPins", () => {
  it("filters same-day medium/high events and clusters consecutive events within 12 minutes", () => {
    const ref = new Date("2026-04-15T00:00:00Z");
    const events: DeskCalendarEvent[] = [
      {
        title: "CPI m/m",
        currency: "USD",
        at: "2026-04-15T13:30:00Z",
        impact: "medium",
      },
      {
        title: "Core CPI m/m",
        currency: "USD",
        at: "2026-04-15T13:35:00Z",
        impact: "high",
      },
      {
        title: "Crude Inventories",
        currency: "USD",
        at: "2026-04-15T15:00:00Z",
        impact: "low",
      },
      {
        title: "Next Day Release",
        currency: "EUR",
        at: "2026-04-16T08:00:00Z",
        impact: "high",
      },
    ];

    const pins = buildTimelineNewsPins(events, ref);
    expect(pins).toHaveLength(1);
    expect(pins[0]!.utcMin).toBe(13 * 60 + 30);
    expect(pins[0]!.highestImpact).toBe("high");
    expect(pins[0]!.events).toHaveLength(2);
    expect(pins[0]!.leftPct).toBeCloseTo(((13 * 60 + 30) / 1440) * 100, 4);
  });

  it("returns empty array when no events match", () => {
    expect(buildTimelineNewsPins([], new Date("2026-04-15T00:00:00Z"))).toEqual([]);
  });
});

describe("inspectMinuteSnapshot & sessionLiquidityAtMinute", () => {
  it("reports LDN-NY overlap and nearby news at 14:00 UTC", () => {
    const base = new Date("2026-04-15T00:00:00Z");
    const events: DeskCalendarEvent[] = [
      {
        title: "ISM Manufacturing PMI",
        currency: "USD",
        at: "2026-04-15T14:00:00Z",
        impact: "high",
      },
      {
        title: "Far Event",
        currency: "EUR",
        at: "2026-04-15T08:00:00Z",
        impact: "high",
      },
    ];

    const snap = inspectMinuteSnapshot(14 * 60, base, events);
    expect(snap.utcLabel).toBe("14:00");
    expect(snap.utc7Label).toBe("21:00");
    expect(snap.isOverlap).toBe(true);
    expect(snap.activeSessions).toEqual(["London", "New York"]);
    expect(snap.liquidityPct).toBe(Math.round(sessionLiquidityAtMinute(14 * 60) * 100));
    expect(snap.nearbyNews).toHaveLength(1);
    expect(snap.nearbyNews[0]!.title).toBe("ISM Manufacturing PMI");
  });

  it("clamps minuteOfDay to 0..1439", () => {
    const base = new Date("2026-04-15T00:00:00Z");
    expect(inspectMinuteSnapshot(-30, base).utcMin).toBe(0);
    expect(inspectMinuteSnapshot(2000, base).utcMin).toBe(1439);
  });

  it("ramps smoothly across London-NY overlap boundary while preserving mid-session peaks", () => {
    const preOverlap = sessionLiquidityAtMinute(12 * 60 + 30);
    const edgeOverlap = sessionLiquidityAtMinute(13 * 60);
    const peakOverlap = sessionLiquidityAtMinute(14 * 60 + 30);
    expect(preOverlap).toBeCloseTo(0.5, 2);
    expect(edgeOverlap).toBeGreaterThan(preOverlap);
    expect(edgeOverlap).toBeLessThan(peakOverlap);
    expect(peakOverlap).toBe(1);
    expect(sessionLiquidityAtMinute(8 * 60 + 19)).toBeCloseTo(0.72, 2);
  });
});
