import type { Chapter } from "./types";

import { basicsChapter } from "./basics";
import { candlesChapter } from "./candles";
import { fundamentalChapter } from "./fundamental";
import { glossaryChapter } from "./glossary";
import { indicatorsChapter } from "./indicators";
import { methodsChapter } from "./methods";
import { riskChapter } from "./risk";
import { technicalChapter } from "./technical";

/** Order of chapters in the hub page, sidebar links and prev/next navigation. */
export const ACADEMY_CHAPTERS: Chapter[] = [
  basicsChapter,
  fundamentalChapter,
  technicalChapter,
  indicatorsChapter,
  candlesChapter,
  methodsChapter,
  riskChapter,
  glossaryChapter,
];

export function getChapter(slug: string): Chapter | undefined {
  return ACADEMY_CHAPTERS.find((c) => c.slug === slug);
}

export function getChapterIndex(slug: string): number {
  return ACADEMY_CHAPTERS.findIndex((c) => c.slug === slug);
}

/** Previous/next chapter for the bottom pager of a chapter page. */
export function getAdjacentChapters(
  slug: string,
): { prev?: Chapter; next?: Chapter } {
  const i = getChapterIndex(slug);
  if (i < 0) return {};
  return {
    prev: i > 0 ? ACADEMY_CHAPTERS[i - 1] : undefined,
    next: i < ACADEMY_CHAPTERS.length - 1 ? ACADEMY_CHAPTERS[i + 1] : undefined,
  };
}
