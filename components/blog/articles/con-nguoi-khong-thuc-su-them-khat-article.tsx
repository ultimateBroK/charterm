"use client";

import markdown from "@/content/blog/con-nguoi-khong-thuc-su-them-khat.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function ConNguoiKhongThucSuThemKhatArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
