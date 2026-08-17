"use client";

import "@assistant-ui/react-markdown/styles/dot.css";

import { AuiProvider, useAui } from "@assistant-ui/react";
import {
  type CodeHeaderProps,
  type StreamdownTextComponents,
  type SyntaxHighlighterProps,
  StreamdownTextPrimitive,
  useIsStreamdownCodeBlock,
} from "@assistant-ui/react-streamdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import type { Components } from "react-markdown";
import { type FC, memo, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";

import { MermaidDiagram } from "@/components/assistant-ui/mermaid-diagram";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { enhanceChildrenWithAnimatedEmojis } from "@/components/assistant-ui/animated-emoji";
import { sanitizeTableCellChildren } from "@/lib/markdown-sanitizer";
import { cn } from "@/lib/utils";

import { highlight } from "sugar-high";

// ── SyntaxHighlighter — sugar-high syntax highlighting ───────────────────────

const CustomSyntaxHighlighter: FC<SyntaxHighlighterProps> = ({ language, code, components: { Pre, Code } }) => {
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

// ── MarkdownBlockRenderer — render embedded markdown blocks richly ───────────

const MarkdownBlockRenderer: FC<SyntaxHighlighterProps> = ({ code }) => {
  return (
    <div className="aui-md-embedded-block my-1">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={defaultComponents}
      >
        {code}
      </ReactMarkdown>
    </div>
  );
};

// ── CodeHeader ────────────────────────────────────────────────────────────────

const CodeHeader: FC<CodeHeaderProps> = ({ language, code }) => {
  const { isCopied, copyToClipboard } = useCopyToClipboard();
  const label = resolveLanguageLabel(language);

  // Hide the header bar entirely for mermaid & markdown (diagrams and markdown blocks render inline)
  if (language === "mermaid" || language === "markdown" || language === "md") return null;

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
  const aui = useAui();
  return (
    <AuiProvider value={aui}>
      <StreamdownTextPrimitive
        containerClassName="aui-md"
        components={{
          ...defaultComponents,
          SyntaxHighlighter: CustomSyntaxHighlighter,
          CodeHeader,
        } as StreamdownTextComponents}
        componentsByLanguage={{
          mermaid: { SyntaxHighlighter: MermaidDiagram },
          markdown: { SyntaxHighlighter: MarkdownBlockRenderer },
          md: { SyntaxHighlighter: MarkdownBlockRenderer },
        }}
        controls={false}
        caret="block"
        defer
      />
    </AuiProvider>
  );
};

export const MarkdownText = memo(MarkdownTextImpl);

// ── Components map ────────────────────────────────────────────────────────────

const defaultComponents: Components = {
  h1: ({ className, children, ...props }) => (
    <h1 className={cn("aui-md-h1 mt-5 mb-2 scroll-m-20 text-xl font-semibold first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h1>
  ),
  h2: ({ className, children, ...props }) => (
    <h2 className={cn("aui-md-h2 mt-5 mb-2 scroll-m-20 text-lg font-semibold first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h2>
  ),
  h3: ({ className, children, ...props }) => (
    <h3 className={cn("aui-md-h3 mt-4 mb-1.5 scroll-m-20 text-base font-semibold first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h3>
  ),
  h4: ({ className, children, ...props }) => (
    <h4 className={cn("aui-md-h4 mt-3.5 mb-1 scroll-m-20 text-base font-medium first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h4>
  ),
  h5: ({ className, children, ...props }) => (
    <h5 className={cn("aui-md-h5 mt-3 mb-1 text-sm font-semibold first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h5>
  ),
  h6: ({ className, children, ...props }) => (
    <h6 className={cn("aui-md-h6 mt-3 mb-1 text-sm font-medium first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h6>
  ),
  p: ({ className, children, ...props }) => (
    <p className={cn("aui-md-p my-3 leading-relaxed first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </p>
  ),
  a: ({ className, children, ...props }) => (
    <a className={cn("aui-md-a text-primary hover:text-primary/80 underline underline-offset-2", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </a>
  ),
  blockquote: ({ className, children, ...props }) => (
    <blockquote className={cn("aui-md-blockquote border-muted-foreground/30 text-muted-foreground my-3 border-s-2 ps-4", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </blockquote>
  ),
  ul: ({ className, children, ...props }) => (
    <ul className={cn("aui-md-ul marker:text-muted-foreground my-3 ms-5 list-disc [&>li]:mt-1", className)} {...props}>
      {children}
    </ul>
  ),
  ol: ({ className, children, ...props }) => (
    <ol className={cn("aui-md-ol marker:text-muted-foreground my-3 ms-5 list-decimal [&>li]:mt-1", className)} {...props}>
      {children}
    </ol>
  ),
  hr: ({ className, ...props }) => (
    <hr className={cn("aui-md-hr border-muted-foreground/20 my-3", className)} {...props} />
  ),
  table: ({ className, ...props }) => (
    <table className={cn("aui-md-table my-3 w-full border-separate border-spacing-0 overflow-y-auto", className)} {...props} />
  ),
  th: ({ className, children, ...props }) => (
    <th className={cn("aui-md-th bg-muted px-3 py-1.5 text-start font-medium first:rounded-ss-lg last:rounded-se-lg [[align=center]]:text-center [[align=right]]:text-right", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(sanitizeTableCellChildren(children))}
    </th>
  ),
  td: ({ className, children, ...props }) => (
    <td className={cn("aui-md-td border-muted-foreground/20 border-s border-b px-3 py-1.5 text-start last:border-e [[align=center]]:text-center [[align=right]]:text-right", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(sanitizeTableCellChildren(children))}
    </td>
  ),
  tr: ({ className, ...props }) => (
    <tr className={cn("aui-md-tr m-0 border-b p-0 first:border-t [&:last-child>td:first-child]:rounded-es-lg [&:last-child>td:last-child]:rounded-ee-lg", className)} {...props} />
  ),
  li: ({ className, children, ...props }) => (
    <li className={cn("aui-md-li leading-relaxed", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </li>
  ),
  strong: ({ className, children, ...props }) => (
    <strong className={cn("aui-md-strong font-semibold", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </strong>
  ),
  sub: ({ className, ...props }) => (
    <sub className={cn("aui-md-sub text-xs text-muted-foreground", className)} {...props} />
  ),
  small: ({ className, children, ...props }) => (
    <small className={cn("aui-md-small text-xs text-muted-foreground font-normal", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </small>
  ),
  kbd: ({ className, ...props }) => (
    <kbd
      className={cn(
        "aui-md-kbd inline-flex items-center rounded-md border border-border/70 bg-muted/60 px-1.5 py-0.5 font-mono text-[0.82em] font-medium text-foreground shadow-xs",
        className,
      )}
      {...props}
    />
  ),
  mark: ({ className, ...props }) => (
    <mark
      className={cn(
        "aui-md-mark rounded px-1.5 py-0.5 font-medium bg-primary/15 text-primary",
        className,
      )}
      {...props}
    />
  ),
  details: ({ className, ...props }) => (
    <details
      className={cn(
        "aui-md-details my-3 overflow-hidden rounded-xl border border-border/60 bg-muted/20 p-3 text-sm transition-colors",
        className,
      )}
      {...props}
    />
  ),
  summary: ({ className, ...props }) => (
    <summary
      className={cn(
        "aui-md-summary -m-3 mb-2 cursor-pointer bg-muted/40 px-3 py-2 font-medium text-foreground hover:bg-muted/70 select-none",
        className,
      )}
      {...props}
    />
  ),
  del: ({ className, ...props }) => (
    <del className={cn("aui-md-del text-muted-foreground/80 line-through", className)} {...props} />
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
    const isCodeBlock = useIsStreamdownCodeBlock();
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
};
