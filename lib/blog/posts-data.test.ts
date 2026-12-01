import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BLOG_POSTS,
  filterBlogPosts,
  getBlogPostBySlug,
  getRelatedBlogPosts,
} from "./posts-data";
import { BLOG_POST_TITLES, getBlogPostTitleBySlug } from "./post-titles";

describe("lib/blog/posts-data", () => {
  it("contains all 20 unique archived posts with valid cover paths", () => {
    expect(BLOG_POSTS.length).toBe(20);
    const slugs = new Set(BLOG_POSTS.map((p) => p.slug));
    expect(slugs.size).toBe(20);
    for (const post of BLOG_POSTS) {
      expect(post.title.trim().length).toBeGreaterThan(0);
      if (post.coverImage) {
        expect(post.coverImage.startsWith("/images/blog/")).toBe(true);
      }
    }
  });

  it("looks up posts by slug and returns undefined for unknown slugs", () => {
    expect(getBlogPostBySlug("market-structure")?.category).toBe("market-structure");
    expect(getBlogPostBySlug("non-existent-slug")).toBeUndefined();
  });

  it("filters by category and case-insensitive search query across title/subtitle/tags", () => {
    const tech = filterBlogPosts(BLOG_POSTS, "tech-ai-philosophy", "");
    expect(tech.length).toBe(6);

    const worldModels = filterBlogPosts(BLOG_POSTS, "all", "yann lecun");
    expect(worldModels.some((p) => p.slug === "a-beginners-guide-to-world-models")).toBe(true);

    const empty = filterBlogPosts(BLOG_POSTS, "market-structure", "zzz-no-match");
    expect(empty).toEqual([]);
  });

  it("returns related posts excluding the current slug and preferring the same category", () => {
    const related = getRelatedBlogPosts("market-structure", 2);
    expect(related.length).toBe(2);
    expect(related.every((p) => p.slug !== "market-structure")).toBe(true);
    expect(related[0]?.category).toBe("market-structure");
  });

  it("keeps lightweight BLOG_POST_TITLES synchronized with BLOG_POSTS and decouples CommandBar from full posts-data", () => {
    expect(Object.keys(BLOG_POST_TITLES).length).toBe(BLOG_POSTS.length);
    for (const post of BLOG_POSTS) {
      expect(getBlogPostTitleBySlug(post.slug)).toBe(post.title);
    }
    const commandBarSrc = readFileSync(
      join(process.cwd(), "components/shell/command-bar.tsx"),
      "utf8",
    );
    expect(commandBarSrc).toContain("@/lib/blog/post-titles");
    expect(commandBarSrc).not.toContain("@/lib/blog/posts-data");
  });
});
