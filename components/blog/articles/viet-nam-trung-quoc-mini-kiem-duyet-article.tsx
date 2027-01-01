"use client";

import markdown from "@/content/blog/viet-nam-trung-quoc-mini-kiem-duyet.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function VietNamTrungQuocMiniKiemDuyetArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
