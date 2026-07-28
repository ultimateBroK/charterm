"use client";

import React, { useState } from "react";
import { ExternalLink, Globe, Newspaper, Check, Copy } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type {
  SerializableLinkPreview,
  SerializableLinkPreviewList,
} from "./schema";

export interface LinkPreviewCardProps {
  article: SerializableLinkPreview;
  className?: string;
}

function formatDateDDMMYYYY(dateInput?: string): string {
  if (!dateInput) return "";
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return dateInput;
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).formatToParts(d);

    const day = parts.find((p) => p.type === "day")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const year = parts.find((p) => p.type === "year")?.value;
    if (day && month && year) {
      return `${day}/${month}/${year}`;
    }
  } catch {
    /* fallback */
  }
  return dateInput;
}

function cleanText(text?: string): string {
  if (!text) return "";
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function LinkPreviewCard({ article, className }: LinkPreviewCardProps) {
  const { locale } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(article.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isTechnical = article.category === "technical";
  const titleText = cleanText(article.title);
  const descText = cleanText(article.description);

  return (
    <div
      data-tool-ui-id={article.id}
      data-slot="link-preview-card"
      className={cn(
        "group relative flex flex-col justify-between rounded-lg border border-border/50 bg-card/60 p-3.5 backdrop-blur-sm transition-all duration-200 hover:border-primary/40 hover:bg-card hover:shadow-md",
        className,
      )}
    >
      <div className="space-y-2">
        {/* Header badges */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <Globe className="h-3.5 w-3.5 text-primary/70" />
            <span className="truncate">{article.siteName || "Web Source"}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {article.symbol ? (
              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                {article.symbol}
              </span>
            ) : null}
            {article.category ? (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-medium",
                  isTechnical
                    ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                    : "bg-blue-500/10 text-blue-500 border border-blue-500/20",
                )}
              >
                {isTechnical
                  ? locale === "vi"
                    ? "Kỹ thuật"
                    : "Technical"
                  : locale === "vi"
                    ? "Cơ bản"
                    : "Fundamental"}
              </span>
            ) : null}
          </div>
        </div>

        {/* Title */}
        <a
          href={article.href}
          target="_blank"
          rel="noopener noreferrer"
          className="group/title inline-flex items-start gap-1.5 text-sm font-semibold leading-snug text-foreground hover:text-primary"
        >
          <span className="line-clamp-2">{titleText}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60 transition-opacity group-hover/title:opacity-100 mt-0.5" />
        </a>

        {/* Snippet / Description */}
        {descText && descText !== titleText ? (
          <p className="line-clamp-2 text-xs text-muted-foreground/90 leading-relaxed">
            {descText}
          </p>
        ) : null}
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between border-t border-border/30 pt-2 text-[11px] text-muted-foreground">
        <span>
          {article.publishedAt
            ? formatDateDDMMYYYY(article.publishedAt)
            : locale === "vi"
              ? "Mới cập nhật"
              : "Recently updated"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-accent hover:text-accent-foreground transition-colors"
          title={locale === "vi" ? "Sao chép liên kết" : "Copy link"}
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              <span className="text-emerald-500">
                {locale === "vi" ? "Đã chép" : "Copied"}
              </span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy link</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export interface LinkPreviewListProps {
  data: SerializableLinkPreviewList;
  className?: string;
}

export function LinkPreviewList({ data, className }: LinkPreviewListProps) {
  const { locale } = useI18n();
  if (!data.articles || data.articles.length === 0) {
    return null;
  }

  return (
    <div
      data-tool-ui-id={data.id}
      data-slot="link-preview-list"
      className={cn("my-3 space-y-2.5", className)}
    >
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <Newspaper className="h-4 w-4 text-primary" />
          <span>
            {data.title ||
              (locale === "vi"
                ? "Tin tức & Phân tích Forex từ Web"
                : "Forex News & Web Analysis")}
          </span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
            {data.articles.length} {locale === "vi" ? "bài báo" : "articles"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {data.articles.map((article) => (
          <LinkPreviewCard key={article.id} article={article} />
        ))}
      </div>
    </div>
  );
}
