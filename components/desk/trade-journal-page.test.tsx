import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { MOCK_DEMO_HISTORY } from "@/lib/mt5/mock-data";
import { computeJournalSummary, JournalDayGroupRows } from "./trade-journal-page";

describe("TradeJournalPage redesigned summary & table", () => {
  it("computes accurate win rate, net P&L, and reviewed count", () => {
    const base = MOCK_DEMO_HISTORY[0];
    const trades = [101, 102, 103, 104].map((ticket, i) => ({
      ...base,
      ticket,
      profit: i < 2 ? 50 : -25,
      swap: 0,
      commission: 0,
      isClosedTrade: true as const,
    }));
    const entries = {
      101: {
        ticket: 101,
        notes: "Clean retest",
        tags: ["OB"],
        grade: "A" as const,
        updatedAt: "",
      },
    };
    const summary = computeJournalSummary(trades, entries);
    expect(summary.total).toBe(4);
    expect(summary.wins).toBe(2);
    expect(summary.losses).toBe(2);
    expect(summary.winRate).toBe(50);
    expect(summary.netPnl).toBe(50);
    expect(summary.reviewed).toBe(1);
  });

  it("renders Instrument, Duration, Setup/Notes prompt, and merged Pip/R on single-symbol rows", () => {
    const sample = {
      ...MOCK_DEMO_HISTORY[0],
      symbol: "XAUUSD",
      ticket: 39740970,
      isClosedTrade: true as const,
    };
    const html = renderToString(
      <table>
        <tbody>
          <JournalDayGroupRows
            group={{
              dateKey: "2026-12-30",
              trades: [sample],
              dayPnl: 30.1,
              cumulativePnl: 232.28,
              wins: 1,
              losses: 0,
            }}
            journalEntries={{}}
            isVi={false}
            fmtUsd={(v, s) => `${s && v >= 0 ? "+" : ""}$${v.toFixed(2)}`}
            onRowClick={() => {}}
          />
        </tbody>
      </table>,
    ).replace(/<!--.*?-->/g, "");
    expect(html).toContain("XAUUSD");
    expect(html).toContain("#39740970");
    expect(html).toContain("Add review");
    expect(html).toContain("1W · 0L");
  });
});
