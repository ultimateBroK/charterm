import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { BLOG_POSTS } from "@/lib/blog/posts-data";
import { ARTICLE_LOADERS, BlogPostView } from "./blog-post-view";
import { BlogHubPage } from "./blog-hub-page";

async function renderWithRouter(entry: string, node: React.ReactElement) {
  const root = createRootRoute({ component: () => node });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: [entry] }),
  });
  await router.load();
  return renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");
}

describe("BlogPostView registry & BlogHubPage SSR", () => {
  it("registers a lazy loader for every single post in BLOG_POSTS", () => {
    for (const post of BLOG_POSTS) {
      expect(typeof ARTICLE_LOADERS[post.slug]).toBe("function");
    }
    expect(Object.keys(ARTICLE_LOADERS).length).toBe(BLOG_POSTS.length);
  });

  it("renders BlogHubPage under Router SSR with all categories and AMOLED card links to /blog", async () => {
    const html = await renderWithRouter("/blog", <BlogHubPage />);
    expect(html).toContain("Khảo Cứu");
    expect(html).toContain("20 bài");
    expect(html).toContain('href="/blog/');
    expect(html).not.toContain("/knowledge");
    expect(html).not.toContain("liquid-glass");
  });

  it("renders BlogPostView hero metadata for a valid slug", async () => {
    const html = await renderWithRouter(
      "/blog/market-structure",
      <BlogPostView slug="market-structure" />,
    );
    expect(html).toContain("Cấu trúc Thị trường");
    expect(html).toContain("IPDA");
    expect(html).toContain('href="/blog"');
  });

  it("renders localized 404 fallback linking to /blog for unknown slug", async () => {
    const html = await renderWithRouter(
      "/blog/does-not-exist",
      <BlogPostView slug="does-not-exist" />,
    );
    expect(html).toContain("Không tìm thấy bài viết");
    expect(html).toContain('href="/blog"');
    expect(html).not.toContain("/knowledge");
  });

  it("resets lightbox on slug change and resets DeskShell main scrollTop on pathname change", () => {
    const postViewSrc = readFileSync(
      join(process.cwd(), "components/blog/blog-post-view.tsx"),
      "utf8",
    );
    expect(postViewSrc).toContain("setIsImageOpen(false)");
    expect(postViewSrc).toMatch(/useEffect\([\s\S]*?setIsImageOpen\(false\)[\s\S]*?\[\s*slug\s*\]/);

    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(deskShellSrc).toContain("mainRef");
    expect(deskShellSrc).toContain("scrollTo");
  });
});
