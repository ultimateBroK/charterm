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
  return (
    <div className="grid @[520px]/widget:grid-cols-2 gap-px bg-border">
      {rows.map(([side, ...values]) => side === "WAIT" && /^[—–-]$/.test(values[1]) ? (
        <div key={side} className="col-span-full grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1 bg-card px-3 py-3 text-xs">
          <span className="font-mono font-semibold">WAIT</span>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-medium">{values[2]}</span>
            <span className="tabular-nums">{values[0]}</span>
            <span className="text-muted-foreground">{values[3]}</span>
          </div>
        </div>
      ) : (
        <div key={side} className={cn("min-w-0 bg-card p-3", side === "WAIT" && "col-span-full")}>
          <div className={cn("mb-2 font-mono text-xs font-semibold",
            side === "BUY" && "text-bull", side === "SELL" && "text-bear")}>
            {side}
          </div>
          <dl className="grid gap-2 text-xs">
            {values.map((value, i) => (
              <div key={headers[i + 1]} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] items-baseline gap-2">
                <dt className="text-muted-foreground">{headers[i + 1]}</dt>
                <dd className="text-right font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

function Timeframes({ headers, rows }: Analysis) {
  return (
    <ul className="divide-y divide-border/60">
      {rows.map(([frame, trend, levels, signal]) => (
        <li key={frame} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2 gap-y-1 px-3 py-2 text-xs @[500px]/widget:grid-cols-[2.5rem_1fr_1fr]">
          <div className={cn("font-mono font-semibold", levels !== signal && "row-span-2 @[500px]/widget:row-span-1")}>{frame}</div>
          <div className="flex items-baseline gap-2">
            <span className={cn("font-semibold", trend === "↗" && "text-bull", trend === "↘" && "text-bear")}>
              <span className="sr-only">{headers[1]} </span>{trend}
            </span>
            <span>{signal}</span>
          </div>
          {levels !== signal && (
            <span className="tabular-nums text-muted-foreground @[500px]/widget:text-right">
              <span className="sr-only">{headers[2]} </span>
              {/^[0-9]/.test(levels) && <span aria-hidden className="mr-2 text-micro">S/R</span>}
              {levels}
            </span>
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
      className="@container/widget my-3 overflow-hidden rounded-xl border border-border bg-card text-foreground [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/30 py-1 pl-3 pr-1">
        <span className="text-xs font-medium">{title} ({data.rows.length})</span>
        <Button type="button" size="sm" variant="ghost" className="h-9 gap-2 px-2 text-xs text-muted-foreground"
          onClick={() => setOriginal(!original)}>
          <Icon aria-hidden className="size-4" />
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
