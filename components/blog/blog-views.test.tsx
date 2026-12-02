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
import { CodingAgentsSilentFailuresArticle } from "./articles/coding-agents-silent-failures-article";
import { BaTangMienTruBlhs2026Article } from "./articles/ba-tang-mien-tru-blhs-2026-article";
import { ProprHyperliquidPropFirmArticle } from "./articles/propr-hyperliquid-prop-firm-article";
import { Mt5PropJourneyAuditArticle } from "./articles/mt5-prop-journey-audit-article";
import { IndicatorConfluenceGuideArticle } from "./articles/indicator-confluence-guide-article";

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

  it("renders BlogHubPage under Router SSR with Editorial Monograph layout and Serif typography", async () => {
    const html = await renderWithRouter("/blog", <BlogHubPage />);
    expect(html).toContain("Khảo Cứu");
    expect(html).toContain("Charterm Monographs");
    expect(html).toContain("24 bài");
    expect(html).toContain("4 chuyên mục");
    expect(html).not.toContain("5 chuyên mục");
    expect(html).toContain('href="/blog/');
    expect(html).toContain("blog-typography");
    expect(html).toContain("font-serif");
    expect(html).toContain("Tiêu điểm biên tập");
    expect(html).toContain('data-slot="blog-spotlight"');
    expect(html).toContain("--cover-dominant");
    expect(html).not.toContain("PLATE 01");
    expect(html).toContain('role="tablist"');
    expect(html).toContain('data-slot="tabs"');
    expect(html).toContain('data-slot="select-trigger"');
    expect(html).toContain('data-slot="pagination"');
    expect(html).toContain('data-slot="blog-hero-canopy"');
    expect(html).toContain('aria-label="Bài tiêu điểm trước"');
    expect(html).toContain('aria-label="Bài tiêu điểm tiếp theo"');
    expect(html).toContain('data-slot="gradient-ascii"');
    expect(html).toContain("Lưới");
    expect(html).toContain("Danh mục");
    expect(html).toContain("md:sticky md:top-0");
    expect(html).toContain("relative lg:absolute lg:inset-0 flex flex-col");
    expect(html).not.toContain("Tạp chí");
    expect(html).toContain("24 chuyên khảo");
    expect(html).not.toContain('data-slot="tilt-card-title"');
    expect(html).not.toContain("/knowledge");
    expect(html).not.toContain("liquid-glass");

    const filteredHtml = await renderWithRouter("/blog?category=trading-psychology", <BlogHubPage />);
    expect(filteredHtml).toContain('data-slot="blog-spotlight"');
  });

  it("renders BlogPostView hero metadata and PanelUI Breadcrumb for a valid slug", async () => {
    const html = await renderWithRouter(
      "/blog/market-structure",
      <BlogPostView slug="market-structure" />,
    );
    expect(html).toContain("Cấu trúc Thị trường");
    expect(html).toContain("IPDA");
    expect(html).toContain('href="/blog"');
    expect(html).toContain('data-slot="breadcrumb"');
    expect(html).not.toContain('data-slot="breadcrumb-page"');
    expect(html).toContain('data-slot="scroll-header"');
    expect(html).toContain('data-slot="scroll-header-cover"');
    expect(html).toContain('data-slot="scroll-header-large-viewport"');
    expect(html).toContain("blog-cover-atmosphere");
    expect(html).toContain("--cover-dominant");
    expect(html).toContain("lg:justify-between");
    expect(html).toContain("lg:ml-auto");
    expect(html).toContain("max-w-[1600px]");
    expect(html).not.toContain("max-w-[1080px]");
    expect(html).not.toContain("FIG. 00");
    expect(html).not.toContain("Nhấn để phóng to");
    expect(html).toContain("font-serif");
    expect(html).toContain("blog-reader-surface");
    expect(html).toContain('data-reader-focus-mode="false"');
    expect(html).toContain("Chế độ đọc");
    expect(html).toContain("hidden lg:inline-flex");
    expect(html).toContain("grid-cols-2 sm:grid-cols-3");
    expect(html).toContain("pb-24 lg:pb-12");
    expect(html).toContain("shrink-0");
  });

  it("renders PanelUI NotFound fallback linking to /blog for unknown slug", async () => {
    const html = await renderWithRouter(
      "/blog/does-not-exist",
      <BlogPostView slug="does-not-exist" />,
    );
    expect(html).toContain("Không tìm thấy bài viết");
    expect(html).toContain('data-slot="not-found"');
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
    expect(postViewSrc).toContain("scrollRef={scrollerEl ?? undefined}");

    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(deskShellSrc).toContain("mainRef");
    expect(deskShellSrc).toContain("scrollTo");
    expect(deskShellSrc).toContain('isBlog ? "flex-none min-h-full" : undefined');
  });

  it("renders CodingAgentsSilentFailuresArticle with accurate 14/30 Gemini P3 benchmark", async () => {
    const html = await renderWithRouter(
      "/blog/coding-agents-keep-shipping-silent-failures-here-is-how-to-catch-them",
      <CodingAgentsSilentFailuresArticle />,
    );
    expect(html).toContain("14 / 30");
    expect(html).toContain("47% Tỷ lệ phát hiện");
    expect(html).not.toContain("18 / 30");
  });

  it("renders BaTangMienTruBlhs2026Article cleanly under SSR with legal facts and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/ba-tang-mien-tru-bo-luat-hinh-su-2026",
      <BaTangMienTruBlhs2026Article />,
    );
    expect(html).toContain("Điều 26a");
    expect(html).toContain("37/2026/QH16");
    expect(html).toContain("370/2026/NĐ-CP");
    expect(html).toContain("426/2026/NĐ-CP");
    expect(html).toContain("463");
    expect(html).toContain("/images/blog/ba-tang-mien-tru-blhs-2026/ba-tang-khien.jpg");
    expect(html).toContain("/images/blog/ba-tang-mien-tru-blhs-2026/hanh-lang-tam-hoan.jpg");
    expect(html).toContain("/images/blog/ba-tang-mien-tru-blhs-2026/hai-mat-dong-xu.jpg");
  });

  it("renders ProprHyperliquidPropFirmArticle cleanly under SSR with verified stats and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu",
      <ProprHyperliquidPropFirmArticle />,
    );
    expect(html).toContain("$4,58M");
    expect(html).toContain("14,05 %");
    expect(html).toContain("v1.0.5");
    expect(html).toContain("Hyperliquid");
    expect(html).toContain("Full Profit Sweep");
    expect(html).toContain("/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/co-che-drawdown-va-equity.jpg");
    expect(html).toContain("/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/mo-hinh-abook-bbook-hyperliquid.jpg");
    expect(html).toContain("/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/vong-doi-tai-khoan-va-ky-luat.jpg");
  });

  it("renders Mt5PropJourneyAuditArticle cleanly under SSR with verified MT5 forensics and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/giai-phau-111-lenh-mt5-xauusd-hanh-trinh-giao-dich-quy",
      <Mt5PropJourneyAuditArticle />,
    );
    expect(html).toContain("476790922");
    expect(html).toContain("+$435,66");
    expect(html).toContain("+$876,70");
    expect(html).toContain("$10.800,30");
    expect(html).toContain("-$685,79");
    expect(html).toContain("-$1.036,04");
    expect(html).toContain("#54652417");
    expect(html).toContain("#46105144");
    expect(html).toContain(
      "/images/blog/giai-phau-111-lenh-mt5-xauusd-hanh-trinh-giao-dich-quy/can-thiep-tay-va-ao-giac-kiem-soat.jpg",
    );
  });

  it("renders IndicatorConfluenceGuideArticle cleanly under SSR with Charterm indicator suite and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/huong-dan-su-dung-va-ket-hop-chi-bao-charterm",
      <IndicatorConfluenceGuideArticle />,
    );
    expect(html).toContain("EMA 89");
    expect(html).toContain("Anchored VWAP");
    expect(html).toContain("Order Blocks");
    expect(html).toContain("ICT Killzones");
    expect(html).toContain("2638.50");
    expect(html).toContain("R:R");
    expect(html).toContain(
      "/images/blog/huong-dan-su-dung-va-ket-hop-chi-bao-charterm/bon-lop-hop-luu-truc-giao.jpg",
    );
  });
});
