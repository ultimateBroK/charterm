"use client";

import { useEffect, useState, memo } from "react";
import katex from "katex";
import { CheckIcon, CopyIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

type LatexMathProps = {
  math: string;
  title?: string;
  description?: string;
  displayMode?: boolean;
};

export const LatexMath = memo(function LatexMath({
  math,
  title,
  description,
  displayMode = true,
}: LatexMathProps) {
  const [html, setHtml] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const rendered = katex.renderToString(math.trim(), {
        displayMode,
        throwOnError: false,
      });
      setHtml(rendered);
    } catch {
      setHtml(`<span class="text-rose-500 font-mono text-xs">${math}</span>`);
    }
  }, [math, displayMode]);

  const copyLatex = () => {
    navigator.clipboard.writeText(math.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 sm:p-5 space-y-3 shadow-xs">
      {title && (
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-2.5 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500">
              <SparklesIcon className="size-3.5" />
            </span>
            <span className="text-xs font-bold text-foreground font-mono">
              {title}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={copyLatex}
            className="h-6 text-[10px] font-mono gap-1 text-muted-foreground hover:text-foreground"
          >
            {copied ? (
              <>
                <CheckIcon className="size-3 text-emerald-500" />
                <span className="text-emerald-500">Đã chép LaTeX</span>
              </>
            ) : (
              <>
                <CopyIcon className="size-3" />
                <span>Sao chép công thức</span>
              </>
            )}
          </Button>
        </div>
      )}

      <div
        className="w-full overflow-x-auto py-2 text-center text-sm sm:text-base font-serif text-foreground [&_.katex-display]:my-0"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {description && (
        <p className="text-[11px] text-muted-foreground leading-relaxed pt-1 border-t border-amber-500/15 font-sans">
          📐 <strong className="text-foreground">Giải thích:</strong> {description}
        </p>
      )}
    </div>
  );
});
