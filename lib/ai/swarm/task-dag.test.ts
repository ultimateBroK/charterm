import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SwarmTaskDAGRunner,
  type TaskDefinition,
} from "./task-dag";

describe("Swarm Task DAG Runner (DeepSeek Harness Agent Teams)", () => {
  it("initializes 4-node committee graph with correct dependency blocking", () => {
    const runner = new SwarmTaskDAGRunner();
    const tasks = runner.getSnapshots();

    assert.equal(tasks.length, 4, "Should initialize 4 committee tasks");

    const smc = tasks.find((t) => t.id === "task-smc");
    const macro = tasks.find((t) => t.id === "task-macro");
    const risk = tasks.find((t) => t.id === "task-risk");
    const lead = tasks.find((t) => t.id === "task-lead");

    assert.ok(smc && smc.status === "pending" && smc.blockedBy.length === 0);
    assert.ok(macro && macro.status === "pending" && macro.blockedBy.length === 0);
    assert.ok(risk && risk.status === "blocked" && risk.blockedBy.includes("task-smc") && risk.blockedBy.includes("task-macro"));
    assert.ok(lead && lead.status === "blocked" && lead.blockedBy.includes("task-risk"));
  });

  it("executes independent tasks concurrently and respects blockedBy dependencies", async () => {
    const executionOrder: string[] = [];
    const smcStarted = Promise.withResolvers<void>();
    const macroStarted = Promise.withResolvers<void>();
    const allowWave1Complete = Promise.withResolvers<void>();

    const customDefinitions: TaskDefinition[] = [
      {
        id: "task-smc",
        subject: "SMC Analysis",
        ownerId: "smc-agent",
        blockedBy: [],
        handler: async () => {
          executionOrder.push("start:smc");
          smcStarted.resolve();
          await allowWave1Complete.promise;
          executionOrder.push("end:smc");
          return { bias: "BULLISH", entry: 1.085 };
        },
      },
      {
        id: "task-macro",
        subject: "Macro Sentinel",
        ownerId: "macro-agent",
        blockedBy: [],
        handler: async () => {
          executionOrder.push("start:macro");
          macroStarted.resolve();
          await allowWave1Complete.promise;
          executionOrder.push("end:macro");
          return { bias: "BULLISH", newsRisk: false };
        },
      },
      {
        id: "task-risk",
        subject: "Risk Guard",
        ownerId: "risk-agent",
        blockedBy: ["task-smc", "task-macro"],
        handler: async (ctx) => {
          const smcOut = ctx.getTaskOutput<{ entry: number }>("task-smc");
          assert.ok(smcOut && smcOut.entry === 1.085, "Risk task must receive SMC output");
          executionOrder.push("start:risk");
          executionOrder.push("end:risk");
          return { recommendedLot: 0.25 };
        },
      },
      {
        id: "task-lead",
        subject: "Execution Lead",
        ownerId: "lead-agent",
        blockedBy: ["task-risk"],
        handler: async (ctx) => {
          const riskOut = ctx.getTaskOutput<{ recommendedLot: number }>("task-risk");
          assert.ok(riskOut && riskOut.recommendedLot === 0.25, "Lead task must receive Risk output");
          executionOrder.push("start:lead");
          executionOrder.push("end:lead");
          return { verdict: "BUY" };
        },
      },
    ];

    const runner = new SwarmTaskDAGRunner(customDefinitions);
    const executionPromise = runner.execute({ symbol: "EURUSD", timeframe: "m15" });

    // Deterministically verify that BOTH SMC and Macro started concurrently before completing
    await Promise.all([smcStarted.promise, macroStarted.promise]);
    assert.ok(executionOrder.includes("start:smc"));
    assert.ok(executionOrder.includes("start:macro"));
    assert.ok(!executionOrder.includes("end:smc"));
    assert.ok(!executionOrder.includes("end:macro"));

    // Release wave 1 to complete
    allowWave1Complete.resolve();
    const result = await executionPromise;

    // Risk must only start AFTER both SMC and Macro end
    const riskStartIdx = executionOrder.indexOf("start:risk");
    const smcEndIdx = executionOrder.indexOf("end:smc");
    const macroEndIdx = executionOrder.indexOf("end:macro");

    assert.ok(riskStartIdx > smcEndIdx, "Risk must start after SMC ends");
    assert.ok(riskStartIdx > macroEndIdx, "Risk must start after Macro ends");

    // Lead must start after Risk ends
    const riskEndIdx = executionOrder.indexOf("end:risk");
    const leadStartIdx = executionOrder.indexOf("start:lead");
    assert.ok(leadStartIdx > riskEndIdx, "Lead must start after Risk ends");

    // All tasks completed
    for (const task of result.tasks.values()) {
      assert.equal(task.status, "completed");
    }
  });

  it("notifies listeners on real-time task state transitions", async () => {
    const events: Array<{ id: string; status: string }> = [];

    const runner = new SwarmTaskDAGRunner([
      {
        id: "task-1",
        subject: "Task 1",
        ownerId: "agent-1",
        blockedBy: [],
        handler: async () => "done-1",
      },
      {
        id: "task-2",
        subject: "Task 2",
        ownerId: "agent-2",
        blockedBy: ["task-1"],
        handler: async () => "done-2",
      },
    ]);

    const unsubscribe = runner.subscribe((updatedTask) => {
      events.push({ id: updatedTask.id, status: updatedTask.status });
    });

    await runner.execute({ symbol: "GBPUSD", timeframe: "h1" });
    unsubscribe();

    // Verify events recorded transitions
    assert.ok(events.some((e) => e.id === "task-1" && e.status === "running"));
    assert.ok(events.some((e) => e.id === "task-1" && e.status === "completed"));
    assert.ok(events.some((e) => e.id === "task-2" && e.status === "running"));
    assert.ok(events.some((e) => e.id === "task-2" && e.status === "completed"));
  });

  it("handles specialist failure gracefully without crashing the graph", async () => {
    const runner = new SwarmTaskDAGRunner([
      {
        id: "task-fail",
        subject: "Failing Task",
        ownerId: "fail-agent",
        blockedBy: [],
        handler: async () => {
          throw new Error("Simulated API 500 error in provider");
        },
      },
      {
        id: "task-dep",
        subject: "Dependent Task",
        ownerId: "dep-agent",
        blockedBy: ["task-fail"],
        handler: async () => "should-not-run",
      },
    ]);

    const result = await runner.execute({ symbol: "USDJPY", timeframe: "m5" });
    const failedTask = result.tasks.get("task-fail");
    const blockedTask = result.tasks.get("task-dep");

    assert.equal(failedTask?.status, "failed");
    assert.equal(failedTask?.error, "Simulated API 500 error in provider");
    assert.equal(blockedTask?.status, "blocked", "Dependent task remains blocked");
  });

  it("runs full institutional committee desk swarm end-to-end", async () => {
    const runner = new SwarmTaskDAGRunner();
    const result = await runner.execute({ symbol: "EURUSD", timeframe: "m15" });

    assert.ok(result.dossier, "Must produce final TradingDeskDossier");
    assert.ok(["BUY", "SELL", "WAIT"].includes(result.dossier.verdict.verdict));
    assert.ok(result.dossier.verdict.confluenceScore >= 0 && result.dossier.verdict.confluenceScore <= 100);
    assert.equal(result.dossier.specialists.length, 4, "Must have 4 specialist reports");

    const roles = result.dossier.specialists.map((s) => s.role);
    assert.ok(roles.includes("smc"));
    assert.ok(roles.includes("macro"));
    assert.ok(roles.includes("risk"));
    assert.ok(roles.includes("lead"));
  });
});
