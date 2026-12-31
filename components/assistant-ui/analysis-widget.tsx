"use client";

import { ChevronDownIcon, LayoutListIcon, TableIcon } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { ExtraProps } from "streamdown";
import { Button } from "@/components/panelui/button";
import { useI18n } from "@/lib/i18n";
import { cleanTableCellString } from "@/lib/markdown-sanitizer";
import { cn } from "@/lib/utils";

// Only completed assistant answers opt in. Partial tables, reasoning and arbitrary
// Markdown keep the normal renderer, including when a response was interrupted.
export const AnalysisWidgetsEnabled = createContext(false);

type Element = NonNullable<ExtraProps["node"]>;
type Analysis = { kind: "plan" | "frames"; headers: string[]; rows: string[][] };

function elements(parent: Element, tag: string) {
  return parent.children.filter((child): child is Element =>
    child.type === "element" && child.tagName === tag);
}

// Consume the sanitized Markdown tree. If a cell contains links, media or
// unfamiliar markup, keep the source table instead of dropping that content.
function cellText(cell: Element): string | null {
  let result = "";
  for (const child of cell.children) {
    if (child.type === "text") {
      result += child.value;
    } else if (child.type === "element" && /^(strong|em|code|kbd|mark|span)$/.test(child.tagName)) {
      const text = cellText(child);
      if (text === null) return null;
      result += text;
    } else {
      return null;
    }
  }
  return result;
}

function readRow(row: Element, tag: "th" | "td") {
  const cells = elements(row, tag);
  if (row.children.some((child) => child.type === "element" && child.tagName !== tag)) return null;
  const values: string[] = [];
  for (const cell of cells) {
    if (cell.properties.colSpan || cell.properties.rowSpan) return null;
    const value = cellText(cell)?.trim();
    if (!value || value.length > 160) return null;
    values.push(cleanTableCellString(value));
  }
  return values;
}

function readAnalysis(node: Element): Analysis | null {
  const sections = node.children.filter((child): child is Element => child.type === "element");
  if (sections.length !== 2) return null;
  const [head, body] = sections;
  if (head?.tagName !== "thead" || body?.tagName !== "tbody") return null;
  const headerRows = elements(head, "tr");
  if (headerRows.length !== 1) return null;
  const headers = readRow(headerRows[0], "th");
  if (!headers) return null;
  const signature = headers.join("|").toLowerCase().replace(/\s/g, "");
  const plan = /^(kèo|scenario)\|entry(→|->)sl\|takeprofit\(r:r\)\|lot(\(\d+([.,]\d+)?%risk\))?\|(hủykèo|invalidation)$/.test(signature);
  const frames = /^(khung|timeframe)\|(xuhướng|trend)\|s\/r(chính)?\|(tínhiệupa|pasignal)$/.test(signature);
  if (!plan && !frames) return null;
  const bodyRows = elements(body, "tr");
  if (plan ? bodyRows.length !== 3 : bodyRows.length < 2 || bodyRows.length > 12) return null;
  const rows: string[][] = [];
  const seen = new Set<string>();
  for (const row of bodyRows) {
    const values = readRow(row, "td");
    if (!values || values.length !== headers.length) return null;
    const id = values[0]
      .replace(/^[\u{1F534}\u{1F7E2}\u{26AA}]\uFE0F?\s*/u, "")
      .replace(/^\[(BUY|SELL|WAIT)\]\s*/i, "$1")
      .toUpperCase();
    const valid = plan ? /^(BUY|SELL|WAIT)$/.test(id) : /^(M|H|D|W|MN)\d+$/.test(id);
    if (!valid || seen.has(id)) return null;
    seen.add(id);
    rows.push([id, ...values.slice(1)]);
  }
  return { kind: plan ? "plan" : "frames", headers, rows };
}

