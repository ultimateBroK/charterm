"use client";

import React, { createContext, useContext } from "react";
import type { BlogSectionItem } from "./blog-article-shell";

export type NumberingMode = "flat" | "hierarchical" | "per-category" | "auto";

export interface SectionNumberInfo {
  badge: string;
  cleanTitle: string;
  fullTitle: string;
  index: number;
  level: number;
  category?: string;
}

export type SectionNumberMap = Record<string, SectionNumberInfo>;

/**
 * Cleanly strips existing numerical / hierarchical prefixes like:
 * "1. Title", "P1.1: Title", "2.1. Title", "#1. Title", "1: Title", "1.1 - Title"
 */
export function cleanSectionTitle(rawTitle: string): { badge?: string; cleanTitle: string } {
  if (!rawTitle) return { cleanTitle: "" };

  const trimmed = rawTitle.trim();
  // Match patterns like "1. ", "1.1. ", "P1.1: ", "1: ", "1.1 - ", "#1. ", etc.
  const match = trimmed.match(/^(?:#\s*)?((?:P?\d+(?:\.\d+)*)|\d+)[:.\-]\s*(.*)$/i);
  if (match) {
    return {
      badge: match[1],
      cleanTitle: match[2].trim(),
    };
  }

  return { cleanTitle: trimmed };
}

/**
 * Helper to extract chapter/part number from category strings like:
 * "Phần 1: Khởi nguồn", "Chương 2: Thanh khoản", "Part 3: Collapse"
 */
function extractChapterNumber(cat?: string): number | null {
  if (!cat) return null;
  const match = cat.match(/^(?:Phần|Chương|Part|Chapter)\s*(\d+)/i);
  return match ? parseInt(match[1], 10) : null;
}

/**
 * Automatically calculates numbered badges and formatted labels for an array of sections.
 * - Flat mode: 1, 2, 3, 4... (across all sections sequentially)
 * - Hierarchical mode: 1.1, 1.2, 2.1, 3.1... (prefixed by chapter/category index)
 * - Per-category mode: 1, 2, 3, 4... (restarts at 1 in each category)
 * - Auto mode:
 *   - Detects if sections are structured as Parts/Chapters ("Phần X", "Chương X") or explicit sub-badges (1.1, 2.1) exist -> Uses Hierarchical mode.
 *   - Otherwise (standard single article with tags/thematic categories) -> Uses Flat linear mode (1..N).
 */
export function generateNumberedSections(
  rawSections: readonly BlogSectionItem[] | BlogSectionItem[],
  mode: NumberingMode = "auto"
): {
  sections: BlogSectionItem[];
  sectionMap: SectionNumberMap;
} {
  if (!rawSections || rawSections.length === 0) {
    return { sections: [], sectionMap: {} };
  }

  // Detect whether sections belong to a Multi-part / Chapter-based series
  // Only enter hierarchical X.Y mode automatically when explicit X.Y badges exist
  // OR at least one chapter/part groups >= 2 sections (avoids single-section 1.1, 2.1, 3.1...).
  const hasSubBadges = rawSections.some((s) => s.badge?.includes(".") || s.label?.match(/^\d+\.\d+/));
  const chapterCounts = new Map<number, number>();
  for (const s of rawSections) {
    const ch = extractChapterNumber(s.cat);
    if (ch !== null) {
      chapterCounts.set(ch, (chapterCounts.get(ch) ?? 0) + 1);
    }
  }
  const hasMultiSectionChapter = Array.from(chapterCounts.values()).some((count) => count >= 2);

  const isHierarchical =
    mode === "hierarchical" ||
    (mode === "auto" && (hasSubBadges || hasMultiSectionChapter));

  const isPerCategory = mode === "per-category";

  const sectionMap: SectionNumberMap = {};
  const categoryCounters: Record<string, number> = {};
  let currentCatIndex = 0;
  let lastCat: string | null = null;
  let flatCounter = 1;

  const sections: BlogSectionItem[] = rawSections.map((s, idx) => {
    const { cleanTitle } = cleanSectionTitle(s.label);
    let assignedBadge = s.badge;

    // Check if section is a special non-numbered item (e.g., Slide, Intro)
    const isSpecialIntro =
      s.cat &&
      /^(?:Slidev|Slide|Hero|Intro|Chart|Checklist)$/i.test(s.cat) &&
      !s.badge?.match(/^\d/);

    if (!assignedBadge) {
      if (isSpecialIntro && s.cat) {
        assignedBadge = s.cat === "Slidev" ? "Slide" : s.cat;
      } else if (isHierarchical) {
        const parsedChapter = extractChapterNumber(s.cat);
        if (parsedChapter !== null) {
          currentCatIndex = parsedChapter;
        } else if (s.cat && s.cat !== lastCat && !isSpecialIntro) {
          currentCatIndex++;
        }

        if (s.cat) {
          lastCat = s.cat;
          categoryCounters[s.cat] = (categoryCounters[s.cat] || 0) + 1;
          const subIndex = categoryCounters[s.cat];
          const chapterNum = currentCatIndex > 0 ? currentCatIndex : 1;
          assignedBadge = `${chapterNum}.${subIndex}`;
        } else {
          assignedBadge = `${flatCounter++}`;
        }
      } else if (isPerCategory && s.cat) {
        if (s.cat !== lastCat) {
          currentCatIndex++;
          lastCat = s.cat;
          categoryCounters[s.cat] = 0;
        }
        categoryCounters[s.cat]++;
        assignedBadge = `${categoryCounters[s.cat]}`;
      } else {
        assignedBadge = `${flatCounter++}`;
      }
    } else {
      if (s.cat && s.cat !== lastCat) {
        lastCat = s.cat;
      }
      if (s.cat) {
        categoryCounters[s.cat] = (categoryCounters[s.cat] || 0) + 1;
      }
      if (/^\d+$/.test(assignedBadge)) {
        const explicitNum = parseInt(assignedBadge, 10);
        if (explicitNum >= flatCounter) {
          flatCounter = explicitNum + 1;
        }
      }
    }

    const isNumericBadge = /^\d+(?:\.\d+)*$/.test(assignedBadge);
    const fullTitle = isNumericBadge ? `${assignedBadge}. ${cleanTitle}` : cleanTitle;
    const level = s.level ?? (assignedBadge.includes(".") ? 2 : 1);

    sectionMap[s.id] = {
      badge: assignedBadge,
      cleanTitle,
      fullTitle,
      index: idx + 1,
      level,
      category: s.cat,
    };

    return {
      ...s,
      badge: assignedBadge,
      label: fullTitle,
      level,
    };
  });

  return { sections, sectionMap };
}

/**
 * Context to share auto-calculated section numbering down to ArticleSection components
 */
export const BlogSectionNumberContext = createContext<SectionNumberMap>({});

export function useSectionNumber(id?: string): SectionNumberInfo | undefined {
  const map = useContext(BlogSectionNumberContext);
  if (!id) return undefined;
  return map[id];
}
