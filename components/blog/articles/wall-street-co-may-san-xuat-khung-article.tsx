"use client";

import markdown from "@/content/blog/wall-street-co-may-san-xuat-khung.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function WallStreetCoMaySanXuatKhungArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
