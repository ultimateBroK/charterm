"use client";

import React, { useState } from "react";
import { ExternalLink, Globe, Newspaper, Check, Copy } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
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
        "group relative flex flex-col justify-between rounded-xl p-3.5 transition-colors duration-200 hover:border-primary/40",
        FROSTED_CARD_SURFACE,
        className,
      )}
    >
      <div className="space-y-2">
        {/* Header badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex min-w-0 items-center gap-1.5 font-medium text-muted-foreground">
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
                    ? "bg-warn/10 text-warn border border-warn/20"
                    : "bg-info/10 text-info border border-info/20",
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
        <Button
          variant="ghost"
          size="xs"
          onClick={handleCopy}
          className="h-6 gap-1 px-1.5 text-[11px]"
          title={locale === "vi" ? "Sao chép liên kết" : "Copy link"}
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-bull" />
              <span className="text-bull">
                {locale === "vi" ? "Đã chép" : "Copied"}
              </span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>{locale === "vi" ? "Chép liên kết" : "Copy link"}</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

export interface LinkPreviewListProps {
  data: SerializableLinkPreviewList;
  embedded?: boolean;
  className?: string;
}

export function LinkPreviewList({ data, className, embedded }: LinkPreviewListProps) {
  const { locale } = useI18n();
  if (!data.articles || data.articles.length === 0) {
    return null;
  }

  return (
    <div
      data-tool-ui-id={data.id}
      data-slot="link-preview-list"
      className={cn("space-y-2.5", !embedded && "my-3", className)}
    >
      {!embedded && <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <Newspaper className="h-4 w-4 text-primary" />
          <span>
            {data.title ||
              (locale === "vi"
                ? "Tin tức & Phân tích Forex từ Web"
                : "Forex News & Web Analysis")}
          </span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
            {data.articles.length} {locale === "vi" ? "bài báo" : data.articles.length === 1 ? "article" : "articles"}
          </span>
        </div>
      </div>}

      <div className={cn("grid grid-cols-1 gap-2.5", data.articles.length > 1 && "@[570px]/tool:grid-cols-2")}>
        {data.articles.map((article) => (
          <LinkPreviewCard key={article.id} article={article} />
        ))}
      </div>
    </div>
  );
}
