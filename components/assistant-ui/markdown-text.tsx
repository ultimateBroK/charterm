"use client";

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
import { type FC, Suspense, lazy, memo, useState } from "react";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckIcon,
  CopyIcon,
  InfoIcon,
  LightbulbIcon,
  ShieldAlertIcon,
} from "lucide-react";

const LazyMermaidDiagram = lazy(() =>
  import("@/components/assistant-ui/mermaid-diagram").then((m) => ({ default: m.MermaidDiagram }))
);
import { parseTradingDeskDossier } from "@/lib/ai/prompts/swarm-committee";

const LazyTradingDeskCommittee = lazy(() =>
  import("@/components/chat/trading-desk-committee").then((m) => ({ default: m.TradingDeskCommittee }))
);

const TradingDeskCommitteeWrapper: FC<SyntaxHighlighterProps> = ({ code, components }) => {
  const dossier = parseTradingDeskDossier(code);
  if (!dossier) {
    return <CustomSyntaxHighlighter language="json" code={code} components={components} />;
  }
  return (
    <Suspense
      fallback={
        <div className="glass-surface h-28 rounded-xl border border-border/40 shadow-[var(--glass-hairline-specular)] animate-pulse flex items-center justify-center text-xs text-muted-foreground">
          Đang tải Hội đồng Giao dịch Swarm...
        </div>
      }
    >
      <LazyTradingDeskCommittee dossier={dossier} />
    </Suspense>
  );
};

const MermaidDiagramWrapper: FC<SyntaxHighlighterProps> = (props) => (
  <Suspense
    fallback={
      <div className="h-32 rounded border border-border/40 bg-muted/20 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        Đang tải sơ đồ...
      </div>
    }
  >
    <LazyMermaidDiagram {...props} />
  </Suspense>
);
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

  // Hide the header bar entirely for mermaid, markdown & trading desk committee
  if (
    language === "mermaid" ||
    language === "markdown" ||
    language === "md" ||
    language === "trading-desk" ||
    language === "tradingdesk" ||
    language === "desk-swarm" ||
    language === "committee"
  ) return null;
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

// ── Alert & Callout Helper ────────────────────────────────────────────────────

type AlertType = "note" | "tip" | "important" | "warning" | "caution";

const ALERT_CONFIG: Record<
  AlertType,
  {
    icon: FC<{ className?: string }>;
    title: string;
    borderCls: string;
    bgCls: string;
    textCls: string;
    badgeCls: string;
  }
> = {
  note: {
    icon: InfoIcon,
    title: "NOTE",
    borderCls: "border-info/40 dark:border-info/30",
    bgCls: "bg-info/10 dark:bg-info/25",
    textCls: "text-info dark:text-info",
    badgeCls: "bg-info/20 text-info dark:text-info",
  },
  tip: {
    icon: LightbulbIcon,
    title: "TIP",
    borderCls: "border-bull/40 dark:border-bull/30",
    bgCls: "bg-bull/10 dark:bg-bull/25",
    textCls: "text-bull dark:text-bull",
    badgeCls: "bg-bull/20 text-bull dark:text-bull",
  },
  important: {
    icon: AlertCircleIcon,
    title: "IMPORTANT",
    borderCls: "border-primary/40 dark:border-primary/30",
    bgCls: "bg-primary/10 dark:bg-primary/25",
    textCls: "text-primary dark:text-primary",
    badgeCls: "bg-primary/20 text-primary dark:text-primary",
  },
  warning: {
    icon: AlertTriangleIcon,
    title: "WARNING",
    borderCls: "border-warn/40 dark:border-warn/30",
    bgCls: "bg-warn/10 dark:bg-warn/25",
    textCls: "text-warn dark:text-warn",
    badgeCls: "bg-warn/20 text-warn dark:text-warn",
  },
  caution: {
    icon: ShieldAlertIcon,
    title: "CAUTION",
    borderCls: "border-bear/40 dark:border-bear/30",
    bgCls: "bg-bear/10 dark:bg-bear/25",
    textCls: "text-bear dark:text-bear",
    badgeCls: "bg-bear/20 text-bear dark:text-bear",
  },
};

