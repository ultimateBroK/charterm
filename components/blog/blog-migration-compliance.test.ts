import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { BLOG_POSTS } from "@/lib/blog/posts-data";
import { generateNumberedSections } from "./blog-autonumber";
import type { BlogSectionItem } from "./blog-article-shell";

function walkTsx(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walkTsx(full));
    else if (full.endsWith(".ts") || full.endsWith(".tsx")) {
      if (!full.endsWith(".test.ts") && !full.endsWith(".test.tsx")) out.push(full);
    }
  }
  return out;
}

function getArticleSourceMap(): Map<string, { mainSrc: string; allSrc: string; mainRel: string }> {
  const postViewSrc = readFileSync(
    path.join(process.cwd(), "components/blog/blog-post-view.tsx"),
    "utf8",
  );
  const articlesDir = path.join(process.cwd(), "components/blog/articles");
  const out = new Map<string, { mainSrc: string; allSrc: string; mainRel: string }>();

  for (const m of postViewSrc.matchAll(
    /"([^"]+)":\s*\(\)\s*=>\s*import\("\.\/articles\/([^"]+)"\)/g,
  )) {
    const slug = m[1];
    const relModule = `${m[2]}.tsx`;
    const mainPath = path.join(articlesDir, relModule);
    const mainSrc = readFileSync(mainPath, "utf8");
    const subDir = path.join(articlesDir, relModule.replace(/-article\.tsx$/, ""));
    const partFiles = existsSync(subDir) && statSync(subDir).isDirectory() ? walkTsx(subDir) : [];
    const allSrc = [mainSrc, ...partFiles.map((f) => readFileSync(f, "utf8"))].join("\n");
    out.set(slug, { mainSrc, allSrc, mainRel: path.relative(process.cwd(), mainPath) });
  }
  return out;
}

