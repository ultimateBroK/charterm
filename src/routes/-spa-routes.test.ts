import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

describe("Pure SPA route decoupling", () => {
  it("does not depend on @tanstack/react-start createServerFn in desk routes", () => {
    const deskLayout = readFileSync(
      path.join(process.cwd(), "src/routes/_desk.tsx"),
      "utf8",
    );
    const deskIndex = readFileSync(
      path.join(process.cwd(), "src/routes/_desk.index.tsx"),
      "utf8",
    );
    expect(deskLayout).not.toContain("createServerFn");
    expect(deskLayout).not.toContain("@tanstack/react-start/server");
    expect(deskIndex).not.toContain("createServerFn");
    expect(deskIndex).toContain("/api/desk/series");
  });

  it("wires /_desk/system as a pure SPA route without createServerFn", () => {
    const systemRoutePath = path.join(process.cwd(), "src/routes/_desk.system.tsx");
    expect(existsSync(systemRoutePath)).toBe(true);
    const deskSystem = readFileSync(systemRoutePath, "utf8");
    expect(deskSystem).toContain('createFileRoute("/_desk/system")');
    expect(deskSystem).not.toContain("createServerFn");
    expect(deskSystem).not.toContain("@tanstack/react-start/server");
  });
});