function extractAlert(children: React.ReactNode): {
  type: AlertType | null;
  content: React.ReactNode;
} {
  if (!children) return { type: null, content: children };

  // React Markdown blockquote usually wraps content in <p>
  const arrayChildren = Array.isArray(children) ? children : [children];
  const firstChild = arrayChildren[0];

  if (
    firstChild &&
    typeof firstChild === "object" &&
    "props" in firstChild &&
    firstChild.props?.children
  ) {
    const pChildren = firstChild.props.children;
    const pFirstText = Array.isArray(pChildren) ? pChildren[0] : pChildren;

    if (typeof pFirstText === "string") {
      const match = pFirstText.match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i);
      if (match) {
        const matchedType = match[1].toLowerCase() as AlertType;
        const remainingText = pFirstText.replace(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i, "");
        
        const newFirstP = {
          ...firstChild,
          props: {
            ...firstChild.props,
            children: Array.isArray(pChildren)
              ? [remainingText, ...pChildren.slice(1)]
              : remainingText,
          },
        };

        return {
          type: matchedType,
          content: [newFirstP, ...arrayChildren.slice(1)],
        };
      }
    }
  }

  return { type: null, content: children };
}

// ── SmartBlockquote Component ─────────────────────────────────────────────────

const SmartBlockquote: FC<{ className?: string; children?: React.ReactNode }> = ({
  className,
  children,
}) => {
  const { type, content } = extractAlert(children);

  if (type) {
    const config = ALERT_CONFIG[type];
    const Icon = config.icon;
    return (
      <div
        className={cn(
          "aui-md-alert my-3 rounded-xl border p-3.5 backdrop-blur-xs transition-all shadow-xs",
          config.borderCls,
          config.bgCls,
          className,
        )}
      >
        <div className="flex items-center gap-2 font-semibold text-xs mb-1.5 select-none">
          <Icon className={cn("size-4 shrink-0", config.textCls)} />
          <span className={cn("px-1.5 py-0.2 rounded text-[10px] font-bold uppercase tracking-wide", config.badgeCls)}>
            {config.title}
          </span>
        </div>
        <div className={cn("text-xs sm:text-sm leading-relaxed", config.textCls)}>
          {enhanceChildrenWithAnimatedEmojis(content)}
        </div>
      </div>
    );
  }

  // Regular blockquote rendered as an executive glass briefing card
  return (
    <blockquote
      className={cn(
        "aui-md-blockquote my-3 rounded-r-xl border-s-3 border-primary/70 bg-muted/30 dark:bg-muted/15 px-4 py-2.5 text-foreground/90 backdrop-blur-xs shadow-2xs text-xs sm:text-sm leading-relaxed",
        className,
      )}
    >
      {enhanceChildrenWithAnimatedEmojis(children)}
    </blockquote>
  );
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
          mermaid: { SyntaxHighlighter: MermaidDiagramWrapper },
          markdown: { SyntaxHighlighter: MarkdownBlockRenderer },
          md: { SyntaxHighlighter: MarkdownBlockRenderer },
          "trading-desk": { SyntaxHighlighter: TradingDeskCommitteeWrapper },
          tradingdesk: { SyntaxHighlighter: TradingDeskCommitteeWrapper },
          "desk-swarm": { SyntaxHighlighter: TradingDeskCommitteeWrapper },
          committee: { SyntaxHighlighter: TradingDeskCommitteeWrapper },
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
    <h1 className={cn("aui-md-h1 mt-5 mb-2.5 scroll-m-20 text-xl font-bold tracking-tight text-foreground first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h1>
  ),
  h2: ({ className, children, ...props }) => (
    <h2 className={cn("aui-md-h2 mt-5 mb-2 scroll-m-20 text-lg font-semibold tracking-tight text-foreground first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h2>
  ),
  h3: ({ className, children, ...props }) => (
    <h3 className={cn("aui-md-h3 mt-4.5 mb-1.5 scroll-m-20 text-base font-semibold text-foreground flex items-center gap-1.5 first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h3>
  ),
  h4: ({ className, children, ...props }) => (
    <h4 className={cn("aui-md-h4 mt-3.5 mb-1 scroll-m-20 text-sm font-semibold text-foreground/90 first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h4>
  ),
  h5: ({ className, children, ...props }) => (
    <h5 className={cn("aui-md-h5 mt-3 mb-1 text-sm font-medium text-foreground/80 first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h5>
  ),
  h6: ({ className, children, ...props }) => (
    <h6 className={cn("aui-md-h6 mt-3 mb-1 text-xs font-medium text-muted-foreground first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </h6>
  ),
  p: ({ className, children, ...props }) => (
    <p className={cn("aui-md-p my-2.5 leading-relaxed first:mt-0 last:mb-0", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </p>
  ),
  a: ({ className, children, ...props }) => (
    <a className={cn("aui-md-a text-primary hover:text-primary/80 font-medium underline underline-offset-3 decoration-primary/40 hover:decoration-primary transition-colors", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </a>
  ),
  blockquote: ({ className, children, ...props }) => (
    <SmartBlockquote className={className} {...props}>
      {children}
    </SmartBlockquote>
  ),
  ul: ({ className, children, ...props }) => (
    <ul className={cn("aui-md-ul marker:text-primary/70 my-2.5 ms-5 list-disc space-y-1 [&>li]:leading-relaxed", className)} {...props}>
      {children}
    </ul>
  ),
  ol: ({ className, children, ...props }) => (
    <ol className={cn("aui-md-ol marker:text-primary/80 my-2.5 ms-5 list-decimal space-y-1 [&>li]:leading-relaxed", className)} {...props}>
      {children}
    </ol>
  ),
  hr: ({ className, ...props }) => (
    <hr className={cn("aui-md-hr my-4 border-0 h-px bg-gradient-to-r from-transparent via-border/70 to-transparent", className)} {...props} />
  ),
  table: ({ className, ...props }) => (
    <div className="aui-md-table-container my-3.5 w-full overflow-x-auto rounded-xl border border-border/60 bg-card/40 backdrop-blur-xs shadow-2xs">
      <table className={cn("aui-md-table w-full border-collapse text-xs sm:text-sm", className)} {...props} />
    </div>
  ),
  th: ({ className, children, ...props }) => (
    <th className={cn("aui-md-th border-b border-border/70 bg-muted/70 px-3.5 py-2 text-start text-[11px] font-semibold tracking-wider text-muted-foreground uppercase whitespace-nowrap [[align=center]]:text-center [[align=right]]:text-right", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(sanitizeTableCellChildren(children))}
    </th>
  ),
  td: ({ className, children, ...props }) => (
    <td className={cn("aui-md-td border-b border-border/30 px-3.5 py-2 text-foreground/90 last:border-b-0 [[align=center]]:text-center [[align=right]]:text-right tabular-nums", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(sanitizeTableCellChildren(children))}
    </td>
  ),
  tr: ({ className, ...props }) => (
    <tr className={cn("aui-md-tr m-0 transition-colors even:bg-muted/15 hover:bg-muted/30", className)} {...props} />
  ),
  li: ({ className, children, ...props }) => (
    <li className={cn("aui-md-li leading-relaxed", className)} {...props}>
      {enhanceChildrenWithAnimatedEmojis(children)}
    </li>
  ),
  strong: ({ className, children, ...props }) => (
    <strong className={cn("aui-md-strong font-semibold text-foreground", className)} {...props}>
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
        "aui-md-kbd inline-flex items-center rounded-md border border-primary/25 bg-muted/80 px-1.5 py-0.5 font-mono text-[0.82em] font-semibold text-foreground tracking-tight tabular-nums shadow-2xs dark:bg-primary/10 dark:text-primary-foreground",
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
          !isCodeBlock && "aui-md-inline-code bg-muted/80 text-foreground border border-border/40 rounded-md px-1.5 py-0.5 font-mono text-[0.85em]",
          className,
        )}
        {...props}
      />
    );
  },
};