describe("Blog codebase migration compliance", () => {
  const files = walkTsx(path.join(process.cwd(), "components/blog"));

  it("contains zero Next.js, lightweight-charts, legacy shadcn UI, or liquid-glass relics", () => {
    const forbidden = [
      'from "next/',
      "from 'next/",
      'from "lightweight-charts"',
      "@/components/ui/badge",
      "@/components/ui/button",
      "@/components/ui/card",
      "@/components/ui/border-beam",
      "@/components/ui/popover",
      "liquid-glass",
      '"/knowledge"',
    ];
    const violations: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      for (const token of forbidden) {
        if (src.includes(token)) {
          violations.push(`${path.relative(process.cwd(), file)} contains ${token}`);
        }
      }
      if (/\bButton\b[\s\S]{0,160}\basChild\b/.test(src)) {
        violations.push(`${path.relative(process.cwd(), file)} uses Button asChild (use PanelUI render prop)`);
      }
      if (/\b(?:dark:)?border-white\/(?:\[\d*\.?\d+\]|\d+)\b/.test(src)) {
        violations.push(`${path.relative(process.cwd(), file)} contains hardcoded border-white/*`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("keeps blog infrastructure, hub, slide deck, and diagram components free of dark-only/legacy CSS relics", () => {
    const infraFiles = files.filter((file) => {
      const rel = path.relative(path.join(process.cwd(), "components/blog"), file);
      return !rel.startsWith(`articles${path.sep}`);
    });
    const legacyRelicPattern = /\b(?:bg-slate-9\d*|bg-zinc-9\d*|shadow-xl)\b|<input\s+type=["']range["']/;
    const violations: string[] = [];
    for (const file of infraFiles) {
      const src = readFileSync(file, "utf8");
      const match = src.match(legacyRelicPattern);
      if (match) {
        violations.push(`${path.relative(process.cwd(), file)} contains ${match[0]}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("ensures all 36 articles keep TOC IDs valid, avoid duplicate cover images, and sync shell metadata", () => {
    const sourceMap = getArticleSourceMap();
    const violations: string[] = [];

    for (const post of BLOG_POSTS) {
      const entry = sourceMap.get(post.slug);
      if (!entry) {
        violations.push(`Missing article loader entry for slug: ${post.slug}`);
        continue;
      }

      const secBlockMatch = entry.allSrc.match(/const SECTIONS[\s\S]*?=\s*\[([\s\S]*?)\]\s*(?:as const)?;/);
      if (secBlockMatch) {
        const secIds = [...secBlockMatch[1].matchAll(/id:\s*["']([^"']+)["']/g)].map((m) => m[1]);
        const domIds = new Set([...entry.allSrc.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]));
        for (const id of secIds) {
          if (!domIds.has(id)) {
            violations.push(`${entry.mainRel}: TOC section id "${id}" not found in DOM`);
          }
        }
      }

      if (post.coverImage && entry.allSrc.includes(post.coverImage)) {
        violations.push(`${entry.mainRel}: duplicates Hero coverImage "${post.coverImage}" in body`);
      }

      const shellMatch = entry.mainSrc.match(/<BlogArticleShell\b([\s\S]*?)>/);
      if (shellMatch) {
        const props = shellMatch[1];
        const themeMatch = props.match(/themeColor=["']([^"']+)["']/);
        const readMatch = props.match(/readTime=["']([^"']+)["']/);
        if (post.themeColor && themeMatch?.[1] !== post.themeColor) {
          violations.push(
            `${entry.mainRel}: themeColor "${themeMatch?.[1]}" !== posts-data "${post.themeColor}"`,
          );
        }
        if (readMatch?.[1] !== post.readTime) {
          violations.push(
            `${entry.mainRel}: readTime "${readMatch?.[1]}" !== posts-data "${post.readTime}"`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("enforces editorial primitives, semantic surfaces, and consistent section headers across all articles", () => {
    const articleFiles = files.filter((file) => {
      const rel = path.relative(path.join(process.cwd(), "components/blog"), file);
      return rel.startsWith(`articles${path.sep}`);
    });
    const darkOnlyPattern =
      /\b(?:bg-(?:slate|zinc|neutral|gray)-9\d\d|bg-black(?:\/\d+)?|text-zinc-(?:100|200|300)|text-white)\b/;
    const violations: string[] = [];

    for (const file of articleFiles) {
      const src = readFileSync(file, "utf8");
      const rel = path.relative(process.cwd(), file);

      const darkMatch = src.match(darkOnlyPattern);
      if (darkMatch) {
        violations.push(`${rel} contains dark-only class ${darkMatch[0]}`);
      }
      if (/<section\b/.test(src)) {
        violations.push(`${rel} contains raw <section> (use ArticleSection or ArticleEpigraph)`);
      }
      if (/<img\b/.test(src)) {
        violations.push(`${rel} contains raw <img> (use ArticleImage)`);
      }

      for (const m of src.matchAll(/<ArticleSection\b[\s\S]*?\n\s*>/g)) {
        const tag = m[0];
        if (!/\bicon=/.test(tag) || !/\bsubtitle=/.test(tag)) {
          violations.push(`${rel} has ArticleSection missing icon or subtitle`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("uses native PanelUI charts with standardized names instead of EvilCharts, bans raw range inputs, and eliminates slop emojis", () => {
    const evilChartsDir = path.join(process.cwd(), "components/blog/diagrams/evil-charts");
    const chartsDir = path.join(process.cwd(), "components/blog/diagrams/charts");
    const allBlogFiles = [...files, ...walkTsx(path.join(process.cwd(), "lib/blog"))];
    const emojiRe = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u2600-\u27BF]/gu;
    const violations: string[] = [];

    if (existsSync(evilChartsDir)) {
      violations.push("components/blog/diagrams/evil-charts directory must not exist");
    }

    if (!existsSync(chartsDir)) {
      violations.push("components/blog/diagrams/charts directory is missing");
    } else {
      for (const name of readdirSync(chartsDir)) {
        const full = path.join(chartsDir, name);
        if (!statSync(full).isFile()) continue;
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*-chart\.tsx$/.test(name) || name.startsWith("evil-")) {
          violations.push(`components/blog/diagrams/charts/${name} violates <semantic-topic>-chart.tsx convention`);
          continue;
        }
        const expectedExport = name
          .replace(/\.tsx$/, "")
          .split("-")
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join("");
        const src = readFileSync(full, "utf8");
        if (!new RegExp(`export function ${expectedExport}\\s*\\(`).test(src)) {
          violations.push(`components/blog/diagrams/charts/${name} must export function ${expectedExport}()`);
        }
      }
    }

    for (const file of files) {
      const src = readFileSync(file, "utf8");
      const rel = path.relative(process.cwd(), file);
      if (src.includes("@/components/evilcharts/")) {
        violations.push(`${rel} still imports @/components/evilcharts/`);
      }
      if (src.includes("evil-charts")) {
        violations.push(`${rel} still references evil-charts`);
      }
      if (/<Evil[A-Za-z0-9]+/.test(src)) {
        violations.push(`${rel} still renders <Evil*Chart>`);
      }
      if (/\bEvil[A-Z][A-Za-z0-9]*Chart\b/.test(src) || src.includes("EvilChart")) {
        violations.push(`${rel} still references Evil*Chart / EvilChart`);
      }
    }

    for (const file of files) {
      const src = readFileSync(file, "utf8");
      const rel = path.relative(process.cwd(), file);
      if (/<input\s[^>]*type=["']range["']/.test(src)) {
        violations.push(`${rel} contains raw <input type="range"> (use PanelUI Slider)`);
      }
    }

    for (const file of allBlogFiles) {
      const src = readFileSync(file, "utf8");
      const rel = path.relative(process.cwd(), file);
      const matches = (src.match(emojiRe) || []).filter(
        (ch) => ch !== "©" && ch !== "®" && ch !== "™",
      );
      if (matches.length > 0) {
        violations.push(`${rel} contains emoji(s): ${[...new Set(matches)].join(" ")}`);
      }
    }

    expect(violations).toEqual([]);
  });

  it("keeps section heading numbers unique and aligned with Part/Chapter eyebrow badges across all 36 articles", () => {
    const sourceMap = getArticleSourceMap();
    const violations: string[] = [];
    const DummyIcon = () => null;

    for (const [slug, entry] of sourceMap.entries()) {
      const secBlockMatch = entry.allSrc.match(/const SECTIONS[\s\S]*?=\s*\[([\s\S]*?)\]\s*(?:as const)?;/);
      if (!secBlockMatch) continue;

      const items: BlogSectionItem[] = [];
      for (const m of secBlockMatch[1].matchAll(/\{([^{}]+)\}/g)) {
        const body = m[1];
        const id = body.match(/id:\s*["']([^"']+)["']/)?.[1];
        const label = body.match(/label:\s*["']([^"']+)["']/)?.[1] ?? "";
        const cat = body.match(/cat:\s*["']([^"']+)["']/)?.[1];
        const badge = body.match(/badge:\s*["']([^"']+)["']/)?.[1];
        if (id) items.push({ id, label, cat, badge, icon: DummyIcon });
      }

      const { sectionMap } = generateNumberedSections(items, "auto");
      const domBadges: Record<string, { badge?: string; sectionBadge?: string }> = {};
      for (const m of entry.allSrc.matchAll(/<ArticleSection\b([\s\S]*?)>/g)) {
        const attrs = m[1];
        const id = attrs.match(/\bid=["']([^"']+)["']/)?.[1];
        const badge = attrs.match(/\bbadge=["']([^"']+)["']/)?.[1];
        const sectionBadge = attrs.match(/\bsectionBadge=["']([^"']+)["']/)?.[1];
        if (id) domBadges[id] = { badge, sectionBadge };
      }

      const seenNumbers = new Map<string, string>();
      for (const item of items) {
        const dom = domBadges[item.id] ?? {};
        const effectiveCat = dom.badge ?? item.cat ?? "";
        const effectiveNum = dom.sectionBadge ?? sectionMap[item.id]?.badge ?? "";
        const normNum = effectiveNum.replace(/^P/i, "").replace(/^0+(?=\d)/, "");

        if (/^\d+(?:\.\d+)*$/.test(normNum)) {
          const prev = seenNumbers.get(normNum);
          if (prev) {
            violations.push(`${slug}: duplicate section number "${effectiveNum}" on "${item.id}" (already on "${prev}")`);
          } else {
            seenNumbers.set(normNum, item.id);
          }
        }

        const partMatch = effectiveCat.match(/(?:Phần|Chương|Part|Chapter)\s*(\d+)/i);
        if (partMatch && normNum) {
          const partNum = partMatch[1];
          if (normNum !== partNum && !normNum.startsWith(`${partNum}.`)) {
            violations.push(
              `${slug}: section "${item.id}" eyebrow "${effectiveCat}" mismatches number "${effectiveNum}"`,
            );
          }
        }
      }

      // 1) Ban single-section X.1 hierarchy when there is no X.2 anywhere in the article
      const numericBadges = items
        .map((it) => (domBadges[it.id]?.sectionBadge ?? sectionMap[it.id]?.badge ?? "").replace(/^P/i, ""))
        .filter((b) => /^\d+(?:\.\d+)*$/.test(b));
      const hasDotOneOnly =
        numericBadges.length > 2 &&
        numericBadges.filter((b) => /^\d+\.1$/.test(b)).length >= numericBadges.length - 1 &&
        !numericBadges.some((b) => /^\d+\.2$/.test(b));
      if (hasDotOneOnly) {
        violations.push(`${slug}: single-section X.1 numbering without X.2 (${numericBadges.join(", ")})`);
      }

      // 2) Ban zero-padded section numbers ("01".."09") or "P1.1" prefixes
      for (const item of items) {
        const rawBadge = domBadges[item.id]?.sectionBadge ?? item.badge ?? "";
        if (/^0[1-9]$/.test(rawBadge) || /^P\d+/i.test(rawBadge)) {
          violations.push(`${slug}: non-standard badge "${rawBadge}" on "${item.id}" (use unpadded autoNumber)`);
        }
      }

      // 3) Verify every <ArticleSubheading badge="..." /> aligns hierarchically under its parent <ArticleSection>
      for (const secMatch of entry.allSrc.matchAll(/<ArticleSection\b([\s\S]*?)>([\s\S]*?)<\/ArticleSection>/g)) {
        const secAttrs = secMatch[1];
        const secBody = secMatch[2];
        const secId = secAttrs.match(/\bid=["']([^"']+)["']/)?.[1] ?? "";
        const parentNum = (
          domBadges[secId]?.sectionBadge ??
          sectionMap[secId]?.badge ??
          ""
        ).replace(/\.$/, "");
        if (!/^\d+(?:\.\d+)*$/.test(parentNum)) continue;

        for (const subMatch of secBody.matchAll(/<ArticleSubheading\b([\s\S]*?)\/>/g)) {
          const subAttrs = subMatch[1];
          const subBadge = subAttrs.match(/\bbadge=["']([^"']+)["']/)?.[1]?.replace(/\.$/, "");
          if (subBadge && /^\d+(?:\.\d+)*$/.test(subBadge)) {
            if (subBadge === parentNum || !subBadge.startsWith(`${parentNum}.`)) {
              violations.push(
                `${slug}: ArticleSubheading badge "${subBadge}" does not nest under section "${secId}" (${parentNum})`,
              );
            }
          }
        }
      }

      // 4) Ban raw <blockquote> with border-l-2 and leaked raw Markdown backticks in prose
      if (/<blockquote\b[^>]*border-l-2/.test(entry.allSrc)) {
        violations.push(`${slug}: contains raw <blockquote className="...border-l-2..."> (use ArticleQuote)`);
      }
    }

    expect(violations).toEqual([]);
  });

  it("bans leaked raw Markdown formatting (**bold** or `code`) in JSX prose", () => {
    const articleFiles = files.filter((file) => {
      const rel = path.relative(path.join(process.cwd(), "components/blog"), file);
      return rel.startsWith(`articles${path.sep}`);
    });
    const violations: string[] = [];

    for (const file of articleFiles) {
      const rel = path.relative(process.cwd(), file);
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (
          trimmed.startsWith("//") ||
          trimmed.startsWith("*") ||
          line.includes("copyJournalMarkdown") ||
          line.includes("copyChecklistMarkdown") ||
          line.includes("className") ||
          line.includes("${") ||
          line.includes("const ") ||
          line.includes("import ") ||
          line.includes("=>") ||
          line.includes("\\n")
        ) {
          return;
        }
        if (/\*\*[^*]{2,60}\*\*/.test(line) && !line.includes("`")) {
          violations.push(`${rel}:${idx + 1} contains raw **markdown**`);
        }
        if (/`[a-zA-Z0-9_.-][^`\n]{1,40}`/.test(line) && !trimmed.startsWith("`") && !line.includes("`${")) {
          violations.push(`${rel}:${idx + 1} contains raw backtick markdown`);
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
