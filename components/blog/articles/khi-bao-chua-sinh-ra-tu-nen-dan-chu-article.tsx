"use client";

import markdown from "@/content/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function KhiBaoChuaSinhRaTuNenDanChuArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
