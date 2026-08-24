import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AcademyChapterPage } from "@/components/desk/academy/academy-chapter-page";
import { AcademySpaceShell } from "@/components/academy/academy-space-shell";
import { ACADEMY_CHAPTERS, getAdjacentChapters, getChapter } from "@/lib/academy";
import { ACADEMY_INDICATORS } from "@/lib/academy/indicators";

export const dynamicParams = false;

export function generateStaticParams() {
  return ACADEMY_CHAPTERS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const chapter = getChapter(slug);
  if (!chapter) return { title: "Học viện | Trader Desk" };
  return {
    title: `Academy Space — ${chapter.title.vi} | Trader Desk`,
    description: chapter.tagline.vi || chapter.tagline.en,
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const chapter = getChapter(slug);
  if (!chapter) notFound();

  const { prev, next } = getAdjacentChapters(slug);
  const adjacent = (c: typeof prev) =>
    c ? { slug: c.slug, icon: c.icon, title: c.title } : null;

  return (
    <AcademySpaceShell>
      <AcademyChapterPage
        chapter={chapter}
        indicators={ACADEMY_INDICATORS}
        prev={adjacent(prev)}
        next={adjacent(next)}
      />
    </AcademySpaceShell>
  );
}
