import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { evaluatePlanTool } from "./evaluate-plan";

const EXEC_OPTS = { toolCallId: "test", messages: [] } as never;

describe("evaluatePlanTool", () => {
  it("has valid input schema", () => {
    assert.ok(evaluatePlanTool.inputSchema);
  });

  it("handles unsupported symbol gracefully", async () => {
    const res = (await evaluatePlanTool.execute!(
      {
        symbol: "UNKNOWN_PAIR_XYZ",
        type: "buy",
        entryPrice: 100,
        timeframe: "m15",
      },
      EXEC_OPTS,
    )) as { error?: string };

    assert.ok(res.error?.includes("Không hỗ trợ"));
  });
});
