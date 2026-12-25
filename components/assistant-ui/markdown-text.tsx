"use client";

import { AnalysisTable } from "./analysis-widget";
import { AuiProvider, useAui } from "@assistant-ui/react";
import {
  type CodeHeaderProps,
  type StreamdownTextComponents,
  type SyntaxHighlighterProps,
  StreamdownTextPrimitive,
  escapeCurrencyDollars,
  useIsStreamdownCodeBlock,
} from "@assistant-ui/react-streamdown";
import type { Components } from "streamdown";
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
  import("@/components/assistant-ui/flow-mermaid-diagram").then((m) => ({ default: m.FlowMermaidDiagram }))
);
const LazyInlineCandleChart = lazy(() =>
  import("@/components/assistant-ui/inline-candle-chart").then((m) => ({ default: m.InlineCandleChart }))
);
const LazyTradePlanWidget = lazy(() =>
  import("@/components/assistant-ui/trade-plan-widget").then((m) => ({ default: m.TradePlanWidget }))
);
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type TableAlign,
} from "@/components/panelui/table";

const MermaidDiagramWrapper: FC<SyntaxHighlighterProps> = (props) => (
  <Suspense
    fallback={
      <div className="h-32 rounded border border-border/40 bg-muted/20 motion-safe:animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        Đang tải sơ đồ...
      </div>
    }
  >
    <LazyMermaidDiagram {...props} />
  </Suspense>
);

const InlineCandleChartWrapper: FC<SyntaxHighlighterProps> = (props) => (
  <Suspense
    fallback={
      <div className="my-2 h-[260px] rounded-xl border border-border/50 bg-muted/20 motion-safe:animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        Đang tải biểu đồ...
      </div>
    }
  >
    <LazyInlineCandleChart {...props} />
  </Suspense>
);

const TradePlanWidgetWrapper: FC<SyntaxHighlighterProps> = (props) => (
  <Suspense
    fallback={
      <div className="my-3 h-40 rounded-xl border border-border bg-card motion-safe:animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        Đang tải kế hoạch giao dịch...
      </div>
    }
  >
    <LazyTradePlanWidget {...props} />
  </Suspense>
);
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { sanitizeTableCellChildren } from "@/lib/markdown-sanitizer";
import { cn } from "@/lib/utils";

import { highlight } from "sugar-high";

// SyntaxHighlighter using sugar-high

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

// Language display map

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

// MarkdownBlockRenderer for embedded blocks (lazy-loads Streamdown static renderer on demand)

const LazyMarkdownEmbeddedBlock = lazy(() =>
  import("@/components/assistant-ui/markdown-embedded-block").then((m) => ({
    default: m.MarkdownEmbeddedBlock,
  })),
);

const MarkdownBlockRenderer: FC<SyntaxHighlighterProps> = ({ code }) => {
  return (
    <Suspense fallback={<pre className="aui-md-pre text-xs">{code}</pre>}>
      <LazyMarkdownEmbeddedBlock code={code} components={defaultComponents} />
    </Suspense>
  );
};

// CodeHeader component

