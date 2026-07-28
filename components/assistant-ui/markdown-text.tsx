"use client";

import "@assistant-ui/react-markdown/styles/dot.css";

import {
  type CodeHeaderProps,
  type SyntaxHighlighterProps,
  MarkdownTextPrimitive,
  unstable_memoizeMarkdownComponents as memoizeMarkdownComponents,
  useIsMarkdownCodeBlock,
} from "@assistant-ui/react-markdown";
import remarkGfm from "remark-gfm";
import { type FC, memo, useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon, AlertCircleIcon, RefreshCwIcon } from "lucide-react";

import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { cn } from "@/lib/utils";

// Known mermaid diagram type keywords — code must start with one to be "complete"
const MERMAID_STARTERS = [
  "flowchart", "graph", "sequencediagram", "classDiagram", "statediagram",
  "erdiagram", "journey", "gantt", "pie", "gitgraph", "mindmap", "timeline",
  "xychart", "block-beta", "packet-beta", "architecture-beta", "kanban",
];

function isMermaidCodeComplete(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  // Must start with a known diagram type AND have at least one newline
  const hasType = MERMAID_STARTERS.some((t) => trimmed.startsWith(t));
  const hasContent = raw.includes("\n");
  return hasType && hasContent;
}

/**
 * Sanitizes Mermaid diagram code produced by LLMs:
 * 1. Converts literal multiline text inside node labels ["..."] into <br/>
 * 2. Cleans unescaped quotes inside quoted node strings
 * 3. Strips stray markdown fences
 */
