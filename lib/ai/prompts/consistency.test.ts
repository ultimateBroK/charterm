import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  DESK_SLASH_COMMANDS,
  slashCommandPrimaryLine,
  slashCommandSyntax,
} from "@/lib/desk/slash-commands";
import { SYSTEM_PROMPT, TOOLS } from "./index";

/**
 * Consistency tests: biến mọi drift giữa các lớp tool (registry → route → toolkit render
 * → system prompt → slash commands) thành test fail thay vì lỗi âm thầm lúc runtime.
 *
 * Quy tắc vàng: đổi tên/ thêm tool CHỈ trong lib/ai/prompts/constants.ts (TOOLS) —
 * mọi lớp khác phải import từ đó, KHÔNG hardcode chuỗi.
 */

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

function readRepo(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, "utf8");
}

/** Tool-id demo phía client (render-only, không đăng ký server-side, không nằm trong TOOLS). */
const DEMO_TOOL_IDS = new Set(["show_stats", "run_demo_command"]);

describe("TOOLS registry (single source of truth)", () => {
  it("values are unique and snake_case", () => {
    const values = Object.values(TOOLS);
    assert.equal(new Set(values).size, values.length, "TOOLS values must be unique");
    for (const v of values) {
      assert.match(v, /^[a-z][a-z0-9_]*$/, `tool id must be snake_case: ${v}`);
    }
  });

  it("every tool is registered in app/api/chat/route.ts via [TOOLS.x]", () => {
    const routeSrc = readRepo("app/api/chat/route.ts");
    for (const key of Object.keys(TOOLS)) {
      assert.ok(
        routeSrc.includes(`[TOOLS.${key}]:`),
        `route.ts missing registration for TOOLS.${key}`,
      );
    }
  });

  it("every tool id appears in the composed system prompt", () => {
    for (const value of Object.values(TOOLS)) {
      assert.ok(
        SYSTEM_PROMPT.includes(value),
        `system prompt never mentions tool "${value}" — add it to the routing matrix or a rules section`,
      );
    }
  });

  it("section numbers in the composed prompt are unique and contiguous (no collision, no gap)", () => {
    const numbers = [...SYSTEM_PROMPT.matchAll(/^## (\d+)\./gm)].map((m) =>
      Number(m[1]),
    );
    assert.ok(numbers.length > 0, "expected at least one numbered section");
    const sorted = [...numbers].sort((a, b) => a - b);
    assert.equal(new Set(numbers).size, numbers.length, "duplicate section numbers");
    assert.deepEqual(
      sorted,
      Array.from({ length: numbers.length }, (_, i) => i + 1),
      "section numbers must be 1..N with no gaps",
    );
  });
});

describe("client toolkit render keys", () => {
  const toolkitFiles = [
    "toolkit/forex.tsx",
    "toolkit/plan.tsx",
    "toolkit/stats.tsx",
    "toolkit/terminal.tsx",
    "toolkit/weather.tsx",
  ];

  it("every string-literal key is a registered tool id (or an allowlisted demo tool)", () => {
    const valid = new Set([...Object.values(TOOLS), ...DEMO_TOOL_IDS]);
    for (const file of toolkitFiles) {
      const src = readRepo(file);
      for (const m of src.matchAll(/^  ([a-z_]+): \{\n/gm)) {
        const key = m[1]!;
        assert.ok(
          valid.has(key),
          `${file}: toolkit key "${key}" is not in TOOLS registry (and not an allowlisted demo tool). Import TOOLS from @/lib/ai/prompts/constants instead of hardcoding.`,
        );
      }
    }
  });

  it("computed [TOOLS.x] keys reference real registry entries", () => {
    for (const file of toolkitFiles) {
      const src = readRepo(file);
      for (const m of src.matchAll(/^  \[TOOLS\.([A-Za-z]+)\]: \{/gm)) {
        const key = m[1]!;
        assert.ok(
          key in TOOLS,
          `${file}: [TOOLS.${key}] is not a key of the TOOLS registry`,
        );
      }
    }
  });

  it("all 9 forex renders + show_plan + get_weather use computed TOOLS keys", () => {
    const forex = readRepo("toolkit/forex.tsx");
    const plan = readRepo("toolkit/plan.tsx");
    const weather = readRepo("toolkit/weather.tsx");
    for (const key of [
      "analyzeForex",
      "compareForex",
      "economicCalendar",
      "forexSession",
      "forexSmc",
      "forexFull",
      "forexCorrelation",
      "forexForecast",
      "forexWebAnalysis",
    ]) {
      assert.ok(
        forex.includes(`[TOOLS.${key}]:`),
        `toolkit/forex.tsx should use computed [TOOLS.${key}]`,
      );
    }
    assert.ok(plan.includes("[TOOLS.showPlan]:"));
    assert.ok(weather.includes("[TOOLS.getWeather]:"));
  });
});

describe("slash command single source", () => {
  it("every slash command id resolves and the prompt is generated from it", () => {
    const primaryLine = slashCommandPrimaryLine();
    assert.ok(SYSTEM_PROMPT.includes(primaryLine), "prompt must embed the generated slash command list");
    for (const cmd of DESK_SLASH_COMMANDS) {
      const syntax = slashCommandSyntax(cmd.id);
      assert.ok(syntax.includes(cmd.command), `syntax must include ${cmd.command}`);
      assert.ok(SYSTEM_PROMPT.includes(cmd.command), `prompt must mention ${cmd.command}`);
    }
  });

  it("rejects unknown slash command ids", () => {
    assert.throws(() => slashCommandSyntax("nope"), /Unknown slash command id: nope/);
  });
});
