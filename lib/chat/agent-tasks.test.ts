import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deriveAgentTasks, type ThreadMessageLike } from "./agent-tasks";

describe("deriveAgentTasks", () => {
  it("returns null when thread is empty or only has a simple completed text reply", () => {
    assert.equal(deriveAgentTasks([], false, "en"), null);

    const simpleTurn: ThreadMessageLike[] = [
      { role: "user", content: [{ type: "text", text: "Hello" }] },
      { role: "assistant", content: [{ type: "text", text: "Hi there!" }] },
    ];
    assert.equal(deriveAgentTasks(simpleTurn, false, "en"), null);
  });

  it("shows a connecting task while waiting for the first assistant token", () => {
    const waitingTurn: ThreadMessageLike[] = [
      { role: "user", content: [{ type: "text", text: "/plan XAUUSD" }] },
    ];
    const summaryEn = deriveAgentTasks(waitingTurn, true, "en");
    assert.ok(summaryEn);
    assert.equal(summaryEn.items.length, 1);
    assert.equal(summaryEn.items[0]?.status, "active");
    assert.equal(summaryEn.items[0]?.label, "Connecting to model");

    const summaryVi = deriveAgentTasks(waitingTurn, true, "vi");
    assert.equal(summaryVi?.items[0]?.label, "Đang kết nối mô hình");
  });

  it("derives live reasoning, unified tool-call, and synthesis tasks with symbol context", () => {
    const runningToolsTurn: ThreadMessageLike[] = [
      { role: "user", content: [{ type: "text", text: "/plan XAUUSD news" }] },
      {
        role: "assistant",
        content: [
          { type: "reasoning", text: "Checking H1 structure..." },
          {
            type: "tool-call",
            toolCallId: "t1",
            toolName: "market_calendar",
            status: { type: "complete" },
            result: { events: [] },
          },
          {
            type: "tool-call",
            toolCallId: "t2",
            toolName: "market_plan",
            args: { symbol: "XAUUSD", timeframe: "h1" },
            status: { type: "running" },
          },
        ],
      },
    ];

    const summary = deriveAgentTasks(runningToolsTurn, true, "en");
    assert.ok(summary);
    assert.equal(summary.items.length, 4);
    assert.deepEqual(
      summary.items.map((i) => i.status),
      ["done", "done", "active", "pending"],
    );
    assert.equal(summary.items[2]?.label, "PA & S/R Multi-TF Plan (XAUUSD H1)");
    assert.equal(summary.title, "PA & S/R Multi-TF Plan (XAUUSD H1)");
  });

  it("supports propr_account and legacy market_smc cleanly", () => {
    const proprTurn: ThreadMessageLike[] = [
      { role: "user", content: [{ type: "text", text: "/propr" }] },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "p1",
            toolName: "propr_account",
            status: { type: "complete" },
            result: { kind: "propr_account", configured: true },
          },
          {
            type: "tool-call",
            toolCallId: "p2",
            toolName: "market_plan",
            args: { symbol: "BTCUSD" },
            status: { type: "complete" },
            result: { kind: "market_plan_full" },
          },
          { type: "text", text: "Done." },
        ],
      },
    ];

    const doneSummary = deriveAgentTasks(proprTurn, false, "vi");
    assert.ok(doneSummary);
    assert.equal(doneSummary.items[0]?.label, "Soi tài khoản quỹ Propr");
    assert.equal(doneSummary.items[1]?.label, "Kế hoạch PA & S/R đa khung (BTCUSD)");
    assert.deepEqual(
      doneSummary.items.map((i) => i.status),
      ["done", "done", "done"],
    );
  });
});