const CodeHeader: FC<CodeHeaderProps> = ({ language, code }) => {
  const { isCopied, copyToClipboard } = useCopyToClipboard();
  const label = resolveLanguageLabel(language);

  // Hide the header bar entirely for mermaid, chart, trade-plan & markdown blocks
  if (
    language === "mermaid" ||
    language === "chart" ||
    language === "pricechart" ||
    language === "trade-plan" ||
    language === "tradeplan" ||
    language === "markdown" ||
    language === "md"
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

// Clipboard copy hook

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

// Alert and callout helpers

export type AlertType = "note" | "tip" | "important" | "warning" | "caution";

export const ALERT_CONFIG: Record<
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
    borderCls: "border-0 border-s-2 border-info/60",
    bgCls: "bg-info/[0.06] dark:bg-info/[0.08]",
    textCls: "text-info",
    badgeCls: "bg-info/15 text-info",
  },
  tip: {
    icon: LightbulbIcon,
    title: "TIP",
    borderCls: "border-0 border-s-2 border-bull/60",
    bgCls: "bg-bull/[0.06] dark:bg-bull/[0.08]",
    textCls: "text-bull",
    badgeCls: "bg-bull/15 text-bull",
  },
  important: {
    icon: AlertCircleIcon,
    title: "IMPORTANT",
    borderCls: "border-0 border-s-2 border-primary/60",
    bgCls: "bg-primary/[0.06] dark:bg-primary/[0.08]",
    textCls: "text-primary",
    badgeCls: "bg-primary/15 text-primary",
  },
  warning: {
    icon: AlertTriangleIcon,
    title: "WARNING",
    borderCls: "border-0 border-s-2 border-warn/65",
    bgCls: "bg-warn/[0.06] dark:bg-warn/[0.08]",
    textCls: "text-warn",
    badgeCls: "bg-warn/15 text-warn",
  },
  caution: {
    icon: ShieldAlertIcon,
    title: "CAUTION",
    borderCls: "border-0 border-s-2 border-bear/65",
    bgCls: "bg-bear/[0.06] dark:bg-bear/[0.08]",
    textCls: "text-bear",
    badgeCls: "bg-bear/15 text-bear",
  },
};

export function extractAlert(children: React.ReactNode): {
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

// SmartBlockquote component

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
          "aui-md-alert my-3.5 rounded-e-lg rounded-s-none px-4 py-3 transition-colors",
          config.borderCls,
          config.bgCls,
          className,
        )}
      >
        <div className="flex items-center gap-2 font-semibold text-xs mb-1.5 select-none">
          <Icon className={cn("size-3.5 shrink-0", config.textCls)} />
          <span
            className={cn(
              "px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold uppercase tracking-[0.1em]",
              config.badgeCls,
            )}
          >
            {config.title}
          </span>
        </div>
        <div className="text-xs sm:text-sm leading-[1.7] text-[var(--md-ink,var(--foreground))] [&>p]:my-1 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0">
          {content}
        </div>
      </div>
    );
  }

  // Regular blockquote rendered as a calm left-border editorial note
  return (
    <blockquote
      className={cn(
        "aui-md-blockquote my-3.5 rounded-e-lg border-s-2 border-foreground/25 dark:border-primary/45 bg-muted/20 dark:bg-card/45 px-4 py-2.5 text-[var(--md-ink,var(--foreground))] italic text-xs sm:text-sm leading-[1.7]",
        className,
      )}
    >
      {children}
    </blockquote>
  );
};

// MarkdownText implementation

const STREAMDOWN_COMPONENTS_BY_LANGUAGE = {
  mermaid: { SyntaxHighlighter: MermaidDiagramWrapper },
  chart: { SyntaxHighlighter: InlineCandleChartWrapper },
  pricechart: { SyntaxHighlighter: InlineCandleChartWrapper },
  "trade-plan": { SyntaxHighlighter: TradePlanWidgetWrapper },
  tradeplan: { SyntaxHighlighter: TradePlanWidgetWrapper },
  markdown: { SyntaxHighlighter: MarkdownBlockRenderer },
  md: { SyntaxHighlighter: MarkdownBlockRenderer },
};

let cachedStreamdownComponents: StreamdownTextComponents | null = null;
function getStreamdownComponents(): StreamdownTextComponents {
  if (!cachedStreamdownComponents) {
    cachedStreamdownComponents = {
      ...defaultComponents,
      SyntaxHighlighter: CustomSyntaxHighlighter,
      CodeHeader,
    } as StreamdownTextComponents;
  }
  return cachedStreamdownComponents;
}

const MarkdownTextImpl = () => {
  const aui = useAui();
  return (
    <AuiProvider value={aui}>
      <StreamdownTextPrimitive
        containerClassName="aui-md"
        preprocess={escapeCurrencyDollars}
        components={getStreamdownComponents()}
        componentsByLanguage={STREAMDOWN_COMPONENTS_BY_LANGUAGE}
        controls={false}
        caret="block"
        defer
      />
    </AuiProvider>
  );
};

export const MarkdownText = memo(MarkdownTextImpl);

// Markdown component mappings

