"use client";

import { useEffect, useState, memo } from "react";
import "katex/dist/katex.min.css";
import { CheckIcon, CopyIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";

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
    let cancelled = false;
    import("katex")
      .then(({ default: katex }) => {
        if (cancelled) return;
        const rendered = katex.renderToString(math.trim(), {
          displayMode,
          throwOnError: false,
        });
        setHtml(rendered);
      })
      .catch(() => {
        if (!cancelled) {
          setHtml(`<span class="text-bear font-mono text-xs">${math}</span>`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [math, displayMode]);

  const copyLatex = () => {
    navigator.clipboard.writeText(math.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3">
      {title && (
        <div className="flex items-center justify-between border-b border-border-subtle pb-2.5 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-md bg-warn/12 text-warn border border-warn/25">
              <SparklesIcon className="size-3.5" />
            </span>
            <span className="text-xs font-semibold text-foreground font-mono">
              {title}
            </span>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={copyLatex}
            className="font-mono text-muted-foreground hover:text-foreground"
          >
            {copied ? (
              <>
                <CheckIcon className="size-3 text-bull" />
                <span className="text-bull">Đã chép LaTeX</span>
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

      {html ? (
        <div
          className="w-full overflow-x-auto py-2 text-center text-sm sm:text-base font-serif text-foreground [&_.katex-display]:my-0"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="w-full overflow-x-auto py-2 text-center text-xs font-mono text-muted-foreground">
          {math.trim()}
        </pre>
      )}

      {description && (
        <p className="text-caption text-muted-foreground leading-relaxed pt-2 border-t border-border-subtle font-sans">
          <strong className="text-foreground">Giải thích:</strong> {description}
        </p>
      )}
    </div>
  );
});
