"use client";

import type { ReactNode } from "react";
import {
  CheckCircle2Icon,
  InfoIcon,
  LightbulbIcon,
  TriangleAlertIcon,
} from "lucide-react";

import type { Block, Indicator, TipTone } from "@/lib/academy";
import { cn } from "@/lib/utils";

import { Accordion } from "./accordion";
import { useL10n } from "./academy-utils";
import { CandlePatternSvg } from "./candle-svg";
import { ChartPatternSvg } from "./chart-pattern-svg";
import { IndicatorGrid } from "./indicator-grid";

/** Render `**bold**` as <strong>, `*italic*` as <em>, and handle line breaks. */
function rich(text: string): ReactNode {
  const cleanText = text.replace(/\\n/g, "\n");
  const lines = cleanText.split("\n");

  return lines.map((line, lIdx) => (
    <span key={lIdx}>
      {lIdx > 0 ? <br /> : null}
      {line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="font-bold text-foreground">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return (
            <em key={i} className="italic text-foreground/90">
              {part.slice(1, -1)}
            </em>
          );
        }
        return part;
      })}
    </span>
  ));
}

function Paragraphs({ text }: { text: string }) {
  const normalized = text.replace(/\\n/g, "\n");
  return (
    <>
      {normalized.split(/\n\n+/).map((p, i) => (
        <p key={i} className={cn("text-sm leading-relaxed", i > 0 && "mt-2")}>
          {rich(p)}
        </p>
      ))}
    </>
  );
}

const TIP_STYLE: Record<TipTone, { wrap: string; icon: typeof InfoIcon; iconCls: string }> = {
  info: { wrap: "border-sky-500/25 bg-sky-500/[0.05]", icon: InfoIcon, iconCls: "text-sky-500" },
  warning: { wrap: "border-amber-500/25 bg-amber-500/[0.05]", icon: TriangleAlertIcon, iconCls: "text-amber-500" },
  success: { wrap: "border-emerald-500/25 bg-emerald-500/[0.05]", icon: CheckCircle2Icon, iconCls: "text-emerald-500" },
};

export function BlockRenderer({
  block,
  indicators = [],
}: {
  block: Block;
  /** Indicator data injected by the chapter page (from lib/academy/indicators). */
  indicators?: Indicator[];
}) {
  const { pick } = useL10n();

  switch (block.type) {
    case "prose":
      return (
        <div>
          {block.lead ? (
            <p className="mb-2 text-sm font-semibold leading-relaxed text-foreground/90">{rich(pick(block.lead))}</p>
          ) : null}
          <Paragraphs text={pick(block.body)} />
        </div>
      );

    case "definition":
      return (
        <div className="rounded-xl border border-border/40 bg-background/40 px-3.5 py-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-500/90">{rich(pick(block.term))}</div>
          <div className="mt-1 text-sm leading-relaxed text-muted-foreground">{rich(pick(block.body))}</div>
        </div>
      );

    case "list":
      if (block.ordered) {
        return (
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground marker:font-semibold marker:text-emerald-500">
            {block.items.map((it, i) => (
              <li key={i}>{rich(pick(it))}</li>
            ))}
          </ol>
        );
      }
      return (
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-emerald-500">
          {block.items.map((it, i) => (
            <li key={i}>{rich(pick(it))}</li>
          ))}
        </ul>
      );

    case "formula":
      return (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] px-3.5 py-3">
          {block.label ? (
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-emerald-500/90">{rich(pick(block.label))}</div>
          ) : null}
          <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-foreground/90">
            {block.body.replace(/\\n/g, "\n")}
          </pre>
        </div>
      );

    case "table":
      return (
        <div className="overflow-x-auto rounded-xl border border-border/40">
          {block.caption ? (
            <div className="border-b border-border/40 bg-background/60 px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {rich(pick(block.caption))}
            </div>
          ) : null}
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/40 bg-muted/40 text-left">
                {block.headers.map((h, i) => (
                  <th key={i} className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {rich(pick(h))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-b border-border/30 last:border-0 hover:bg-muted/20">
                  {row.map((cell, c) => (
                    <td key={c} className={cn("px-3.5 py-2.5 align-top text-muted-foreground", c === 0 && "font-semibold text-foreground/90")}>
                      {rich(pick(cell))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "tip": {
      const s = TIP_STYLE[block.tone];
      const Icon = s.icon;
      return (
        <div className={cn("flex gap-3 rounded-xl border px-3.5 py-3", s.wrap)}>
          <Icon className={cn("mt-0.5 size-4 shrink-0", s.iconCls)} />
          <div className="min-w-0">
            {block.title ? <div className="mb-1 text-sm font-bold">{rich(pick(block.title))}</div> : null}
            <Paragraphs text={pick(block.body)} />
          </div>
        </div>
      );
    }

    case "accordion":
      return (
        <Accordion
          items={block.items.map((it) => ({
            id: it.title.en + it.title.vi,
            title: (
              <span className="flex items-center gap-2">
                <LightbulbIcon className="size-3.5 text-amber-500" />
                {rich(pick(it.title))}
              </span>
            ),
            body: <Paragraphs text={pick(it.body)} />,
          }))}
          renderTitle={(it) => it.title}
          renderBody={(it) => it.body}
        />
      );

    case "candle":
      return (
        <div className="grid gap-3 rounded-xl border border-border/40 bg-background/40 p-3.5 sm:grid-cols-[auto_1fr] sm:gap-4">
          <div className="flex items-center justify-center rounded-lg border border-border/30 bg-background/60 p-2">
            <CandlePatternSvg pattern={block.pattern} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold">{rich(pick(block.title))}</div>
            <div className="mt-1 text-sm leading-relaxed text-muted-foreground">{rich(pick(block.meaning))}</div>
            {block.note ? (
              <div className="mt-2 border-l-2 border-amber-500/60 pl-2.5 text-[13px] leading-relaxed text-muted-foreground">
                {rich(pick(block.note))}
              </div>
            ) : null}
          </div>
        </div>
      );

    case "chart":
      return (
        <div className="grid gap-3 rounded-xl border border-border/40 bg-background/40 p-3.5 sm:grid-cols-[auto_1fr] sm:gap-4">
          <div className="flex items-center justify-center rounded-lg border border-border/30 bg-background/60 p-2">
            <ChartPatternSvg pattern={block.pattern} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold">{rich(pick(block.title))}</div>
            <div className="mt-1 text-sm leading-relaxed text-muted-foreground">{rich(pick(block.meaning))}</div>
            {block.note ? (
              <div className="mt-2 border-l-2 border-amber-500/60 pl-2.5 text-[13px] leading-relaxed text-muted-foreground">
                {rich(pick(block.note))}
              </div>
            ) : null}
          </div>
        </div>
      );

    case "indicators":
      return <IndicatorGrid indicators={indicators} preset={block.preset} />;
  }
}
