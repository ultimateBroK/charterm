import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BLOG_POSTS,
  filterBlogPosts,
  getAdjacentBlogPosts,
  getBlogPostBySlug,
  getPopularBlogTags,
  getRelatedBlogPosts,
  parseReadMinutes,
  sortBlogPosts,
} from "./posts-data";
import { BLOG_POST_TITLES, getBlogPostTitleBySlug } from "./post-titles";

describe("lib/blog/posts-data", () => {
  it("contains all 30 unique archived posts with valid cover paths", () => {
    expect(BLOG_POSTS.length).toBe(30);
    const slugs = new Set(BLOG_POSTS.map((p) => p.slug));
    expect(slugs.size).toBe(30);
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

  it("filters by category and case-insensitive search query across title/subtitle/tags/author/category/unaccented", () => {
    const tech = filterBlogPosts(BLOG_POSTS, "tech-ai-philosophy", "");
    expect(tech.length).toBe(6);

    const worldModels = filterBlogPosts(BLOG_POSTS, "all", "yann lecun");
    expect(worldModels.some((p) => p.slug === "a-beginners-guide-to-world-models")).toBe(true);

    const byAuthorMauro = filterBlogPosts(BLOG_POSTS, "all", "Mauro Di Pietro");
    expect(byAuthorMauro.length).toBeGreaterThan(0);

    const byAuthorStephanie = filterBlogPosts(BLOG_POSTS, "all", "Stephanie Kirmer");
    expect(
      byAuthorStephanie.some((p) => p.slug === "understanding-anti-ai-public-opinion"),
    ).toBe(true);

    const byCategoryName = filterBlogPosts(BLOG_POSTS, "all", "tâm lý giao dịch");
    expect(byCategoryName.some((p) => p.category === "trading-psychology")).toBe(true);

    const unaccentedCensorship = filterBlogPosts(BLOG_POSTS, "all", "kiem duyet");
    expect(unaccentedCensorship.length).toBeGreaterThan(0);

    const unaccentedCriminalLaw = filterBlogPosts(BLOG_POSTS, "all", "luat hinh su");
    expect(unaccentedCriminalLaw.length).toBeGreaterThan(0);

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

  it("parses read minutes, sorts posts, computes adjacent neighbors, and aggregates popular tags", () => {
    expect(parseReadMinutes("15 phút đọc")).toBe(15);
    expect(parseReadMinutes("unknown")).toBe(0);

    const shortest = sortBlogPosts(BLOG_POSTS, "shortest");
    const deepest = sortBlogPosts(BLOG_POSTS, "deepest");
    expect(parseReadMinutes(shortest[0]!.readTime)).toBeLessThanOrEqual(
      parseReadMinutes(shortest[shortest.length - 1]!.readTime),
    );
    expect(parseReadMinutes(deepest[0]!.readTime)).toBeGreaterThanOrEqual(
      parseReadMinutes(deepest[deepest.length - 1]!.readTime),
    );

    const featured = sortBlogPosts(BLOG_POSTS, "featured");
    expect(featured[0]?.featured).toBe(true);

    const newest = sortBlogPosts(BLOG_POSTS, "newest");
    expect(newest.length).toBe(BLOG_POSTS.length);

    const firstAdj = getAdjacentBlogPosts(BLOG_POSTS[0]!.slug);
    expect(firstAdj.prev).toBeNull();
    expect(firstAdj.next?.slug).toBe(BLOG_POSTS[1]!.slug);

    const midAdj = getAdjacentBlogPosts(BLOG_POSTS[1]!.slug);
    expect(midAdj.prev?.slug).toBe(BLOG_POSTS[0]!.slug);
    expect(midAdj.next?.slug).toBe(BLOG_POSTS[2]!.slug);

    const lastAdj = getAdjacentBlogPosts(BLOG_POSTS[BLOG_POSTS.length - 1]!.slug);
    expect(lastAdj.next).toBeNull();
    expect(lastAdj.prev?.slug).toBe(BLOG_POSTS[BLOG_POSTS.length - 2]!.slug);

    expect(getAdjacentBlogPosts("non-existent")).toEqual({ prev: null, next: null });

    const tags = getPopularBlogTags(BLOG_POSTS, 5);
    expect(tags.length).toBe(5);
    expect(tags[0]!.count).toBeGreaterThanOrEqual(tags[4]!.count);
  });
});
