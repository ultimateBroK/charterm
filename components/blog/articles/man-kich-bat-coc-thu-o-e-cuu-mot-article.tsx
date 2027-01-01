"use client";

import markdown from "@/content/blog/man-kich-bat-coc-thu-o-e-cuu-mot.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function ManKichBatCocThuDoArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
