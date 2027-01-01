"use client";

import markdown from "@/content/blog/cuoc-ai-phau-co-may-quoc-gia-172025.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function CuocDaiPhauCoMayQuocGiaArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
