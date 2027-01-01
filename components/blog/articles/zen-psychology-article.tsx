"use client";

import markdown from "@/content/blog/zen-psychology.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function ZenPsychologyArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
