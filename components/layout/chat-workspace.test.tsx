import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("ChatWorkspace navigation collapse performance guards", () => {
  it("animates ThreadRail and ChatStage on GPU compositor without per-frame CSS width transitions", () => {
    const src = readFileSync(
      join(process.cwd(), "components/layout/chat-workspace.tsx"),
      "utf8",
    );

    expect(src).not.toContain("transition-[width]");
    expect(src).toContain("MemoThreadPane");
    expect(src).toContain("MemoThreadList");
    expect(src).toContain("ChatRailProvider");
    expect(src).toContain("measureContentCenterX");
    expect(src).toContain("translate3d(");
  });
});
