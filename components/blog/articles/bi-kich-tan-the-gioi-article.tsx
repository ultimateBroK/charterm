"use client";

import markdown from "@/content/blog/bi-kich-tan-the-gioi.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function BiKichTanTheGioiArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
