import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { BLOG_POST_TITLES } from "@/lib/blog/post-titles";
import { BLOG_POSTS, parseReadMinutes } from "@/lib/blog/posts-data";

const BANNED_SLOP_PHRASES = [
  "giải mã",
  "giải phẫu",
  "nghịch lý",
  "những cái bẫy",
  "tử huyệt",
  "chìa khóa",
  "bí mật",
  "toàn cảnh",
  "bức tranh",
  "toàn diện",
  "chuyên sâu",
  "kiểm toán trực tiếp",
  "tuyệt đối",
  "về bản chất",
  "cốt lõi",
  "đáng chú ý",
  "hãy cùng",
  "không chỉ là",
  "mà còn là",
  "thực tế phũ phàng",
  "sự thật trần trụi",
  "tối ưu hóa",
  "đột phá",
  "lưỡi dao",
  "con dao hai lưỡi",
  "seamless",
  "game-changer",
  "unlock",
  "elevate",
  "empower",
  "next-level",
  "cutting-edge",
  "revolutionary",
] as const;

const PROSE_CONTAINER_TAGS = new Set([
  "ArticleParagraph",
  "ArticleList",
  "ArticleCallout",
  "ArticleQuote",
  "ArticlePillarCard",
  "ArticleEpigraph",
  "Table.Cell",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getPropFirmArticlePaths(): Map<string, string> {
  const postViewSrc = readFileSync(
    path.join(process.cwd(), "components/blog/blog-post-view.tsx"),
    "utf8",
  );
  const articlesDir = path.join(process.cwd(), "components/blog/articles");
  const out = new Map<string, string>();
  for (const m of postViewSrc.matchAll(
    /"([^"]+)":\s*\(\)\s*=>\s*import\("\.\/articles\/([^"]+)"\)/g,
  )) {
    out.set(m[1], path.join(articlesDir, `${m[2]}.tsx`));
  }
  return out;
}

/**
 * Strip JS/TS/JSX comments while preserving line count and avoiding URLs (`https://`).
 */
function stripComments(source: string): string {
  let out = "";
  let i = 0;
  let quote: string | null = null;

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (quote) {
      out += ch;
      if (ch === "\\" && i + 1 < source.length) {
        out += source[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }

    if (ch === "{" && next === "/" && source[i + 2] === "*") {
      const end = source.indexOf("*/}", i + 3);
      if (end === -1) break;
      out += " ";
      i = end + 3;
      continue;
    }

    if (ch === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      if (end === -1) break;
      out += " ";
      i = end + 2;
      continue;
    }

    if (ch === "/" && next === "/") {
      const end = source.indexOf("\n", i + 2);
      if (end === -1) break;
      out += "\n";
      i = end + 1;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    }

    out += ch;
    i += 1;
  }

  return out;
}

/**
 * Extract the JSX returned by component/render blocks (skipping imports/types/data arrays outside JSX).
 */
function findMatchingCloseBrace(src: string, openIndex: number): number {
  let depth = 0;
  let i = openIndex;
  let quote: string | null = null;
  while (i < src.length) {
    const ch = src[i];
    if (quote) {
      if (ch === "\\" && i + 1 < src.length) {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      i += 1;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }
  return src.length - 1;
}

/**
 * Parse the attribute slice of an opening JSX tag starting at `start` (pointing at `<`).
 * Returns `{ tagName, attrs, endIndex, selfClosing }`.
 */
function readOpeningTag(
  src: string,
  start: number,
): { tagName: string; attrs: string; endIndex: number; selfClosing: boolean } | null {
  const nameMatch = src.slice(start + 1).match(/^([A-Za-z][A-Za-z0-9.]*)/);
  if (!nameMatch) return null;
  const tagName = nameMatch[1];
  let i = start + 1 + tagName.length;
  let quote: string | null = null;
  let braceDepth = 0;

  while (i < src.length) {
    const ch = src[i];
    if (quote) {
      if (ch === "\\" && i + 1 < src.length) {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (braceDepth === 0 && (ch === '"' || ch === "'" || ch === "`")) {
      quote = ch;
      i += 1;
      continue;
    }
    if (ch === "{") {
      braceDepth += 1;
      i += 1;
      continue;
    }
    if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
      i += 1;
      continue;
    }
    if (braceDepth === 0 && ch === ">") {
      const attrs = src.slice(start + 1 + tagName.length, i);
      const selfClosing = attrs.trimEnd().endsWith("/");
      return {
        tagName,
        attrs: selfClosing ? attrs.trimEnd().slice(0, -1) : attrs,
        endIndex: i,
        selfClosing,
      };
    }
    i += 1;
  }
  return null;
}

function getStringAttrValues(attrs: string, names: readonly string[]): string[] {
  const values: string[] = [];
  for (const name of names) {
    const dq = new RegExp(`(?:^|\\s)${name}\\s*=\\s*"([^"]*)"`, "g");
    for (const m of attrs.matchAll(dq)) values.push(m[1]);
    const sq = new RegExp(`(?:^|\\s)${name}\\s*=\\s*'([^']*)'`, "g");
    for (const m of attrs.matchAll(sq)) values.push(m[1]);
    const braced = new RegExp(`(?:^|\\s)${name}\\s*=\\s*\\{\\s*(["'])([\\s\\S]*?)\\1\\s*\\}`, "g");
    for (const m of attrs.matchAll(braced)) values.push(m[2]);
  }
  return values;
}

function findMatchingCloseBracket(src: string, openIndex: number): number {
  let depth = 0;
  let i = openIndex;
  let quote: string | null = null;
  while (i < src.length) {
    const ch = src[i];
    if (quote) {
      if (ch === "\\" && i + 1 < src.length) {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      i += 1;
      continue;
    }
    if (ch === "[") depth += 1;
    else if (ch === "]") {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }
  return src.length - 1;
}

function extractKeyFactLiterals(arraySlice: string): string[] {
  const values: string[] = [];
  const re = /\b(?:label|value)\s*:\s*(["'`])((?:\\.|(?!\1)[\s\S])*)\1/g;
  for (const m of arraySlice.matchAll(re)) {
    values.push(m[2]);
  }
  return values;
}

function extractKeyFactsText(attrs: string, fullSrc: string): string[] {
  const itemsMatch = attrs.match(/(?:^|\s)items\s*=\s*\{/);
  if (!itemsMatch || itemsMatch.index === undefined) return [];
  const openBrace = itemsMatch.index + itemsMatch[0].length - 1;
  const closeBrace = findMatchingCloseBrace(attrs, openBrace);
  const itemsExpr = attrs.slice(openBrace + 1, closeBrace).trim();
  if (!itemsExpr) return [];

  const inlineValues = extractKeyFactLiterals(itemsExpr);
  if (inlineValues.length > 0) return inlineValues;

  const identMatch = itemsExpr.match(/^([A-Za-z_$][A-Za-z0-9_$]*)(?:\s+as\b[\s\S]*)?$/);
  if (!identMatch) return [];

  const declRe = new RegExp(`\\bconst\\s+${escapeRegExp(identMatch[1])}(?:\\s*:[^=;]+)?\\s*=\\s*\\[`);
  const declMatch = fullSrc.match(declRe);
  if (!declMatch || declMatch.index === undefined) return [];
  const openBracket = declMatch.index + declMatch[0].length - 1;
  const closeBracket = findMatchingCloseBracket(fullSrc, openBracket);
  return extractKeyFactLiterals(fullSrc.slice(openBracket, closeBracket + 1));
}

function stripUrlsAndPaths(text: string): string {
  return text
    .replace(/https?:\/\/[^\s"'`)>\]]+/gi, " ")
    .replace(/\/images\/[^\s"'`)>\]]+/gi, " ")
    .replace(/&[a-z]+;/gi, " ");
}

function countWords(text: string): number {
  const cleaned = stripUrlsAndPaths(text)
    .replace(/[^\p{L}\p{N}$%+.,/-]+/gu, " ")
    .trim();
  if (!cleaned) return 0;
  return cleaned
    .split(/\s+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/**
 * Extract rendered JSX prose text inside a raw JSX slice (stripping nested tags & JS expressions,
 * except plain string literals like `{" "}` or `{"text"}`).
 */
function extractJsxTextNodes(fragment: string): string {
  const parts: string[] = [];
  let i = 0;

  while (i < fragment.length) {
    const ch = fragment[i];

    if (ch === "<") {
      if (fragment.startsWith("</", i)) {
        const end = fragment.indexOf(">", i + 2);
        if (end === -1) break;
        parts.push(" ");
        i = end + 1;
        continue;
      }
      const tag = readOpeningTag(fragment, i);
      if (tag) {
        parts.push(" ");
        i = tag.endIndex + 1;
        continue;
      }
      i += 1;
      continue;
    }

    if (ch === "{") {
      const end = findMatchingCloseBrace(fragment, i);
      const expr = fragment.slice(i + 1, end).trim();
      const literalMatch = expr.match(/^(["'`])([\s\S]*?)\1$/);
      if (literalMatch && !literalMatch[2].includes("${")) {
        parts.push(` ${literalMatch[2]} `);
      } else {
        parts.push(" ");
      }
      i = end + 1;
      continue;
    }

    let j = i;
    while (j < fragment.length && fragment[j] !== "<" && fragment[j] !== "{") {
      j += 1;
    }
    parts.push(fragment.slice(i, j));
    i = j;
  }

  return parts.join("").replace(/\s+/g, " ").trim();
}

interface ExtractedArticleMetrics {
  proseText: string;
  headingAndMetaText: string;
  paragraphWordCounts: number[];
  proseWordCount: number;
  strongCount: number;
  articleListCount: number;
  rawTableCount: number;
  sectionLabels: string[];
  emDashHits: string[];
}

function analyzeArticle(rawSrc: string): ExtractedArticleMetrics {
  const src = stripComments(rawSrc);

  // Locate SECTIONS labels
  const sectionLabels: string[] = [];
  const secBlockMatch = src.match(/const\s+SECTIONS[\s\S]*?=\s*\[([\s\S]*?)\]\s*(?:as\s+const)?;/);
  if (secBlockMatch) {
    for (const m of secBlockMatch[1].matchAll(/label:\s*(["'])((?:\\.|(?!\1).)*)\1/g)) {
      sectionLabels.push(m[2]);
    }
  }

  const strongCount = (src.match(/<strong\b/g) || []).length;
  const articleListCount = (src.match(/<ArticleList\b/g) || []).length;
  const rawTableCount = (src.match(/<table\b/g) || []).length;

  // Walk JSX tags once to gather:
  // 1) non-double-counted text inside PROSE_CONTAINER_TAGS
  // 2) individual <ArticleParagraph> word counts
  // 3) editorial prop text (title, subtitle, kicker, quote)
  const proseChunks: string[] = [];
  const headingChunks: string[] = [...sectionLabels];
  const paragraphWordCounts: number[] = [];

  const stack: string[] = [];
  let containerDepth = 0;

  // Also capture literal prose inside ArticleParagraphs independently so nested paragraphs work safely
  const paraStack: number[] = [];

  // Track outermost prose container text by collecting raw JSX slices when depth 1 -> 0
  let outerProseStart = -1;

  let i = 0;
  while (i < src.length) {
    const ch = src[i];

    if (ch === "<") {
      if (src.startsWith("</", i)) {
        const end = src.indexOf(">", i + 2);
        if (end !== -1) {
          const closeName = src.slice(i + 2, end).trim();
          if (closeName === "ArticleParagraph" && paraStack.length > 0) {
            const paraStart = paraStack.pop()!;
            const paraRaw = src.slice(paraStart, i);
            paragraphWordCounts.push(countWords(extractJsxTextNodes(paraRaw)));
          }
          if (PROSE_CONTAINER_TAGS.has(closeName) && stack.length > 0) {
            const idx = stack.lastIndexOf(closeName);
            if (idx !== -1) {
              stack.splice(idx);
              containerDepth = stack.length;
              if (containerDepth === 0 && outerProseStart !== -1) {
                proseChunks.push(extractJsxTextNodes(src.slice(outerProseStart, i)));
                outerProseStart = -1;
              }
            }
          }
          i = end + 1;
          continue;
        }
      }

      const tag = readOpeningTag(src, i);
      if (tag) {
        if (tag.tagName === "ArticleSection") {
          headingChunks.push(...getStringAttrValues(tag.attrs, ["title", "subtitle"]));
        } else if (tag.tagName === "ArticleSubheading") {
          headingChunks.push(...getStringAttrValues(tag.attrs, ["title", "subtitle"]));
        } else if (tag.tagName === "ArticleCallout") {
          headingChunks.push(...getStringAttrValues(tag.attrs, ["title"]));
        } else if (tag.tagName === "ArticlePillarCard") {
          headingChunks.push(...getStringAttrValues(tag.attrs, ["title", "kicker"]));
        } else if (tag.tagName === "ArticleEpigraph") {
          headingChunks.push(...getStringAttrValues(tag.attrs, ["kicker", "quote"]));
        } else if (tag.tagName === "ArticleQuote") {
          headingChunks.push(...getStringAttrValues(tag.attrs, ["quote", "context"]));
        } else if (tag.tagName === "ArticleKeyFacts") {
          headingChunks.push(...extractKeyFactsText(tag.attrs, src));
        } else if (tag.tagName === "ArticleImage") {
          headingChunks.push(...getStringAttrValues(tag.attrs, ["caption"]));
        }

        if (!tag.selfClosing && PROSE_CONTAINER_TAGS.has(tag.tagName)) {
          if (tag.tagName === "ArticleParagraph") {
            paraStack.push(tag.endIndex + 1);
          }
          if (containerDepth === 0) {
            outerProseStart = tag.endIndex + 1;
          }
          stack.push(tag.tagName);
          containerDepth = stack.length;
        }

        i = tag.endIndex + 1;
        continue;
      }
    }

    i += 1;
  }

  // Also grab ArticleSection subtitle prop text into prose count as specified
  const sectionSubtitles: string[] = [];
  for (const m of src.matchAll(/<ArticleSection\b/g)) {
    const tag = readOpeningTag(src, m.index!);
    if (tag) {
      sectionSubtitles.push(...getStringAttrValues(tag.attrs, ["subtitle"]));
    }
  }

  const proseText = [
    ...proseChunks,
    ...sectionSubtitles,
    ...(() => {
      const epigraphQuotes: string[] = [];
      for (const m of src.matchAll(/<ArticleEpigraph\b/g)) {
        const tag = readOpeningTag(src, m.index!);
        if (tag) epigraphQuotes.push(...getStringAttrValues(tag.attrs, ["quote"]));
      }
      return epigraphQuotes;
    })(),
    ...(() => {
      const quoteAttrs: string[] = [];
      for (const m of src.matchAll(/<ArticleQuote\b/g)) {
        const tag = readOpeningTag(src, m.index!);
        if (tag) quoteAttrs.push(...getStringAttrValues(tag.attrs, ["quote"]));
      }
      return quoteAttrs;
    })(),
  ]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const headingAndMetaText = headingChunks.join(" ").replace(/\s+/g, " ").trim();

  // Em-dash scan across prose, editorial props, and JSX strings (ignoring comments and `-->`)
  const emDashHits: string[] = [];
  const lines = src.split("\n");
  lines.forEach((line, idx) => {
    const sanitized = line
      .replace(/-->/g, " ")
      .replace(/https?:\/\/[^\s"'`)]+/gi, " ");
    if (sanitized.includes("—")) {
      const count = sanitized.split("—").length - 1;
      for (let k = 0; k < count; k += 1) emDashHits.push(`L${idx + 1}: —`);
    }
    const doubleHyphens = sanitized.match(/ -- /g);
    if (doubleHyphens) {
      for (let k = 0; k < doubleHyphens.length; k += 1) emDashHits.push(`L${idx + 1}: " -- "`);
    }
  });

  return {
    proseText,
    headingAndMetaText,
    paragraphWordCounts,
    proseWordCount: countWords(proseText),
    strongCount,
    articleListCount,
    rawTableCount,
    sectionLabels,
    emDashHits,
  };
}

function findBannedSlop(text: string): string[] {
  const cleaned = stripUrlsAndPaths(text);
  const found: string[] = [];
  for (const phrase of BANNED_SLOP_PHRASES) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(phrase)}(?![\\p{L}\\p{N}])`, "giu");
    const matches = cleaned.match(re);
    if (matches && matches.length > 0) {
      found.push(`"${phrase}" (${matches.length})`);
    }
  }
  return found;
}

const propFirmPosts = BLOG_POSTS.filter((p) => p.category === "prop-firms");
const articlePaths = getPropFirmArticlePaths();

describe("Prop-firm blog editorial quality gate", () => {
  for (const post of propFirmPosts) {
    it(post.slug, () => {
      const filePath = articlePaths.get(post.slug);
      expect(filePath).toBeDefined();

      const rawSrc = readFileSync(filePath!, "utf8");
      const mdImportMatch = rawSrc.match(/import\s+\w+\s+from\s+["']@\/(content\/blog\/[^"'?]+\.md)(?:\?raw)?["']/);
      if (mdImportMatch) {
        const mdSrc = readFileSync(path.join(process.cwd(), mdImportMatch[1]), "utf8");
        const failures: string[] = [];
        const body = mdSrc.replace(/^---[\s\S]*?\n---\n/, "");
        const stripped = body.replace(/```[\s\S]*?```/g, "");
        if (post.title.includes("—") || post.subtitle.includes("—") || body.includes("—")) {
          failures.push("emDash found in markdown article or post metadata");
        }
        const slopMatches = findBannedSlop(`${post.title} ${post.subtitle} ${stripped}`);
        if (slopMatches.length > 0) {
          failures.push(`bannedSlop=[${slopMatches.join(", ")}]`);
        }
        const listBlockCount = (stripped.match(/(?:^|\n)(?:- |\d+\. ).+/g) ?? []).length;
        if (listBlockCount < 3) {
          failures.push(`listItemCount=${listBlockCount} (min 3)`);
        }
        if (/<table\b/i.test(stripped)) {
          failures.push("raw <table> found (use GFM table or PanelUI <Table>)");
        }
        expect(failures).toEqual([]);
        return;
      }
      const metrics = analyzeArticle(rawSrc);
      const failures: string[] = [];

      // 1. Em-dash ban (article prose/strings + post title/subtitle)
      const metaEmDashes: string[] = [];
      if (post.title.includes("—") || / -- /.test(post.title)) metaEmDashes.push("post.title");
      if (post.subtitle.includes("—") || / -- /.test(post.subtitle)) metaEmDashes.push("post.subtitle");
      const totalEmDashes = metrics.emDashHits.length + metaEmDashes.length;
      if (totalEmDashes > 0) {
        const sample = [...metaEmDashes, ...metrics.emDashHits].slice(0, 5).join(", ");
        failures.push(`emDashCount=${totalEmDashes} (expected 0; e.g. ${sample})`);
      }

      // 2. Prose word count budget
      if (metrics.proseWordCount > 1800) {
        failures.push(`proseWordCount=${metrics.proseWordCount} (max 1800)`);
      }

      // 3. Individual ArticleParagraph ceiling
      const longParas = metrics.paragraphWordCounts
        .map((w, idx) => ({ idx: idx + 1, words: w }))
        .filter((p) => p.words > 85);
      if (longParas.length > 0) {
        const sample = longParas
          .slice(0, 5)
          .map((p) => `#${p.idx}:${p.words}w`)
          .join(", ");
        failures.push(
          `longParagraphs=${longParas.length} >85w (max 0; e.g. ${sample})`,
        );
      }

      // 4. Banned AI-slop phrase scan across prose, headings, and metadata
      const slopMatches = findBannedSlop(
        `${post.title} ${post.subtitle} ${metrics.headingAndMetaText} ${metrics.proseText}`,
      );
      if (slopMatches.length > 0) {
        failures.push(`bannedSlop=[${slopMatches.join(", ")}]`);
      }

      // 5. Boldface cap
      if (metrics.strongCount > 30) {
        failures.push(`strongCount=${metrics.strongCount} (max 30)`);
      }

      // 6. ArticleList minimum
      if (metrics.articleListCount < 3) {
        failures.push(`articleListCount=${metrics.articleListCount} (min 3)`);
      }

      // 7. Title & subtitle length caps
      if (post.title.length > 78) {
        failures.push(`title.length=${post.title.length} (max 78)`);
      }
      if (post.subtitle.length > 160) {
        failures.push(`subtitle.length=${post.subtitle.length} (max 160)`);
      }

      // 8. SECTIONS[].label cap
      const longLabels = metrics.sectionLabels.filter((l) => l.length > 44);
      if (longLabels.length > 0) {
        failures.push(
          `longSectionLabels=${longLabels.length} >44 chars (max=${Math.max(...longLabels.map((l) => l.length))})`,
        );
      }

      // 9. BLOG_POST_TITLES sync & readTime <= 15
      if (BLOG_POST_TITLES[post.slug] !== post.title) {
        failures.push(`BLOG_POST_TITLES["${post.slug}"] !== post.title`);
      }
      const readMinutes = parseReadMinutes(post.readTime);
      if (readMinutes > 15) {
        failures.push(`readTime=${readMinutes}m (max 15m)`);
      }

      // 10. PanelUI <Table> usage (no raw <table>)
      if (metrics.rawTableCount > 0) {
        failures.push(`rawTableCount=${metrics.rawTableCount} (use PanelUI <Table>)`);
      }

      expect(failures).toEqual([]);
    });
  }
});

describe("Prop-firm editorial quality gate helpers", () => {
  it("extracts ArticleKeyFacts inline and const-ref items for banned slop scanning", () => {
    const inlineSample = `<ArticleKeyFacts items={[
      { value: "6 giây", label: "Giải mã payout thực tế", tone: "accent" },
      { value: "97%", label: "Tỷ trọng B-Book" },
    ]} />`;
    const inlineMetrics = analyzeArticle(inlineSample);
    expect(findBannedSlop(inlineMetrics.headingAndMetaText)).toEqual(['"giải mã" (1)']);

    const constRefSample = `
      const KEY_FACTS = [
        { value: "$5,06M", label: "Tổng chi trả tuyệt đối", tone: "accent" },
        { value: "14,52%", label: "Tỷ lệ đậu" },
      ] as const;
      export function Demo() {
        return <ArticleKeyFacts items={KEY_FACTS} />;
      }
    `;
    const constRefMetrics = analyzeArticle(constRefSample);
    expect(findBannedSlop(constRefMetrics.headingAndMetaText)).toEqual(['"tuyệt đối" (1)']);
  });
});