function Scenarios({ headers, rows }: Analysis) {
  const activeRows = rows.filter(([side]) => side !== "WAIT");
  const waitRows = rows.filter(([side]) => side === "WAIT");
  return (
    <div className="grid gap-px bg-border/70 @[480px]/widget:grid-cols-2">
      {activeRows.map(([side, ...values], idx) => {
        const isOddLast = activeRows.length % 2 === 1 && idx === activeRows.length - 1;
        return (
          <div key={side} className={cn("min-w-0 bg-card px-3 py-2", isOddLast && "col-span-full")}>
            <div className={cn("mb-1.5 flex items-center justify-between gap-2 border-b border-border/45 pb-1 font-mono text-caption font-semibold",
              side === "BUY" && "text-bull", side === "SELL" && "text-bear")}>
              <span>{side}</span>
            </div>
            <dl className={cn("grid grid-cols-2 gap-x-3 gap-y-1.5 text-micro", isOddLast && "@[520px]/widget:grid-cols-4")}>
              {values.map((value, i) => (
                <div
                  key={headers[i + 1]}
                  className={cn(
                    "min-w-0",
                    i === values.length - 1 && values.length % 2 === 1 && "col-span-full border-t border-border/40 pt-1 flex items-baseline gap-2",
                  )}
                >
                  <dt className="shrink-0 text-muted-foreground">{headers[i + 1]}</dt>
                  <dd className="font-mono font-medium tabular-nums text-foreground break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        );
      })}
      {waitRows.map(([side, ...values]) => /^[—–-]$/.test(values[1]) ? (
        <div key={side} className="col-span-full bg-card">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 bg-muted/25 px-3 py-1.5 text-micro">
            <span className="shrink-0 font-mono font-semibold text-muted-foreground">WAIT</span>
            <span className="font-medium text-foreground/90">{values[2]}</span>
            <span className="font-mono tabular-nums text-foreground/85">{values[0]}</span>
            <span className="text-muted-foreground">{values[3]}</span>
          </div>
        </div>
      ) : (
        <div key={side} className="col-span-full min-w-0 bg-card px-3 py-2">
          <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-border/45 pb-1 font-mono text-caption font-semibold">
            <span>{side}</span>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-micro @[520px]/widget:grid-cols-4">
            {values.map((value, i) => (
              <div key={headers[i + 1]} className="min-w-0">
                <dt className="shrink-0 text-muted-foreground">{headers[i + 1]}</dt>
                <dd className="font-mono font-medium tabular-nums text-foreground break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

function renderLevels(levels: string) {
  const parts = levels.split(" / ");
  if (parts.length !== 2) return levels;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1">
      <span className="whitespace-nowrap">{parts[0]}</span>
      <span aria-hidden className="text-muted-foreground/60">/</span>
      <span className="sr-only"> / </span>
      <span className="whitespace-nowrap">{parts[1]}</span>
    </span>
  );
}

function Timeframes({ headers, rows }: Analysis) {
  return (
    <ul className="flex flex-wrap gap-px bg-border/70">
      {rows.map(([frame, trend, levels, signal]) => (
        <li
          key={frame}
          className="flex min-w-[7.5rem] flex-1 basis-[8.5rem] flex-col justify-between gap-1 bg-card px-2.5 py-2 text-micro"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-mono text-caption font-semibold text-foreground">{frame}</span>
            <span
              className={cn(
                "inline-flex h-4 items-center font-mono text-caption font-semibold leading-none",
                trend === "↗" && "text-bull",
                trend === "↘" && "text-bear",
                trend !== "↗" && trend !== "↘" && "text-muted-foreground",
              )}
            >
              <span className="sr-only">{headers[1]} </span>{trend}
            </span>
          </div>
          <p className="text-micro leading-snug text-foreground/90">{signal}</p>
          {levels !== signal && (
            <div className="mt-auto border-t border-border/45 pt-1 font-mono text-micro leading-tight tabular-nums text-muted-foreground">
              <span className="sr-only">{headers[2]} </span>
              {/^[0-9]/.test(levels) && (
                <span aria-hidden className="mr-1 font-sans text-[10px] uppercase tracking-wide text-muted-foreground/75">
                  S/R
                </span>
              )}
              {renderLevels(levels)}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function AnalysisTable({ node, children }: ExtraProps & { children: ReactNode }) {
  const enabled = useContext(AnalysisWidgetsEnabled);
  const [original, setOriginal] = useState(false);
  const { locale } = useI18n();
  const data = enabled && node ? readAnalysis(node) : null;
  if (!data) return children;
  const vi = locale === "vi";
  const title = data.kind === "plan"
    ? (vi ? "Kịch bản" : "Scenarios")
    : (vi ? "Khung thời gian" : "Timeframes");
  const Icon = original ? LayoutListIcon : TableIcon;
  return (
    <section data-slot="analysis-widget" data-kind={data.kind} aria-label={title}
      className="@container/widget my-2 overflow-hidden rounded-xl border border-border/80 bg-card text-foreground [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted/20 py-0.5 pl-3 pr-1">
        <span className="text-micro font-medium text-foreground/90">{title} ({data.rows.length})</span>
        <Button type="button" size="sm" variant="ghost" className="h-7 gap-1.5 px-2 text-micro text-muted-foreground hover:text-foreground"
          onClick={() => setOriginal(!original)}>
          <Icon aria-hidden className="size-3.5" />
          {original ? (vi ? "Tóm tắt" : "Overview") : (vi ? "Bảng gốc" : "Original table")}
        </Button>
      </div>
      {original ? <div className="[&_.aui-md-table-container]:m-0 [&_.aui-md-table-container]:rounded-none [&_.aui-md-table-container]:border-0">{children}</div>
        : data.kind === "plan" ? <Scenarios {...data} /> : <Timeframes {...data} />}
    </section>
  );
}

export function AnalysisActivity({ calls, children }: { calls: number; children: ReactNode }) {
  const { locale } = useI18n();
  return (
    <details className="group/activity text-muted-foreground">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md px-1 text-xs hover:text-foreground focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon aria-hidden className="size-4 -rotate-90 group-open/activity:rotate-0" />
        {locale === "vi" ? "Quá trình phân tích" : "Analysis activity"}
        <span className="tabular-nums">({calls} {locale === "vi" ? "lượt gọi công cụ" : "tool calls"})</span>
      </summary>
      {children}
    </details>
  );
}
