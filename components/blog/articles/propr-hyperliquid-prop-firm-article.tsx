"use client";

import markdown from "@/content/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function ProprHyperliquidPropFirmArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
