"use client";

import { useEffect, useState, memo } from "react";
import "katex/dist/katex.min.css";
import { CheckIcon, CopyIcon, SigmaIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";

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
    <Frame variant="band" className="blog-formula min-w-0">
      <Frame.Header>
        <Frame.Title className="flex items-center gap-2 text-[15px] font-sans font-semibold">
          <SigmaIcon className="size-3.5 text-muted-foreground shrink-0" />
          <span>{title || "Công thức Toán học"}</span>
        </Frame.Title>
        <Frame.Action>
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
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="px-2 py-4 sm:p-5">
        {html ? (
          <div
            className="w-full overflow-x-auto py-2 text-center text-heading sm:text-[20px] font-serif text-foreground [&_.katex-display]:my-0 [&_.katex-display]:min-w-max"
            role="region"
            aria-label={title || "Công thức toán học"}
            tabIndex={0}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <pre className="w-full overflow-x-auto py-2 text-center text-xs font-mono text-muted-foreground">
            {math.trim()}
          </pre>
        )}
      </Frame.Panel>

      {description && (
        <Frame.Footer>
          <p className="text-[15px] text-muted-foreground leading-relaxed font-sans">
            <strong className="text-foreground">Giải thích:</strong> {description}
          </p>
        </Frame.Footer>
      )}
    </Frame>
  );
});
