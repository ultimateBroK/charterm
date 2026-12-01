import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

describe("Blog TanStack Start route registration", () => {
  it("defines /_desk/blog/ and /_desk/blog/$slug routes and removes /blog redirect from $.tsx", () => {
    expect(existsSync(join(process.cwd(), "src/routes/_desk.blog.index.tsx"))).toBe(true);
    expect(existsSync(join(process.cwd(), "src/routes/_desk.blog.$slug.tsx"))).toBe(true);

    const splatSrc = readFileSync(join(process.cwd(), "src/routes/$.tsx"), "utf8");
    expect(splatSrc).not.toContain('"/blog": "/"');
    expect(splatSrc).toContain('"/knowledge": "/blog"');
  });
});
