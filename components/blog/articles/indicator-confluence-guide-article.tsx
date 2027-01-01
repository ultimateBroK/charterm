"use client";

import markdown from "@/content/blog/huong-dan-su-dung-va-ket-hop-chi-bao-charterm.md?raw";
import { MarkdownBlogArticle } from "../markdown-blog-article";

export function IndicatorConfluenceGuideArticle() {
  return <MarkdownBlogArticle source={markdown} />;
}
