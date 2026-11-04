import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PtcRunner } from "@/lib/ai/workflow/ptc-runner";
import { batchScanWorkflowTool, BatchScanInputSchema } from "./batch-scan-workflow";

describe("PTC Runner (DeepSeek Harness Programmatic Tool Calling)", () => {
  it("executes workflow steps with controlled concurrency", async () => {
    const executed: string[] = [];

    const ptc = new PtcRunner({
      calc: async (input) => {
        const { n } = input as { n: number };
        executed.push(`n-${n}`);
        return n * 2;
      },
    });

    const result = await ptc.executeWorkflow({
      name: "TestWorkflow",
      concurrency: 4,
      steps: [
        { id: "s1", tool: "calc", input: { n: 1 } },
        { id: "s2", tool: "calc", input: { n: 2 } },
        { id: "s3", tool: "calc", input: { n: 3 } },
      ],
    });

    assert.equal(result.workflowName, "TestWorkflow");
    assert.equal(result.successCount, 3);
    assert.equal(result.errorCount, 0);
    assert.equal(result.outputs.get("s1"), 2);
    assert.equal(result.outputs.get("s2"), 4);
    assert.equal(result.outputs.get("s3"), 6);
  });

  it("skips steps when step condition evaluates to false", async () => {
    const ptc = new PtcRunner({
      stepA: async () => ({ proceed: false }),
      stepB: async () => "should-be-skipped",
    });

    const result = await ptc.executeWorkflow({
      name: "ConditionalWorkflow",
      steps: [
        { id: "a", tool: "stepA", input: {} },
        {
          id: "b",
          tool: "stepB",
          input: {},
          condition: (outputs) => {
            const outA = outputs.get("a") as { proceed: boolean } | undefined;
            return outA?.proceed === true;
          },
        },
      ],
    });

    assert.equal(result.successCount, 1);
    const skipped = result.stepResults.find((s) => s.stepId === "b");
    assert.equal(skipped?.status, "skipped");
  });

  it("handles step errors without crashing concurrent tasks", async () => {
    const ptc = new PtcRunner({
      good: async () => "ok",
      bad: async () => {
        throw new Error("API rate limit error");
      },
    });

    const result = await ptc.executeWorkflow({
      name: "ErrorToleranceWorkflow",
      steps: [
        { id: "s1", tool: "good", input: {} },
        { id: "s2", tool: "bad", input: {} },
      ],
    });

    assert.equal(result.successCount, 1);
    assert.equal(result.errorCount, 1);
    assert.equal(result.outputs.get("s1"), "ok");
    const errStep = result.stepResults.find((s) => s.stepId === "s2");
    assert.equal(errStep?.status, "error");
    assert.ok(errStep?.error?.includes("API rate limit error"));
  });
});

describe("batchScanWorkflowTool (Institutional Parallel Market Scan)", () => {
  it("validates input schema bounds", () => {
    assert.throws(() => {
      BatchScanInputSchema.parse({ targets: [] });
    }, "Must reject empty targets array");

    const valid = BatchScanInputSchema.parse({
      targets: [
        { symbol: "EURUSD", timeframe: "m15" },
        { symbol: "GBPUSD", timeframe: "h1" },
      ],
      minConfluence: 65,
    });
    assert.equal(valid.targets.length, 2);
    assert.equal(valid.minConfluence, 65);
  });

  it("executes parallel batch scan across 3 pairs within a single tool step", async () => {
    const EXEC_OPTS = { toolCallId: "test", messages: [] } as never;
    assert.ok(batchScanWorkflowTool.execute, "Tool must implement execute");

    const res = await batchScanWorkflowTool.execute(
      {
        targets: [
          { symbol: "EURUSD", timeframe: "m15" },
          { symbol: "GBPUSD", timeframe: "m15" },
          { symbol: "XAUUSD", timeframe: "m15" },
        ],
        minConfluence: 50,
        sessionCheck: true,
      },
      EXEC_OPTS,
    );

    assert.equal(res.kind, "batch_scan_workflow");
    assert.equal(res.scannedCount, 3);
    assert.ok(res.durationMs > 0);
    assert.ok(Array.isArray(res.topSetups));
    assert.ok(Array.isArray(res.discarded));
    assert.equal(res.topSetups.length + res.discarded.length, 3);

    // Verify top setups structure if any qualified
    for (const setup of res.topSetups) {
      assert.ok(["BULLISH", "BEARISH"].includes(setup.bias));
      assert.ok(setup.confluenceScore >= 50);
      assert.ok(setup.entryPrice > 0);
      assert.ok(setup.stopLoss > 0);
      assert.ok(setup.takeProfit > 0);
      assert.ok(setup.riskReward.startsWith("1:"));
    }

    // Verify model output formatting
    assert.ok(batchScanWorkflowTool.toModelOutput, "Must implement toModelOutput");
    const modelOut = batchScanWorkflowTool.toModelOutput({ output: res } as never) as {
      type: string;
      value: string;
    };
    assert.equal(modelOut.type, "text");
    assert.ok(modelOut.value.includes("BATCH SCAN WORKFLOW"));
    assert.ok(modelOut.value.includes("Đã quét: **3** cặp"));
  });
});
