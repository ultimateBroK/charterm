"use client";

import markdown from "@/content/blog/nen-giao-duc-chuyen-tuyen-quang-ctq.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function CtqEducationArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