function sanitizeMermaidCode(raw: string): string {
  let cleaned = raw.trim();

  // Strip accidental ```mermaid block wrappers
  cleaned = cleaned.replace(/^```mermaid\s*/i, "").replace(/```$/g, "").trim();

  // Process line by line to fix multiline quoted strings in node labels
  const lines = cleaned.split(/\r?\n/);
  const processedLines: string[] = [];
  let inQuotedBlock = false;
  let currentQuotedLine = "";

  for (const line of lines) {
    if (!inQuotedBlock) {
      const quotes = line.match(/"/g) || [];
      if (quotes.length % 2 !== 0) {
        inQuotedBlock = true;
        currentQuotedLine = line;
      } else {
        processedLines.push(line);
      }
    } else {
      const quotes = line.match(/"/g) || [];
      currentQuotedLine += "<br/>" + line.trim();
      if (quotes.length % 2 !== 0) {
        inQuotedBlock = false;
        processedLines.push(currentQuotedLine);
        currentQuotedLine = "";
      }
    }
  }

  if (inQuotedBlock && currentQuotedLine) {
    processedLines.push(currentQuotedLine + '"');
  }

  let result = processedLines.join("\n");

  // Replace unescaped double quotes inside node labels ["..."] with single quotes
  result = result.replace(/\["([\s\S]*?)"\]/g, (m, inner) => {
    // Keep outer quotes, convert any unescaped inner double quotes to single quotes
    return `["${inner.replace(/"/g, "'")}"]`;
  });

  return result;
}

let mermaidInitialized = false;

async function getMermaid() {
  const mermaid = (await import("mermaid")).default;
  if (!mermaidInitialized) {
    mermaid.initialize({
      startOnLoad: false,
      theme: "dark",
      darkMode: true,
      fontFamily: "inherit",
      fontSize: 13,
      securityLevel: "loose",
      suppressErrorRendering: true,
    });
    // Suppress global <div id="dmermaid"> injection into document.body
    mermaid.parseError = (err) => {
      console.warn("[Mermaid parse error suppressed]", err);
    };
    mermaidInitialized = true;
  }
  return mermaid;
}

const MermaidDiagram: FC<{ code: string }> = ({ code }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [rendered, setRendered] = useState(false);

  const cleanupStrayErrors = () => {
    try {
      const stray = document.getElementById("dmermaid");
      if (stray) stray.remove();
      const strayErrors = document.querySelectorAll(".error-icon, [id^='dmermaid']");
      strayErrors.forEach((el) => el.remove());
    } catch {
      /* ignore */
    }
  };

  const render = async (rawCode: string) => {
    if (!containerRef.current) return;
    setError(null);
    setRendered(false);
    cleanupStrayErrors();

    const sanitized = sanitizeMermaidCode(rawCode);

    try {
      const mermaid = await getMermaid();
      const id = `mermaid-${Math.random().toString(36).slice(2, 9)}`;
      const { svg } = await mermaid.render(id, sanitized);
      cleanupStrayErrors();
      if (containerRef.current) {
        containerRef.current.innerHTML = svg;
        setRendered(true);
      }
    } catch (e: any) {
      cleanupStrayErrors();
      // Fallback pass: convert all text inside brackets [...] into safe single-line quoted labels
      try {
        const mermaid = await getMermaid();
        const fallbackCode = sanitized.replace(/\[([\s\S]*?)\]/g, (m, content) => {
          const safeText = content.replace(/[\r\n]+/g, "<br/>").replace(/"/g, "'");
          return `["${safeText}"]`;
        });
        const idFallback = `mermaid-${Math.random().toString(36).slice(2, 9)}`;
        const { svg } = await mermaid.render(idFallback, fallbackCode);
        cleanupStrayErrors();
        if (containerRef.current) {
          containerRef.current.innerHTML = svg;
          setRendered(true);
          return;
        }
      } catch {
        cleanupStrayErrors();
      }
      setError(e?.message ?? "Mermaid render error");
    }
  };

  useEffect(() => {
    cleanupStrayErrors();
    const timer = setTimeout(() => {
      if (isMermaidCodeComplete(code)) {
        render(code);
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      cleanupStrayErrors();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  if (error) {
    return (
      <div className="my-3 rounded-xl border border-border/40 bg-muted/20 overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/15 px-3.5 py-2 text-xs text-muted-foreground bg-muted/30">
          <span className="font-medium text-foreground/80">Sơ đồ kịch bản (Kịch bản văn bản)</span>
          <button
            onClick={() => render(code)}
            className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
          >
            <RefreshCwIcon className="size-3" /> Thử lại
          </button>
        </div>
        <pre className="p-3.5 text-xs font-mono overflow-x-auto text-foreground/80 leading-relaxed whitespace-pre-wrap">
          {code.trim()}
        </pre>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "aui-md-mermaid my-3 overflow-x-auto rounded-xl border border-border/40 bg-muted/20 p-4 transition-opacity duration-300",
        rendered ? "opacity-100" : "opacity-0",
      )}
      ref={containerRef}
      aria-label="Mermaid diagram"
    />
  );
};

import { highlight } from "sugar-high";

// ── SyntaxHighlighter — handles mermaid + sugar-high syntax highlighting ────────

const CustomSyntaxHighlighter: FC<SyntaxHighlighterProps> = ({ language, code, components: { Pre, Code } }) => {
  if (language === "mermaid") {
    return <MermaidDiagram code={code} />;
  }

  if (language === "text" || language === "txt" || language === "log") {
    return (
      <Pre>
        <Code>{code}</Code>
      </Pre>
    );
  }

  try {
    const html = highlight(code);
    return (
      <Pre>
        <Code dangerouslySetInnerHTML={{ __html: html }} />
      </Pre>
    );
  } catch {
    return (
      <Pre>
        <Code>{code}</Code>
      </Pre>
    );
  }
};

// ── Language display map ──────────────────────────────────────────────────────

const LANG_DISPLAY: Record<string, string> = {
  js: "JavaScript", javascript: "JavaScript",
  ts: "TypeScript", typescript: "TypeScript",
  tsx: "TSX", jsx: "JSX",
  py: "Python", python: "Python",
  sh: "Shell", bash: "Bash", zsh: "Shell",
  json: "JSON", yaml: "YAML", yml: "YAML", toml: "TOML",
  md: "Markdown", markdown: "Markdown",
  html: "HTML", css: "CSS", sql: "SQL",
  rust: "Rust", go: "Go", java: "Java",
  cpp: "C++", c: "C", cs: "C#", csharp: "C#",
  php: "PHP", ruby: "Ruby", swift: "Swift", kotlin: "Kotlin",
  mermaid: "Mermaid",
  diff: "Diff", text: "Text", txt: "Text", log: "Log",
  csv: "CSV", xml: "XML", graphql: "GraphQL",
  dockerfile: "Dockerfile", nginx: "Nginx", r: "R",
};

function resolveLanguageLabel(raw: string | null | undefined): string | null {
  if (!raw || raw.trim() === "" || raw === "unknown" || raw === "plaintext" || raw === "none") {
    return null;
  }
  const lower = raw.toLowerCase().trim();
  return LANG_DISPLAY[lower] ?? raw;
}

// ── CodeHeader ────────────────────────────────────────────────────────────────

const CodeHeader: FC<CodeHeaderProps> = ({ language, code }) => {
  const { isCopied, copyToClipboard } = useCopyToClipboard();
  const label = resolveLanguageLabel(language);

  // Hide the header bar entirely for mermaid (diagram shows inline instead)
  if (language === "mermaid") return null;

  const onCopy = () => {
    if (!code || isCopied) return;
    copyToClipboard(code);
  };

  return (
    <div className="aui-code-header-root border-border/50 bg-muted/50 mt-3 flex items-center justify-between rounded-t-xl border border-b-0 px-3.5 py-1.5 text-xs">
      <span className="aui-code-header-language text-muted-foreground font-medium lowercase">
        {label ?? ""}
      </span>
      <TooltipIconButton tooltip="Copy" onClick={onCopy}>
        {!isCopied && (
          <CopyIcon className="animate-in zoom-in-75 fade-in duration-150" />
        )}
        {isCopied && (
          <CheckIcon className="animate-in zoom-in-50 fade-in duration-200 ease-out" />
        )}
      </TooltipIconButton>
    </div>
  );
};

// ── Clipboard hook ────────────────────────────────────────────────────────────

const useCopyToClipboard = ({
  copiedDuration = 3000,
}: {
  copiedDuration?: number;
} = {}) => {
  const [isCopied, setIsCopied] = useState<boolean>(false);

  const copyToClipboard = (value: string) => {
    if (!value || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    navigator.clipboard.writeText(value).then(
      () => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), copiedDuration);
      },
      () => {},
    );
  };

  return { isCopied, copyToClipboard };
};

// ── MarkdownText ──────────────────────────────────────────────────────────────

const MarkdownTextImpl = () => {
  return (
    <MarkdownTextPrimitive
      remarkPlugins={[remarkGfm]}
      className="aui-md"
      components={{
        ...defaultComponents,
        SyntaxHighlighter: CustomSyntaxHighlighter,
      }}
      defer
    />
  );
};

export const MarkdownText = memo(MarkdownTextImpl);

// ── Components map ────────────────────────────────────────────────────────────

const defaultComponents = memoizeMarkdownComponents({
  h1: ({ className, ...props }) => (
    <h1 className={cn("aui-md-h1 mt-5 mb-2 scroll-m-20 text-xl font-semibold first:mt-0 last:mb-0", className)} {...props} />
  ),
  h2: ({ className, ...props }) => (
    <h2 className={cn("aui-md-h2 mt-5 mb-2 scroll-m-20 text-lg font-semibold first:mt-0 last:mb-0", className)} {...props} />
  ),
  h3: ({ className, ...props }) => (
    <h3 className={cn("aui-md-h3 mt-4 mb-1.5 scroll-m-20 text-base font-semibold first:mt-0 last:mb-0", className)} {...props} />
  ),
  h4: ({ className, ...props }) => (
    <h4 className={cn("aui-md-h4 mt-3.5 mb-1 scroll-m-20 text-base font-medium first:mt-0 last:mb-0", className)} {...props} />
  ),
  h5: ({ className, ...props }) => (
    <h5 className={cn("aui-md-h5 mt-3 mb-1 text-sm font-semibold first:mt-0 last:mb-0", className)} {...props} />
  ),
  h6: ({ className, ...props }) => (
    <h6 className={cn("aui-md-h6 mt-3 mb-1 text-sm font-medium first:mt-0 last:mb-0", className)} {...props} />
  ),
  p: ({ className, ...props }) => (
    <p className={cn("aui-md-p my-3 leading-relaxed first:mt-0 last:mb-0", className)} {...props} />
  ),
  a: ({ className, ...props }) => (
    <a className={cn("aui-md-a text-primary hover:text-primary/80 underline underline-offset-2", className)} {...props} />
  ),
  blockquote: ({ className, ...props }) => (
    <blockquote className={cn("aui-md-blockquote border-muted-foreground/30 text-muted-foreground my-3 border-s-2 ps-4", className)} {...props} />
  ),
  ul: ({ className, ...props }) => (
    <ul className={cn("aui-md-ul marker:text-muted-foreground my-3 ms-5 list-disc [&>li]:mt-1", className)} {...props} />
  ),
  ol: ({ className, ...props }) => (
    <ol className={cn("aui-md-ol marker:text-muted-foreground my-3 ms-5 list-decimal [&>li]:mt-1", className)} {...props} />
  ),
  hr: ({ className, ...props }) => (
    <hr className={cn("aui-md-hr border-muted-foreground/20 my-3", className)} {...props} />
  ),
  table: ({ className, ...props }) => (
    <table className={cn("aui-md-table my-3 w-full border-separate border-spacing-0 overflow-y-auto", className)} {...props} />
  ),
  th: ({ className, ...props }) => (
    <th className={cn("aui-md-th bg-muted px-3 py-1.5 text-start font-medium first:rounded-ss-lg last:rounded-se-lg [[align=center]]:text-center [[align=right]]:text-right", className)} {...props} />
  ),
  td: ({ className, ...props }) => (
    <td className={cn("aui-md-td border-muted-foreground/20 border-s border-b px-3 py-1.5 text-start last:border-e [[align=center]]:text-center [[align=right]]:text-right", className)} {...props} />
  ),
  tr: ({ className, ...props }) => (
    <tr className={cn("aui-md-tr m-0 border-b p-0 first:border-t [&:last-child>td:first-child]:rounded-es-lg [&:last-child>td:last-child]:rounded-ee-lg", className)} {...props} />
  ),
  li: ({ className, ...props }) => (
    <li className={cn("aui-md-li leading-relaxed", className)} {...props} />
  ),
  strong: ({ className, ...props }) => (
    <strong className={cn("aui-md-strong font-semibold", className)} {...props} />
  ),
  sup: ({ className, ...props }) => (
    <sup className={cn("aui-md-sup [&>a]:text-xs [&>a]:no-underline", className)} {...props} />
  ),
  pre: ({ className, ...props }) => (
    <pre
      className={cn(
        "aui-md-pre border-border/50 bg-muted/30 overflow-x-auto rounded-t-none rounded-b-xl border border-t-0 p-3.5 text-[13px] leading-relaxed",
        className,
      )}
      {...props}
    />
  ),
  code: function Code({ className, ...props }) {
    const isCodeBlock = useIsMarkdownCodeBlock();
    return (
      <code
        className={cn(
          !isCodeBlock && "aui-md-inline-code bg-muted rounded-md px-1.5 py-0.5 font-mono text-[0.85em]",
          className,
        )}
        {...props}
      />
    );
  },
  CodeHeader,
});
