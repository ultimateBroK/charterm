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
import { TradersyardFuturesPropFirmArticle } from "./articles/tradersyard-futures-prop-firm-article";
import { GftVsTradersyard25kArticle } from "./articles/gft-vs-tradersyard-25k-article";
import { IqCapitalPropFirmArticle } from "./articles/iq-capital-prop-firm-article";
import { FuturesCfdXauusdGuideArticle } from "./articles/futures-cfd-xauusd-guide-article";
import { XauusdFundamentalsRealChartGuideArticle } from "./articles/xauusd-fundamentals-real-chart-guide-article";
import { PropFirm4WayPlaybook2026Article } from "./articles/prop-firm-4-way-playbook-2026-article";
import { E8MarketsPropFirmArticle } from "./articles/e8-markets-prop-firm-article";
import { ChonQuyPropFirmVuaTuiTienKiemRauDuaArticle } from "./articles/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-article";
import { EquityEdgePropFirmArticle } from "./articles/equity-edge-prop-firm-article";
import { HypernovaPropFirmArticle } from "./articles/hypernova-prop-firm-article";
import { PriceActionPlaybook2026Article } from "./articles/price-action-playbook-2026-article";
import { TinhGianChiBaoDonGianHoaDocThiTruong2026Article } from "./articles/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026-article";
import { SrPriceActionSmcResearch2026Article } from "./articles/sr-price-action-smc-research-2026-article";
import { IndicatorFreeStrategiesSessionCorrelation2026Article } from "./articles/indicator-free-strategies-session-correlation-2026-article";
import { NyOrbFvgOrderflow2026Article } from "./articles/ny-orb-fvg-orderflow-2026-article";
import { VolumeProfileTpoDelta2026Article } from "./articles/volume-profile-tpo-delta-2026-article";
import { FibonacciPivotPointLogic2026Article } from "./articles/fibonacci-pivot-point-logic-2026-article";
import { ChartermRustMigrationBenchmark2026Article } from "./articles/charterm-rust-migration-benchmark-2026-article";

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
    expect(html).toContain("43 bài");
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
    expect(html).toContain("43 chuyên khảo");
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
    expect(html).toContain("+$312,82");
    expect(html).toContain("+$753,86");
    expect(html).toContain("4,04%");
    expect(html).toContain("-$409,04");
    expect(html).toContain("$10.800,30");
    expect(html).toContain("-$685,79");
    expect(html).toContain("-$1.036,04");
    expect(html).toContain("#54652417");
    expect(html).toContain("#55234565");
    expect(html).toContain("#55254531");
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

  it("renders TradersyardFuturesPropFirmArticle cleanly under SSR with verified rules, metrics, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd",
      <TradersyardFuturesPropFirmArticle />,
    );
    expect(html).toContain("$117.120");
    expect(html).toContain("FN 543439a");
    expect(html).toContain("$65.209");
    expect(html).toContain("17:00");
    expect(html).toContain("EoD");
    expect(html).toContain(
      "/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/eod-trailing-drawdown.png",
    );
    expect(html).toContain(
      "/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/futures-exchange-vs-otc-cfd.jpg",
    );
  });

  it("renders GftVsTradersyard25kArticle cleanly under SSR with verified $25K comparison rules, sizing, and charts", async () => {
    const html = await renderWithRouter(
      "/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k",
      <GftVsTradersyard25kArticle />,
    );
    expect(html).toContain("$1.160.018");
    expect(html).toContain("Goat Guard");
    expect(html).toContain("120 giây");
    expect(html).toContain("$2.500");
    expect(html).toContain("$750");
    expect(html).toContain("MGC");
    expect(html).toContain("MNQ");
    expect(html).toContain(
      "/images/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k/so-sanh-von-rui-ro-25k.png",
    );
    expect(html).toContain(
      "/images/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k/kich-ban-lenh-25k-xau-mnq.png",
    );
  });

  it("renders IqCapitalPropFirmArticle cleanly under SSR with verified rules, metrics, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026",
      <IqCapitalPropFirmArticle />,
    );
    expect(html).toContain("BEYOND IQ CAPITAL Ltd.");
    expect(html).toContain("4,7 / 5");
    expect(html).toContain("$5,5M+");
    expect(html).toContain("0,5%");
    expect(html).toContain("15 giây");
    expect(html).toContain("8 ngày");
    expect(html).toContain("IQ Elite");
    expect(html).toContain(
      "/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-da-tai-san-iq-capital.jpg",
    );
    expect(html).toContain(
      "/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/co-che-eod-va-3-strikes.jpg",
    );
    expect(html).toContain(
      "/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/lo-trinh-funded-den-iq-elite.jpg",
    );
  });

  it("renders FuturesCfdXauusdGuideArticle cleanly under SSR with CME MGC/GC specs, $25K transition math, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k",
      <FuturesCfdXauusdGuideArticle />,
    );
    expect(html).toContain("MGC");
    expect(html).toContain("10 troy");
    expect(html).toContain("$750");
    expect(html).toContain("$49");
    expect(html).toContain("Goat Guard");
    expect(html).toContain("04:55");
    expect(html).toContain(
      "/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/xauusd-sang-mgc-gc-anatomy.jpg",
    );
    expect(html).toContain(
      "/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/dong-ho-phien-cme-gio-viet-nam.jpg",
    );
    expect(html).toContain(
      "/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/quy-trinh-lenh-mgc-webtrader.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/cover.jpg",
    );
  });

  it("renders XauusdFundamentalsRealChartGuideArticle cleanly under SSR with verified real XAUUSD data, templates, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te",
      <XauusdFundamentalsRealChartGuideArticle />,
    );
    expect(html).toContain("$107,99");
    expect(html).toContain("3658.55");
    expect(html).toContain("3570.78");
    expect(html).toContain("3605.14");
    expect(html).toContain("EMA 89");
    expect(html).toContain("Anchored VWAP");
    expect(html).toContain(
      "/images/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te/tam-ly-va-bien-do-vang.jpg",
    );
    expect(html).toContain(
      "/images/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te/cau-truc-va-dong-ho-phien-vang.jpg",
    );
    expect(html).toContain(
      "/images/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te/quy-trinh-5-buoc-giao-dich-vang.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te/cover.jpg",
    );
  });

  it("renders PropFirm4WayPlaybook2026Article cleanly under SSR with verified 12/2026 metrics, reset clock, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets",
      <PropFirm4WayPlaybook2026Article />,
    );
    expect(html).toContain("$4.000");
    expect(html).toContain("max(Balance, Equity)");
    expect(html).toContain("05:00");
    expect(html).toContain("06:00");
    expect(html).toContain("Trustpilot");
    expect(html).toContain("ELEV8");
    expect(html).toContain(
      "/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/co-che-4-kieu-drawdown-va-san-ngay.jpg",
    );
    expect(html).toContain(
      "/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/dong-ho-reset-dst-4-quy-gio-viet-nam.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/cover.jpg",
    );
  });

  it("renders E8MarketsPropFirmArticle cleanly under SSR with verified Help Center rules, simulator, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026",
      <E8MarketsPropFirmArticle />,
    );
    expect(html).toContain("E8 Funding LLC");
    expect(html).toContain("$76,7M+");
    expect(html).toContain("E8 Classic (v.2)");
    expect(html).toContain("40% Best Day");
    expect(html).toContain("20 lots");
    expect(html).toContain("$200.000");
    expect(html).toContain(
      "/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-5-goi-simfi-e8-markets.jpg",
    );
    expect(html).toContain(
      "/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/co-che-drawdown-va-payout-buffer.jpg",
    );
    expect(html).toContain(
      "/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/ban-do-luat-hanh-vi-va-trader-viet.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/cover.jpg",
    );
  });

  it("renders ChonQuyPropFirmVuaTuiTienKiemRauDuaArticle cleanly under SSR with 17-firm FAQ matrix, budget advisor, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026",
      <ChonQuyPropFirmVuaTuiTienKiemRauDuaArticle />,
    );
    expect(html).toContain("The5ers");
    expect(html).toContain("Maven Trading");
    expect(html).toContain("Breakout Prop");
    expect(html).toContain("HyroTrader");
    expect(html).toContain("Next Level Funded");
    expect(html).toContain("My Forex Funds");
    expect(html).toContain("UZO");
    expect(html).toContain("Vest Markets");
    expect(html).toContain(
      "/images/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026/ma-tran-17-quy-cfd-va-crypto-2026.jpg",
    );
    expect(html).toContain(
      "/images/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026/lo-trinh-3-tang-ngan-sach-kiem-rau-dua.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026/cover.jpg",
    );
  });

  it("renders EquityEdgePropFirmArticle cleanly under SSR with verified rules, simulator, chart, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026",
      <EquityEdgePropFirmArticle />,
    );
    expect(html).toContain("Equity Edge Ltd");
    expect(html).toContain("2025-00306");
    expect(html).toContain("2-Step Flagship");
    expect(html).toContain("Consistency Score 15%");
    expect(html).toContain("1:100");
    expect(html).toContain("VIP Spot");
    expect(html).toContain(
      "/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/ma-tran-7-mo-hinh-equity-edge-2026.jpg",
    );
    expect(html).toContain(
      "/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/bay-trailing-drawdown-va-consistency-15.jpg",
    );
    expect(html).toContain(
      "/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/lo-trinh-scaling-va-ma-tran-don-bay.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/cover.jpg",
    );
  });

  it("renders HypernovaPropFirmArticle cleanly under SSR with verified on-chain metrics, Rulebook v1.6, simulator, charts, and illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026",
      <HypernovaPropFirmArticle />,
    );
    expect(html).toContain("Hypernova Systems");
    expect(html).toContain("Lemniscap");
    expect(html).toContain("0x429d8f223acb622e5e748f6a7bdf1235b2334fcb");
    expect(html).toContain("$4.331.514");
    expect(html).toContain("6,2 giây");
    expect(html).toContain("Nova Score");
    expect(html).toContain("Rulebook v1.6");
    expect(html).toContain(
      "/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-onchain-arbitrum-hyperliquid.jpg",
    );
    expect(html).toContain(
      "/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/co-che-static-drawdown-va-daily-reset.jpg",
    );
    expect(html).toContain(
      "/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/luong-payout-6-giay-va-nova-score.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/cover.jpg",
    );
  });

  it("renders PriceActionPlaybook2026Article cleanly under SSR with verified math, EST/EDT killzones, calculator, checklist & illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so",
      <PriceActionPlaybook2026Article />,
    );
    expect(html).toContain("Lo, Mamaysky &amp; Wang");
    expect(html).toContain("0,62 – 0,705 – 0,79");
    expect(html).toContain("MIN_EXECUTABLE_SCORE = 8");
    expect(html).toContain("0,08 lot");
    expect(html).toContain("0,15 lot");
    expect(html).toContain("10,75%");
    expect(html).toContain("92,0%");
    expect(html).toContain(
      "/images/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so/giai-phau-nen-cau-truc-va-vung-poi.jpg",
    );
    expect(html).toContain(
      "/images/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so/chuoi-smc-a-va-ba-model-vao-lenh.jpg",
    );
    expect(html).toContain(
      "/images/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so/kien-nhan-va-quan-tri-rui-ro-9-diem.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so/cover.jpg",
    );
  });

  it("renders TinhGianChiBaoDonGianHoaDocThiTruong2026Article cleanly under SSR with cognitive load simulator, chart & illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026",
      <TinhGianChiBaoDonGianHoaDocThiTruong2026Article />,
    );
    expect(html).toContain("Cowan");
    expect(html).toContain("Hick–Hyman");
    expect(html).toContain("Barber");
    expect(html).toContain("Bộ đo tải nhận thức khi bật/tắt 9 chỉ báo");
    expect(html).toContain("6 / 9");
    expect(html).toContain(
      "/images/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026/nhieu-thi-giac-vs-nen-tron.jpg",
    );
    expect(html).toContain(
      "/images/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026/vong-lap-doc-gia-60-giay.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026/cover.jpg",
    );
  });

  it("renders SrPriceActionSmcResearch2026Article cleanly under SSR with microstructure evidence, charts, interactive lab & illustrations", async () => {
    const html = await renderWithRouter(
      "/blog/nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026",
      <SrPriceActionSmcResearch2026Article />,
    );
    expect(html).toContain("Carol Osler");
    expect(html).toContain("Kavajecz");
    expect(html).toContain("+0,45R");
    expect(html).toContain("-0,52R");
    expect(html).toContain("13,13% → 5,58%");
    expect(html).toContain("Chẩn đoán chiến thuật khuyến nghị");
    expect(html).toContain(
      "/images/blog/nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026/ba-lop-vi-mo-so-lenh.jpg",
    );
    expect(html).toContain(
      "/images/blog/nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026/khung-hop-nhat-bon-tang.jpg",
    );
    expect(html).not.toContain(
      "/images/blog/nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026/cover.jpg",
    );
  });

  it("renders IndicatorFreeStrategiesSessionCorrelation2026Article cleanly under SSR with empirical charts and session lab", async () => {
    const html = await renderWithRouter(
      "/blog/chien-thuat-khong-chi-bao-va-tuong-quan-phien-2026",
      <IndicatorFreeStrategiesSessionCorrelation2026Article />,
    );
    expect(html).toContain("Moskowitz");
    expect(html).toContain("Toby Crabel");
    expect(html).toContain("2.022 ngày");
    expect(html).toContain("56,5%");
    expect(html).toContain("49,2%");
    expect(html).toContain("58,1%");
    expect(html).toContain("Phương án thực thi khuyến nghị");
    expect(html).not.toContain(
      "/images/blog/chien-thuat-khong-chi-bao-va-tuong-quan-phien-2026/cover.jpg",
    );
  });

  it("renders NyOrbFvgOrderflow2026Article cleanly under SSR with tables, mermaid diagram, and 10K calculator", async () => {
    const html = await renderWithRouter(
      "/blog/chien-thuat-orderflow-ny-orb-fvg-vang-va-chi-so-my-2026",
      <NyOrbFvgOrderflow2026Article />,
    );
    expect(html).toContain("NY ORB(30m)");
    expect(html).toContain("Gate TradFi");
    expect(html).toContain("PF 1,67");
    expect(html).toContain("+$2.933,75");
    expect(html).toContain("5,49%");
    expect(html).toContain("601–609");
    expect(html).not.toContain(
      "/images/blog/chien-thuat-orderflow-ny-orb-fvg-vang-va-chi-so-my-2026/cover.jpg",
    );
  });

  it("renders VolumeProfileTpoDelta2026Article cleanly under SSR with charts, decision lab, and zero leaked cover image", async () => {
    const html = await renderWithRouter(
      "/blog/volume-profile-tpo-va-delta-giao-dich-dau-gia-thi-truong-2026",
      <VolumeProfileTpoDelta2026Article />,
    );
    expect(html).toContain("Auction Market Theory");
    expect(html).toContain("VPOC");
    expect(html).toContain("Quy tắc 80%");
    expect(html).toContain("Absorption");
    expect(html).toContain("Setup 1: Value Area Edge Fade");
    expect(html).not.toContain(
      "/images/blog/volume-profile-tpo-va-delta-giao-dich-dau-gia-thi-truong-2026/cover.jpg",
    );
  });

  it("renders FibonacciPivotPointLogic2026Article cleanly under SSR with empirical tables, charts, calculator, and zero leaked cover image", async () => {
    const html = await renderWithRouter(
      "/blog/fibonacci-pivot-point-logic-thuc-nghiem-va-chien-thuat-2026",
      <FibonacciPivotPointLogic2026Article />,
    );
    expect(html).toContain("Placebo");
    expect(html).toContain("10.791 ngày");
    expect(html).toContain("83,1%");
    expect(html).toContain("87,3%");
    expect(html).toContain("90,9%");
    expect(html).toContain("59,4%");
    expect(html).toContain("PF 1,24");
    expect(html).toContain("Setup 1: Regime Fade tại R2/S2");
    expect(html).toContain("Chẩn đoán bối cảnh Fibonacci Pivot trước phiên");
    expect(html).not.toContain(
      "/images/blog/fibonacci-pivot-point-logic-thuc-nghiem-va-chien-thuat-2026/cover.jpg",
    );
  });

  it("renders ChartermRustMigrationBenchmark2026Article cleanly under SSR with charts, interactive table, and zero leaked cover image", async () => {
    const html = await renderWithRouter(
      "/blog/charterm-di-chuyen-sang-rust-so-sanh-toc-do-2026",
      <ChartermRustMigrationBenchmark2026Article />,
    );
    expect(html).toContain("1.580×");
    expect(html).toContain("charterm_server");
    expect(html).toContain("charterm_core");
    expect(html).toContain("172,8 MB");
    expect(html).toContain("11,6 MB");
    expect(html).not.toContain(
      "/images/blog/charterm-di-chuyen-sang-rust-so-sanh-toc-do-2026/cover.jpg",
    );
  });
});
