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
import { BookOpenIcon } from "lucide-react";
import {
  ArticleCard,
  ArticleCallout,
  ArticleCodeBlock,
  ArticleComparisonSplit,
  ArticleDivider,
  ArticleEpigraph,
  ArticleImage,
  ArticleKeyFacts,
  ArticleList,
  ArticleMetricBars,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSpecGrid,
  ArticleStepTimeline,
  ArticleSubheading,
  BlogArticleShell,
  generateNumberedSections,
} from "./blog-article-shell";
import { getBlogTheme } from "./blog-theme-config";
import { DEFAULT_BLOG_READER_PREFS, sanitizeBlogReaderPrefs } from "./blog-reader-context";
import { LARGE_EXIT, SURFACE_ARRIVE } from "@/components/panelui/scroll-header/scroll-header-math";

async function renderWithRouter(entry: string, node: React.ReactElement) {
  const root = createRootRoute({ component: () => node });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: [entry] }),
  });
  await router.load();
  return renderToString(<RouterProvider router={router} />);
}

describe("BlogArticleShell & AMOLED editorial tokens", () => {
  it("renders BlogArticleShell and sections cleanly under SSR (without footer)", () => {
    const html = renderToString(
      <BlogArticleShell
        themeColor="emerald"
        sections={[{ id: "s1", label: "Mở đầu", icon: BookOpenIcon }]}
        showFooter={false}
      >
        <ArticleSection id="s1" title="Mở đầu">
          <ArticleCard>
            <ArticleParagraph>Nội dung nghiên cứu.</ArticleParagraph>
            <ArticleCallout title="Lưu ý">Chi tiết kiểm chứng.</ArticleCallout>
          </ArticleCard>
        </ArticleSection>
      </BlogArticleShell>,
    );
    expect(html).toContain("Mở đầu");
    expect(html).toContain("Nội dung nghiên cứu.");
    expect(html).toContain("Chi tiết kiểm chứng.");
    expect(html).toContain('data-slot="table-of-contents"');
    expect(html).toContain('data-variant="contour"');
    expect(html).toContain("Mục lục");
    expect(html).not.toContain('aria-label="Lọc mục lục"');
    expect(html).toContain('href="#s1"');
    expect(html).toContain('data-slot="toolbar"');
    expect(html).not.toContain('role="meter"');
    expect(html).not.toContain('data-slot="table-of-contents-code"');
  });

  it("renders concise single-line PanelUI contour labels without a permanent search box", () => {
    const sections = Array.from({ length: 8 }, (_, i) => ({
      id: `part-${i}`, label: `Kiến trúc FlowCheck ${i}`, cat: `Phần ${i + 1} · Mục ${i}`, icon: BookOpenIcon,
    }));
    const html = renderToString(
      <BlogArticleShell sections={sections} themeColor="emerald" showFooter={false}>
        <p>Test</p>
      </BlogArticleShell>,
    );
    expect(html).not.toContain('aria-label="Lọc mục lục"');
    expect(html).toContain(">Mục 3<");
    expect(html).toContain('title="4. Kiến trúc FlowCheck 3"');
    expect(html).toContain("truncate");
    expect(html).not.toContain("invisible h-0");
  });

  it("renders BlogArticleShell with TanStack BlogArticleFooter under Router SSR", async () => {
    const html = await renderWithRouter(
      "/blog/market-structure",
      <BlogArticleShell
        themeColor="emerald"
        sections={[{ id: "s1", label: "Mở đầu", icon: BookOpenIcon }]}
      >
        <ArticleSection id="s1" title="Mở đầu">
          <ArticleCard>
            <ArticleParagraph>Nội dung nghiên cứu.</ArticleParagraph>
          </ArticleCard>
        </ArticleSection>
      </BlogArticleShell>,
    );
    expect(html).toContain("Bài đọc hoàn tất");
    expect(html).toContain("Trở về Blog");
  });

  it("removes legacy liquid-glass, BorderBeam, and /knowledge references while clearing MobileBottomNav", () => {
    const shellSrc = readFileSync(
      join(process.cwd(), "components/blog/blog-article-shell.tsx"),
      "utf8",
    );
    expect(shellSrc).not.toContain("BorderBeam");
    expect(shellSrc).not.toContain("liquid-glass");
    expect(shellSrc).not.toContain("@/components/ui/button");
    expect(shellSrc).not.toContain("@/components/ui/popover");
    expect(shellSrc).toContain("@/components/panelui/button");
    expect(shellSrc).toContain("@/components/panelui/table-of-contents");
    expect(shellSrc).toContain("@/components/panelui/frame");
    expect(shellSrc).toContain("@/components/panelui/alert");
    expect(shellSrc).toContain("@/components/panelui/sheet");
    expect(shellSrc).toContain("@/components/panelui/image-viewer");
    expect(shellSrc).toContain("@/components/panelui/menu");
    expect(shellSrc).toContain("@/components/panelui/progress");
    expect(shellSrc).not.toContain("@/components/panelui/range-meter");
    expect(shellSrc).toContain("@/components/panelui/rolling-number");
    expect(shellSrc).toContain("@/components/panelui/toolbar");
    expect(shellSrc).toContain("TableOfContents.Code");
    expect(shellSrc).not.toContain("--chart-5");
    expect(shellSrc).toContain('data-slot="blog-dock-row"');
    expect(shellSrc).toContain('data-slot="mobile-reader-dock"');
    expect(shellSrc).not.toContain("pb-4 border-b border-border-subtle lg:hidden");
    expect(shellSrc).toContain('aria-label="Tùy chỉnh hiển thị đọc"');
    expect(shellSrc).toContain('el.closest("main")');
    expect(shellSrc).not.toContain("scroller.clientHeight + 50");

    const footerSrc = readFileSync(
      join(process.cwd(), "components/blog/blog-article-footer.tsx"),
      "utf8",
    );
    expect(footerSrc).not.toContain("next/navigation");
    expect(footerSrc).not.toContain("next/link");
    expect(footerSrc).not.toContain("/knowledge");
    expect(footerSrc).toContain("@tanstack/react-router");
    expect(footerSrc).toContain('to="/blog"');
  });

  it("returns deterministic AMOLED hairline theme tokens without heavy neon glow or dark-mode red chart-5 leak", () => {
    const t = getBlogTheme("blue");
    expect(t.name).toBe("blue");
    expect(t.shadowGlow).not.toContain("rgba(59,130,246,0.6)");

    const purple = getBlogTheme("purple");
    expect(purple.panelColor).toBe("primary");
    expect(purple.text).not.toContain("--chart-5");
    expect(purple.text).toContain("oklch(");
    expect(purple.text).toContain("_295");
  });

  it("renders Editorial Calm reader attributes, Aa preferences trigger, calm rail, contour TOC with numbered badges, and nested depths", () => {
    const html = renderToString(
      <BlogArticleShell
        themeColor="purple"
        showFooter={false}
        sections={[
          { id: "s1", label: "Mở đầu rất dài cần xuống hai dòng", icon: BookOpenIcon, cat: "Hiện tượng", badge: "01", depth: 0 },
          { id: "s1-code", label: "applyPromo", icon: BookOpenIcon, depth: 1, code: true },
        ]}
      >
        <ArticleSection id="s1" title="Mở đầu rất dài cần xuống hai dòng">
          <ArticleCard variant="purple">
            <ArticleParagraph>Nội dung nghiên cứu.</ArticleParagraph>
          </ArticleCard>
          <ArticlePillarCard pillarNumber={1} title="Phân tích luồng">
            <ArticleParagraph>Chi tiết trụ cột.</ArticleParagraph>
          </ArticlePillarCard>
        </ArticleSection>
      </BlogArticleShell>,
    );
    expect(html).toContain("font-serif");
    expect(html).toContain("font-[family-name:var(--md-font)]");
    expect(html).toContain("blog-typography");
    expect(html).not.toContain("minmax(0,680px)");
    expect(html).not.toContain("max-w-[680px]");
    expect(html).toContain('data-reader-size="md"');
    expect(html).toContain('data-reader-font="sans"');
    expect(html).toContain('data-reader-surface="obsidian"');
    expect(html).toContain('data-reader-focus-paragraphs="false"');
    expect(html).toContain('data-reader-focus-mode="false"');
    expect(html).toContain("blog-calm-rail");
    expect(html).toContain("Mục lục bài viết");
    expect(sanitizeBlogReaderPrefs({ fontFamily: "serif" }).fontFamily).toBe("serif");
    expect(html).not.toContain("transition-[max-width]");
    expect(html).toContain('data-slot="focus-mode-dock"');
    expect(html).toContain("Tùy chỉnh hiển thị đọc");
    expect(html).toContain(">Aa<");
    expect(html).not.toContain('aria-label="Cỡ chữ đọc"');
    expect(html).toContain('data-variant="contour"');
    expect(html).toContain('data-slot="table-of-contents-contour"');
    expect(html).toContain('data-depth="0"');
    expect(html).toContain('data-depth="1"');
    expect(html).toContain('data-slot="table-of-contents-code"');
    expect(html).toContain('data-toc-sub="Phân tích luồng"');
    expect(html).toContain('data-toc-kind="pillar"');
    expect(html).toContain("truncate");
    expect(html).not.toContain("line-clamp-2");
    expect(html.replaceAll("<!-- -->", "")).toContain(
      "01.</span><span>Mở đầu rất dài cần xuống hai dòng</span></h2>",
    );
    expect(html).not.toContain("border-l-2");
  });

  it("renders ArticleEpigraph as an unboxed editorial opening without animate-pulse", () => {
    const html = renderToString(
      <ArticleEpigraph
        kicker="Khảo luận Hiện sinh"
        icon={BookOpenIcon}
        quote="Con người không thực sự thèm khát tự do."
        author="Tác giả: Bocchi981"
        date="2 Tháng 7, 2025"
        sourceUrl="https://viettalk.substack.com/p/test"
        sourceLabel="Substack Gốc"
      />,
    );
    expect(html).toContain('data-slot="article-epigraph"');
    expect(html).toContain("editorial-epigraph");
    expect(html).toContain("font-serif italic");
    expect(html).toContain("Khảo luận Hiện sinh");
    expect(html).toContain("Con người không thực sự thèm khát tự do.");
    expect(html).toContain("Tác giả: Bocchi981");
    expect(html).toContain("2 Tháng 7, 2025");
    expect(html).toContain("Substack Gốc");
    expect(html).not.toContain("animate-pulse");
  });

  it("renders ArticleQuote as an editorial serif pull-quote without border-l-2", () => {
    const html = renderToString(
      <ArticleQuote quote="Nhận định trọng tâm." context="Nguồn trích dẫn" />,
    );
    expect(html).toContain("font-serif italic");
    expect(html).toContain("Nhận định trọng tâm.");
    expect(html).toContain("Nguồn trích dẫn");
    expect(html).not.toContain("border-l-2");
  });

  it("renders ArticleImage using PanelUI ImageViewer.Trigger", () => {
    const html = renderToString(
      <ArticleImage src="/images/test.png" alt="Test chart" caption="Chart caption" />,
    );
    expect(html).toContain('data-slot="image-viewer-trigger"');
    expect(html).toContain("Chart caption");
    expect(html).not.toContain("Phóng to");
  });

  it("computes multi-level contour depths across chapter groups for TableOfContents", () => {
    const html = renderToString(
      <BlogArticleShell
        themeColor="amber"
        showFooter={false}
        sections={[
          { id: "c1-a", label: "Mở đầu chương 1", icon: BookOpenIcon, cat: "Chương 1: Cấu trúc" },
          { id: "c1-b", label: "Chi tiết chương 1", icon: BookOpenIcon, cat: "Chương 1: Cấu trúc" },
          { id: "c2-a", label: "Mở đầu chương 2", icon: BookOpenIcon, cat: "Chương 2: Thanh khoản" },
          { id: "c2-b", label: "Chi tiết chương 2", icon: BookOpenIcon, cat: "Chương 2: Thanh khoản" },
        ]}
      >
        <ArticleSection id="c1-a" title="Mở đầu chương 1">
          <ArticleParagraph>A</ArticleParagraph>
        </ArticleSection>
      </BlogArticleShell>,
    );
    expect(html).toContain('data-depth="0"');
    expect(html).toContain('data-depth="1"');
  });

  it("renders purple ArticleCallout as an editorial left-rail note cleanly without dark-mode chart-5 red leak", () => {
    const html = renderToString(
      <ArticleCallout variant="purple" title="Lưu ý tím">
        Nội dung kiểm chứng.
      </ArticleCallout>,
    );
    expect(html).toContain("editorial-callout");
    expect(html).toContain('data-slot="alert"');
    expect(html).toContain("Lưu ý tím");
    expect(html).toContain("oklch(0.65_0.15_295)");
    expect(html).not.toContain("--chart-5");
  });

  it("defaults reader surface to AMOLED obsidian and migrates legacy v1 charcoal prefs", () => {
    expect(DEFAULT_BLOG_READER_PREFS.surface).toBe("obsidian");
    expect(sanitizeBlogReaderPrefs({ surface: "charcoal" }).surface).toBe("obsidian");
    expect(sanitizeBlogReaderPrefs({ surface: "warm" }).surface).toBe("warm");
    expect(sanitizeBlogReaderPrefs({ v: 2, surface: "charcoal" }).surface).toBe("charcoal");
  });

  it("renders ArticleCodeBlock with semantic tokens and copy button without dark-only classes", () => {
    const html = renderToString(
      <ArticleCodeBlock
        title="Dynamics Module"
        language="python"
        code={"def forward(x):\n    return x"}
      />,
    );
    expect(html).toContain("editorial-code-block");
    expect(html).toContain("Dynamics Module");
    expect(html).toContain("def forward(x):");
    expect(html).toContain("Sao chép");
    expect(html).not.toContain("bg-zinc-950");
    expect(html).not.toContain("bg-black");
  });

  it("defines 66ch prose measure and inline code typography in src/globals.css", () => {
    const css = readFileSync(join(process.cwd(), "src/globals.css"), "utf8");
    expect(css).toContain("--md-measure: 66ch;");
    expect(css).toContain(".blog-prose :not(pre) > code");
    expect(css).toContain(".editorial-code-block");
    expect(css).toContain(".blog-focus-vignette");
  });

  it("orders ScrollHeader fade math ranges so the surface arrives before the hero fades out", () => {
    expect(LARGE_EXIT[0]).toBeGreaterThan(0);
    expect(SURFACE_ARRIVE[0]).toBeLessThan(LARGE_EXIT[0]);
  });

  it("uses flat numbering when each Phần/Chương contains a single section and hierarchical when a chapter groups >= 2 sections", () => {
    const singlePerPart = generateNumberedSections(
      [
        { id: "p1", label: "Một", icon: BookOpenIcon, cat: "Phần 1 · Mở đầu" },
        { id: "p2", label: "Hai", icon: BookOpenIcon, cat: "Phần 2 · Phân tích" },
        { id: "p3", label: "Ba", icon: BookOpenIcon, cat: "Phần 3 · Kết luận" },
      ],
      "auto",
    );
    expect(singlePerPart.sections.map((s) => s.badge)).toEqual(["1", "2", "3"]);

    const multiPerPart = generateNumberedSections(
      [
        { id: "p1a", label: "Một A", icon: BookOpenIcon, cat: "Phần 1 · Mở đầu" },
        { id: "p1b", label: "Một B", icon: BookOpenIcon, cat: "Phần 1 · Mở đầu" },
        { id: "p2a", label: "Hai A", icon: BookOpenIcon, cat: "Phần 2 · Phân tích" },
      ],
      "auto",
    );
    expect(multiPerPart.sections.map((s) => s.badge)).toEqual(["1.1", "1.2", "2.1"]);
  });

  it("renders standardized Markdown-equivalent primitives (ArticleSubheading, ArticleList, ArticleDivider, ArticlePillarCard kicker)", () => {
    const html = renderToString(
      <BlogArticleShell
        themeColor="emerald"
        showFooter={false}
        sections={[{ id: "s1", label: "Phần chính", icon: BookOpenIcon, cat: "Phần 1 · Chuẩn" }]}
      >
        <ArticleSection id="s1" title="Phần chính">
          <ArticleSubheading badge="1.1" title="Mục con cấp 3" />
          <ArticleSubheading badge="1.1.1" level={4} title="Mục con cấp 4" />
          <ArticleList ordered>
            <li>Bước thứ nhất</li>
          </ArticleList>
          <ArticleDivider />
          <ArticlePillarCard pillarNumber={1} kicker="Lỗi lặp #1" title="Thẻ trụ cột">
            <ArticleParagraph>Nội dung thẻ.</ArticleParagraph>
          </ArticlePillarCard>
        </ArticleSection>
      </BlogArticleShell>,
    );
    expect(html).toContain("1.1.");
    expect(html).toContain("1.1.1.");
    expect(html).toContain("<h4");
    expect(html).toContain("<ol");
    expect(html).toContain("editorial-list");
    expect(html).toContain("<hr");
    expect(html).toContain("Lỗi lặp #1");
    expect(html).not.toContain("Trụ cột Lặp #1");
  });

  it("renders ArticleKeyFacts as a flat hairline strip without nested card chrome", () => {
    const html = renderToString(
      <BlogArticleShell
        themeColor="emerald"
        showFooter={false}
        sections={[{ id: "s1", label: "Mở đầu", icon: BookOpenIcon }]}
      >
        <ArticleKeyFacts
          items={[
            { value: "$25,000", label: "Quy mô tài khoản", tone: "default" },
            { value: "10%", label: "Mục tiêu lợi nhuận", tone: "accent" },
            { value: "5%", label: "Giới hạn lỗ ngày", tone: "warning" },
            { value: "8%", label: "Max drawdown", tone: "danger" },
          ]}
        />
      </BlogArticleShell>,
    );
    expect(html).toContain('data-slot="article-key-facts"');
    expect(html).toContain("tabular-nums");
    expect(html).toContain("$25,000");
    expect(html).toContain("Quy mô tài khoản");
    expect(html).toContain("10%");
    expect(html).toContain("Mục tiêu lợi nhuận");
    expect(html).toContain("5%");
    expect(html).toContain("Giới hạn lỗ ngày");
    expect(html).toContain("8%");
    expect(html).toContain("Max drawdown");
    expect(html).toContain("lg:grid-cols-4");
    const stripMatch = html.match(/<dl[^>]*data-slot="article-key-facts"[\s\S]*?<\/dl>/);
    expect(stripMatch).not.toBeNull();
    const stripHtml = stripMatch![0];
    expect(stripHtml).not.toContain("shadow-");
    expect(stripHtml).not.toContain("bg-black");
    expect(stripHtml).not.toContain("text-white");
    expect(stripHtml).toContain("text-warn");
    expect(stripHtml).toContain("text-destructive");
    expect(stripHtml).toContain(getBlogTheme("emerald").text);
    expect(stripHtml).toContain('data-count="4"');
    expect(stripHtml).toContain("justify-end");
  });

  it("renders reusable ArticleSpecGrid, ArticleComparisonSplit, ArticleStepTimeline, and ArticleMetricBars cleanly under SSR", () => {
    const html = renderToString(
      <BlogArticleShell
        themeColor="amber"
        showFooter={false}
        sections={[{ id: "s1", label: "Mở đầu", icon: BookOpenIcon }]}
      >
        <ArticleSpecGrid
          title="Thông số"
          items={[
            { label: "Pháp nhân", value: "Phoenix SAS", hint: "Paris" },
            { label: "Vốn", value: "€20.000", mono: true, tone: "accent" },
          ]}
        />
        <ArticleComparisonSplit
          left={{ label: "Được phép", title: "Tự do", tone: "positive", items: ["Giữ qua đêm"] }}
          right={{ label: "Cấm", title: "Vi phạm", tone: "negative", items: ["Dùng VPN"] }}
        />
        <ArticleStepTimeline
          title="Quy trình"
          items={[
            { title: "Bước 1", meta: "1 ngày", description: "Đặt lệnh" },
            { title: "Bước 2", meta: "5 ngày", description: "Rút tiền" },
          ]}
        />
        <ArticleMetricBars
          title="Phân bố"
          items={[{ label: "1:5", value: 54, max: 144, displayValue: "54 mã" }]}
        />
      </BlogArticleShell>,
    );
    expect(html).toContain('data-slot="article-spec-grid"');
    expect(html).toContain("Phoenix SAS");
    expect(html).toContain('data-slot="article-comparison-split"');
    expect(html).toContain("Giữ qua đêm");
    expect(html).toContain("Dùng VPN");
    expect(html).toContain('data-slot="article-step-timeline"');
    expect(html).toContain("Bước 1");
    expect(html).toContain('data-slot="article-metric-bars"');
    expect(html).toContain("54 mã");
    const proseStart = html.indexOf('data-slot="article-spec-grid"');
    const proseSlice = html.slice(proseStart, html.indexOf('data-slot="focus-mode-dock"'));
    expect(proseSlice).not.toContain("border-l-2");
    expect(proseSlice).not.toContain("shadow-");
  });
});
