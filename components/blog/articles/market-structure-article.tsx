"use client";

import markdown from "@/content/blog/market-structure.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function MarketStructureArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
