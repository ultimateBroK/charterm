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
      { role: "user", content: [{ type: "text", text: "/pn XAUUSD" }] },
    ];
    const summaryEn = deriveAgentTasks(waitingTurn, true, "en");
    assert.ok(summaryEn);
    assert.equal(summaryEn.items.length, 1);
    assert.equal(summaryEn.items[0]?.status, "active");
    assert.equal(summaryEn.items[0]?.label, "Connecting to model");

    const summaryVi = deriveAgentTasks(waitingTurn, true, "vi");
    assert.equal(summaryVi?.items[0]?.label, "Đang kết nối mô hình");
  });

  it("derives live reasoning, tool-call, and synthesis tasks with symbol context", () => {
    const runningToolsTurn: ThreadMessageLike[] = [
      { role: "user", content: [{ type: "text", text: "/pn XAUUSD" }] },
      {
        role: "assistant",
        content: [
          { type: "reasoning", text: "Checking H1 structure..." },
          {
            type: "tool-call",
            toolCallId: "t1",
            toolName: "economic_calendar",
            status: { type: "complete" },
            result: { events: [] },
          },
          {
            type: "tool-call",
            toolCallId: "t2",
            toolName: "forex_smc",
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
    assert.equal(summary.items[2]?.label, "SMC Structure Scan · XAUUSD H1");
    assert.equal(summary.title, "SMC Structure Scan · XAUUSD H1");
  });

  it("maps show_plan workflow steps and updates statuses dynamically (including forex_full subtools)", () => {
    const planTurn: ThreadMessageLike[] = [
      { role: "user", content: [{ type: "text", text: "/plan-news XAUUSD" }] },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "p1",
            toolName: "show_plan",
            status: { type: "complete" },
            result: {
              id: "plan-1",
              title: "XAUUSD 360° Analysis",
              steps: [
                { id: "s1", title: "Create workflow", status: "completed", tool: "show_plan" },
                { id: "s2", title: "Scan SMC & Sessions", status: "pending", tool: "forex_smc" },
                { id: "s3", title: "Fetch Web & Macro", status: "pending", tool: "forex_web_analysis" },
                { id: "s4", title: "Deliver final plan", status: "pending" },
              ],
            },
          },
          {
            type: "tool-call",
            toolCallId: "t1",
            toolName: "forex_full",
            status: { type: "complete" },
            result: { ok: true },
          },
          {
            type: "tool-call",
            toolCallId: "t2",
            toolName: "forex_web_analysis",
            status: { type: "running" },
          },
        ],
      },
    ];

    const runningSummary = deriveAgentTasks(planTurn, true, "en");
    assert.ok(runningSummary);
    assert.equal(runningSummary.title, "XAUUSD 360° Analysis");
    assert.deepEqual(
      runningSummary.items.map((i) => i.status),
      ["done", "done", "active", "pending"],
    );

    // Finish web analysis and response
    planTurn[1]!.content = [
      planTurn[1]!.content[0]!,
      planTurn[1]!.content[1]!,
      {
        type: "tool-call",
        toolCallId: "t2",
        toolName: "forex_web_analysis",
        status: { type: "complete" },
        result: { kind: "forex_web_analysis", totalArticles: 5 },
      },
      { type: "text", text: "Final plan ready." },
    ];
    const doneSummary = deriveAgentTasks(planTurn, false, "en");
    assert.ok(doneSummary);
    assert.deepEqual(
      doneSummary.items.map((i) => i.status),
      ["done", "done", "done", "done"],
    );
  });
});
