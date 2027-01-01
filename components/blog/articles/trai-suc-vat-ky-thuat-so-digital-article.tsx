"use client";

import markdown from "@/content/blog/trai-suc-vat-ky-thuat-so-digital.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function TraiSucVatKyThuatSoDigitalArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
