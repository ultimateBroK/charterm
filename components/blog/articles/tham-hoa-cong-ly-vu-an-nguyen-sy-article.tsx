"use client";

import markdown from "@/content/blog/tham-hoa-cong-ly-vu-an-nguyen-sy.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function ThamHoaCongLyVuAnNguyenSyArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
