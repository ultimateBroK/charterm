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
  resolveBlogCategory,
  sortBlogPosts,
} from "./posts-data";
import { BLOG_POST_TITLES, getBlogPostTitleBySlug } from "./post-titles";

describe("lib/blog/posts-data", () => {
  it("contains all 40 unique archived posts with valid cover paths", () => {
    expect(BLOG_POSTS.length).toBe(40);
    const slugs = new Set(BLOG_POSTS.map((p) => p.slug));
    expect(slugs.size).toBe(40);
    for (const post of BLOG_POSTS) {
      expect(post.title.trim().length).toBeGreaterThan(0);
      if (post.coverImage) {
        expect(post.coverImage.startsWith("/images/blog/")).toBe(true);
      }
    }
  });

  it("looks up posts by slug, maintains balanced 4-category distribution, and resolves legacy category aliases", () => {
    expect(getBlogPostBySlug("market-structure")?.category).toBe("trading-craft");
    expect(getBlogPostBySlug("hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026")?.category).toBe("prop-firms");
    expect(getBlogPostBySlug("wall-street-co-may-san-xuat-khung")?.category).toBe("social-political-analysis");
    expect(getBlogPostBySlug("non-existent-slug")).toBeUndefined();

    expect(filterBlogPosts(BLOG_POSTS, "prop-firms", "").length).toBe(10);
    expect(filterBlogPosts(BLOG_POSTS, "trading-craft", "").length).toBe(11);
    expect(filterBlogPosts(BLOG_POSTS, "tech-ai-philosophy", "").length).toBe(6);
    expect(filterBlogPosts(BLOG_POSTS, "social-political-analysis", "").length).toBe(13);

    expect(resolveBlogCategory("prop-firms")).toBe("prop-firms");
    expect(resolveBlogCategory("market-structure")).toBe("trading-craft");
    expect(resolveBlogCategory("trading-psychology")).toBe("trading-craft");
    expect(resolveBlogCategory("unknown-category")).toBe("all");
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
    expect(byCategoryName.some((p) => p.category === "trading-craft")).toBe(true);

    const byParentLabel = filterBlogPosts(BLOG_POSTS, "all", "quy prop");
    expect(byParentLabel.some((p) => p.category === "prop-firms")).toBe(true);

    const unaccentedCensorship = filterBlogPosts(BLOG_POSTS, "all", "kiem duyet");
    expect(unaccentedCensorship.length).toBeGreaterThan(0);

    const unaccentedCriminalLaw = filterBlogPosts(BLOG_POSTS, "all", "luat hinh su");
    expect(unaccentedCriminalLaw.length).toBeGreaterThan(0);

    const empty = filterBlogPosts(BLOG_POSTS, "trading-craft", "zzz-no-match");
    expect(empty).toEqual([]);
  });

  it("returns related posts excluding the current slug and preferring same category + shared topical tags", () => {
    const related = getRelatedBlogPosts("market-structure", 2);
    expect(related.length).toBe(2);
    expect(related.every((p) => p.slug !== "market-structure")).toBe(true);
    expect(related[0]?.category).toBe("trading-craft");

    const hypernovaRelated = getRelatedBlogPosts(
      "hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026",
      2,
    );
    expect(hypernovaRelated[0]?.slug).toBe("propr-hyperliquid-prop-firm-luat-va-so-lieu");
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

  it("parses read minutes, curates 6 featured posts, sorts chronologically, computes adjacent neighbors, and filters meta-tags out of popular tags", () => {
    expect(parseReadMinutes("15 phút đọc")).toBe(15);
    expect(parseReadMinutes("unknown")).toBe(0);

    const featuredPosts = BLOG_POSTS.filter((p) => p.featured);
    expect(featuredPosts.length).toBe(6);
    expect(new Set(featuredPosts.map((p) => p.category)).size).toBe(4);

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
    expect(featured[5]?.featured).toBe(true);
    expect(featured[6]?.featured).toBe(false);

    const newest = sortBlogPosts(BLOG_POSTS, "newest");
    expect(newest.length).toBe(BLOG_POSTS.length);
    expect(newest.map((p) => p.slug)).toEqual(BLOG_POSTS.map((p) => p.slug));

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
    const tagNames = tags.map((t) => t.tag);
    expect(tagNames).not.toContain("Bocchi981");
    expect(tagNames).not.toContain("VietTalk");
    expect(tagNames).not.toContain("Towards Data Science");
  });
});
