"use client";

import markdown from "@/content/blog/giai-phau-111-lenh-mt5-xauusd-hanh-trinh-giao-dich-quy.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function Mt5PropJourneyAuditArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
