import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  DESK_SLASH_COMMANDS,
  slashCommandPrimaryLine,
  slashCommandSyntax,
} from "@/lib/desk/slash-commands";
import { SYSTEM_PROMPT, SYSTEM_STRUCTURE, TOOLS } from "./index";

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

describe("TOOLS registry (single source of truth)", () => {
  it("values are unique and snake_case", () => {
    const values = Object.values(TOOLS);
    assert.equal(new Set(values).size, values.length, "TOOLS values must be unique");
    for (const v of values) {
      assert.match(v, /^[a-z][a-z0-9_]*$/, `tool id must be snake_case: ${v}`);
    }
  });

  it("every tool is registered in Rust charterm_server ai/tools/mod.rs", () => {
    const rustToolsSrc = readRepo("crates/charterm_server/src/ai/tools/mod.rs");
    for (const [key, toolId] of Object.entries(TOOLS)) {
      assert.ok(
        rustToolsSrc.includes(`"${toolId}"`),
        `charterm_server ai/tools/mod.rs missing registration for TOOLS.${key} ("${toolId}")`,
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
  ];

  it("every tool in TOOLS registry has a registered client UI renderer (2-way consistency)", () => {
    const combinedSrc = toolkitFiles.map(readRepo).join("\n");
    for (const [key, toolId] of Object.entries(TOOLS)) {
      assert.ok(
        combinedSrc.includes(`[TOOLS.${key}]:`),
        `Missing client renderer: Tool "${key}" (id: "${toolId}") is in TOOLS registry but not registered in toolkit/ (toolkit/forex.tsx or toolkit/plan.tsx). Every backend tool must have a matching client UI renderer!`,
      );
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

  it("no unauthorized string-literal keys or legacy demo tools in client toolkit", () => {
    const valid = new Set(Object.values(TOOLS));
    for (const file of toolkitFiles) {
      const src = readRepo(file);
      for (const m of src.matchAll(/^  ([a-z_]+): \{\n/gm)) {
        const key = m[1]!;
        assert.ok(
          valid.has(key),
          `${file}: toolkit key "${key}" is not in TOOLS registry. All tools must use computed [TOOLS.x] keys.`,
        );
      }
    }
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

describe("visual & line-break structure invariants", () => {
  it("uses sleek terminal glyphs, live chart block, compact tables, and checklist without GitHub alert tags", () => {
    assert.ok(!/\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i.test(SYSTEM_STRUCTURE));
    assert.ok(SYSTEM_STRUCTURE.includes("### ◈ Biểu Đồ Giá"));
    assert.ok(SYSTEM_STRUCTURE.includes("```chart"));
    assert.ok(!SYSTEM_STRUCTURE.includes("### ◈ Bản Đồ Giá"));
    assert.ok(SYSTEM_STRUCTURE.includes("- [ ]"));
    assert.ok(SYSTEM_STRUCTURE.includes("| Khung | Xu hướng | S / R Chính | Tín Hiệu PA |"));
    assert.ok(SYSTEM_STRUCTURE.includes("| Kèo | Entry → SL | Take Profit (R:R) | Lot (1% Risk) | Hủy Kèo |"));
  });

  it("uses bullet lists for metadata lines so CommonMark never collapses them into one paragraph", () => {
    assert.ok(SYSTEM_STRUCTURE.includes("- **Trạng thái**:"));
    assert.ok(SYSTEM_STRUCTURE.includes("- **Cấu trúc**:"));
    assert.ok(SYSTEM_STRUCTURE.includes("- **Hành động**:"));
    assert.ok(SYSTEM_STRUCTURE.includes("- **Tin tức**:"));
    assert.ok(SYSTEM_STRUCTURE.includes("- **Phiên tới**:"));
  });
});
