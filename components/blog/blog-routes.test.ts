import { describe, expect, it } from "bun:test";
import redirects from "@/lib/shell/legacy-redirects.json";
import { existsSync } from "node:fs";
import { join } from "node:path";

describe("Blog TanStack Start route registration", () => {
  it("defines /_desk/blog/ and /_desk/blog/$slug routes and removes /blog redirect from $.tsx", () => {
    expect(existsSync(join(process.cwd(), "src/routes/_desk.blog.index.tsx"))).toBe(true);
    expect(existsSync(join(process.cwd(), "src/routes/_desk.blog.$slug.tsx"))).toBe(true);

    expect(redirects).not.toHaveProperty("/blog");
    expect(redirects["/knowledge"]).toBe("/blog");
  });
});
