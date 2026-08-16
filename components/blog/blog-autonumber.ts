"use client";

import React, { createContext, useContext, useMemo } from "react";
import type { BlogSectionItem } from "./blog-article-shell";

export type NumberingMode = "flat" | "hierarchical" | "auto";

export interface SectionNumberInfo {
  badge: string;
  cleanTitle: string;
  fullTitle: string;
  index: number;
  level: number;
}

export type SectionNumberMap = Record<string, SectionNumberInfo>;

/**
 * Cleanly strips existing numerical / hierarchical prefixes like:
 * "1. Title", "P1.1: Title", "2.1. Title", "#1. Title", "1: Title"
 */
export function cleanSectionTitle(rawTitle: string): { badge?: string; cleanTitle: string } {
  if (!rawTitle) return { cleanTitle: "" };

  const trimmed = rawTitle.trim();
  // Match patterns like "1. ", "1.1. ", "P1.1: ", "1: ", "1.1 - ", etc.
  const match = trimmed.match(/^((?:P?\d+(?:\.\d+)*)|\d+)[:.\-]\s*(.*)$/i);
  if (match) {
    return {
      badge: match[1],
      cleanTitle: match[2].trim(),
    };
  }

  return { cleanTitle: trimmed };
}

/**
 * Automatically calculates numbered badges and formatted labels for an array of sections.
 * - Flat mode: 1., 2., 3., 4...
 * - Hierarchical mode: 1.1, 1.2, 2.1, 3.1... (grouped by category)
 * - Auto mode: Detects if categories or existing sub-numbering exist.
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

  const hasCategories = rawSections.some((s) => Boolean(s.cat));
  const hasSubBadges = rawSections.some((s) => s.badge?.includes(".") || s.label?.match(/^\d+\.\d+/));
  const isHierarchical =
    mode === "hierarchical" || (mode === "auto" && hasCategories && hasSubBadges);

  const sectionMap: SectionNumberMap = {};
  const categoryCounters: Record<string, number> = {};
  let currentCatIndex = 0;
  let lastCat: string | null = null;
  let flatCounter = 1;

  const sections: BlogSectionItem[] = rawSections.map((s, idx) => {
    const { badge: existingBadge, cleanTitle } = cleanSectionTitle(s.label);
    let assignedBadge = s.badge || existingBadge;

    if (!assignedBadge) {
      if (isHierarchical && s.cat) {
        if (s.cat !== lastCat) {
          currentCatIndex++;
          lastCat = s.cat;
          categoryCounters[s.cat] = 0;
        }
        categoryCounters[s.cat]++;
        assignedBadge = `${currentCatIndex}.${categoryCounters[s.cat]}`;
      } else {
        assignedBadge = `${flatCounter}`;
        flatCounter++;
      }
    }

    const fullTitle = `${assignedBadge}. ${cleanTitle}`;
    const level = s.level ?? (assignedBadge.includes(".") ? 2 : 1);

    sectionMap[s.id] = {
      badge: assignedBadge,
      cleanTitle,
      fullTitle,
      index: idx + 1,
      level,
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
