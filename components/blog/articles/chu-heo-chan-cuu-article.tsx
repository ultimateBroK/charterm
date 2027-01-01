"use client";

import markdown from "@/content/blog/chu-heo-chan-cuu.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function ChuHeoChanCuuArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