export const defaultComponents: Components = {
  h1: ({ className, children, ...props }) => (
    <h1 className={cn("aui-md-h1 text-xl @[560px]/chat:text-2xl font-semibold tracking-[-0.02em] text-foreground mt-6 mb-2.5 pb-2 border-b border-border-subtle scroll-m-20 text-balance first:mt-0 last:mb-0", className)} {...props}>
      {children}
    </h1>
  ),
  h2: ({ className, children, ...props }) => (
    <h2 className={cn("aui-md-h2 text-lg @[560px]/chat:text-xl font-semibold tracking-[-0.018em] text-foreground mt-5 mb-2 scroll-m-20 text-balance first:mt-0 last:mb-0", className)} {...props}>
      {children}
    </h2>
  ),
  h3: ({ className, children, ...props }) => (
    <h3 className={cn("aui-md-h3 text-base font-semibold tracking-[-0.012em] text-foreground mt-4.5 mb-1.5 scroll-m-20 text-balance first:mt-0 last:mb-0", className)} {...props}>
      {children}
    </h3>
  ),
  h4: ({ className, children, ...props }) => (
    <h4 className={cn("aui-md-h4 text-sm font-semibold text-foreground/90 mt-3.5 mb-1.5 scroll-m-20 first:mt-0 last:mb-0", className)} {...props}>
      {children}
    </h4>
  ),
  h5: ({ className, children, ...props }) => (
    <h5 className={cn("aui-md-h5 text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-3 mb-1 first:mt-0 last:mb-0", className)} {...props}>
      {children}
    </h5>
  ),
  h6: ({ className, children, ...props }) => (
    <h6 className={cn("aui-md-h6 text-xs font-medium text-muted-foreground/80 mt-2.5 mb-1 first:mt-0 last:mb-0", className)} {...props}>
      {children}
    </h6>
  ),
  p: ({ className, children, ...props }) => (
    <p className={cn("aui-md-p my-3 max-w-[72ch] leading-[1.72] text-[var(--md-ink,var(--foreground))] text-pretty first:mt-0 last:mb-0", className)} {...props}>
      {children}
    </p>
  ),
  a: ({ className, children, href, ...props }) => {
    const isExternal = href && (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("//"));
    return (
      <a
        href={href}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        className={cn(
          "aui-md-a text-primary hover:text-primary/80 font-medium underline underline-offset-3 decoration-primary/40 hover:decoration-primary transition-colors cursor-pointer",
          className,
        )}
        {...props}
      >
        {children}
      </a>
    );
  },
  blockquote: ({ className, children, ...props }) => (
    <SmartBlockquote className={className} {...props}>
      {children}
    </SmartBlockquote>
  ),
  ul: ({ className, children, ...props }) => (
    <ul className={cn("aui-md-ul marker:text-muted-foreground/75 my-2.5 ms-5 list-disc space-y-1.5 [&>li]:leading-[1.7] [&_ul]:my-1 [&_ol]:my-1 [&_ul]:ms-4 [&_ol]:ms-4", className)} {...props}>
      {children}
    </ul>
  ),
  ol: ({ className, children, ...props }) => (
    <ol className={cn("aui-md-ol marker:text-muted-foreground/85 my-2.5 ms-5 list-decimal space-y-1.5 [&>li]:leading-[1.7] [&_ul]:my-1 [&_ol]:my-1 [&_ul]:ms-4 [&_ol]:ms-4", className)} {...props}>
      {children}
    </ol>
  ),
  hr: ({ className, ...props }) => (
    <hr className={cn("aui-md-hr my-4 border-0 h-px bg-border/70", className)} {...props} />
  ),
  table: ({ node, className, ...props }) => (
    <AnalysisTable node={node}>
      <Table
        density="compact"
        framed
        striped
        containerProps={{ tabIndex: 0 }}
        containerClassName="aui-md-table-container my-4 max-w-full rounded-lg border border-border bg-card focus-visible:outline-2 focus-visible:outline-primary"
        className={cn("aui-md-table text-xs @[560px]/chat:text-sm [&_tr>*:first-child]:sticky [&_tr>*:first-child]:left-0 [&_tr>*:first-child]:z-10 [&_tr>*:first-child]:bg-card [&_tr>*:first-child]:border-r [&_tr>*:first-child]:border-border", className)}
        {...props}
      />
    </AnalysisTable>
  ),
  thead: ({ className, ...props }) => (
    <TableHeader className={cn("bg-muted/70 dark:bg-muted/30", className)} {...props} />
  ),
  tbody: ({ className, ...props }) => (
    <TableBody className={className} {...props} />
  ),
  th: ({ className, children, align: rawAlign, ...props }) => {
    const align: TableAlign =
      rawAlign === "center" ? "center" : rawAlign === "right" ? "end" : "start";
    const alignClass =
      rawAlign === "center" ? "text-center" :
      rawAlign === "right" ? "text-right" :
      rawAlign === "left" ? "text-left" : "text-start";
    return (
      <TableHead
        align={align}
        className={cn(
          "aui-md-th min-w-[5rem] max-w-[36cqw] px-2 py-2 @[560px]/chat:px-3 text-xs font-medium normal-case tracking-normal text-muted-foreground whitespace-normal [overflow-wrap:break-word]",
          alignClass,
          className,
        )}
        {...props}
      >
        {sanitizeTableCellChildren(children)}
      </TableHead>
    );
  },
  td: ({ className, children, align: rawAlign, ...props }) => {
    const align: TableAlign =
      rawAlign === "center" ? "center" : rawAlign === "right" ? "end" : "start";
    const alignClass =
      rawAlign === "center" ? "text-center" :
      rawAlign === "right" ? "text-right" :
      rawAlign === "left" ? "text-left" : "";
    return (
      <TableCell
        align={align}
        className={cn(
          "aui-md-td max-w-[36cqw] px-2 py-2 @[560px]/chat:px-3 whitespace-normal [overflow-wrap:break-word] text-foreground tabular-nums",
          alignClass,
          className,
        )}
        {...props}
      >
        {sanitizeTableCellChildren(children)}
      </TableCell>
    );
  },
  tr: ({ className, ...props }) => (
    <TableRow
      className={cn(
        "aui-md-tr m-0 hover:bg-muted/35 dark:hover:bg-muted/20",
        className,
      )}
      {...props}
    />
  ),
  li: ({ className, children, ...props }) => (
    <li
      className={cn(
        "aui-md-li leading-[1.7] [&:has(input[type=checkbox])]:list-none [&:has(input[type=checkbox])]:-ms-5",
        className,
      )}
      {...props}
    >
      {children}
    </li>
  ),
  input: ({ className, type, ...props }) => {
    if (type === "checkbox") {
      return (
        <input
          type="checkbox"
          className={cn("me-2 align-middle accent-primary size-3.5 rounded cursor-pointer", className)}
          disabled
          {...props}
        />
      );
    }
    return <input type={type} className={className} {...props} />;
  },
  strong: ({ className, children, ...props }) => (
    <strong className={cn("aui-md-strong font-semibold text-foreground", className)} {...props}>
      {children}
    </strong>
  ),
  sub: ({ className, ...props }) => (
    <sub className={cn("aui-md-sub text-xs text-muted-foreground", className)} {...props} />
  ),
  small: ({ className, children, ...props }) => (
    <small className={cn("aui-md-small text-xs text-muted-foreground font-normal", className)} {...props}>
      {children}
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
        "aui-md-summary -m-3 cursor-pointer bg-muted/40 px-3 py-2 font-medium text-foreground hover:bg-muted/70 select-none [details[open]_&]:mb-2.5 [details[open]_&]:border-b [details[open]_&]:border-border/40",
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
        "aui-md-pre rounded-xl border border-border/50 bg-muted/30 dark:bg-black/60 overflow-x-auto p-3.5 text-[13px] font-mono font-medium shadow-2xs my-3 leading-relaxed",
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
          !isCodeBlock && "aui-md-inline-code bg-muted/75 dark:bg-foreground/[0.07] text-foreground/95 border border-border-subtle rounded-md px-1.5 py-0.5 font-mono text-[0.85em] font-medium",
          className,
        )}
        {...props}
      />
    );
  },
};
export { SmartBlockquote, escapeCurrencyDollars };
