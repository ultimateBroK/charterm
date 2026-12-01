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
  ArticleParagraph,
  ArticleSection,
  BlogArticleShell,
} from "./blog-article-shell";
import { getBlogTheme } from "./blog-theme-config";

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
    expect(shellSrc).toContain("@/components/panelui/button");
    expect(shellSrc).toContain("bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-22 md:bottom-12");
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

  it("returns deterministic AMOLED hairline theme tokens without heavy neon glow", () => {
    const t = getBlogTheme("blue");
    expect(t.name).toBe("blue");
    expect(t.shadowGlow).not.toContain("rgba(59,130,246,0.6)");
  });
});
