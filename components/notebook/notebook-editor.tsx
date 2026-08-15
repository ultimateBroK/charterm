"use client";

import {
  type FC,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { motion, AnimatePresence } from "motion/react";
import {
  BoldIcon,
  ItalicIcon,
  Heading1Icon,
  Heading2Icon,
  ListIcon,
  ListTodoIcon,
  CodeIcon,
  QuoteIcon,
  TableIcon,
  SparklesIcon,
  ClockIcon,
  CopyIcon,
  CheckIcon,
  Columns2Icon,
  EyeIcon,
  PenIcon,
  Link2Icon,
  Link2OffIcon,
  LayoutTemplateIcon,
  ChevronDownIcon,
  BookOpenIcon,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { highlight } from "sugar-high";
import mermaid from "mermaid";
import { cn } from "@/lib/utils";
import { useNotebookStore, formatDateDisplay, formatDateWeekday } from "./notebook-store";
import { NOTEBOOK_TEMPLATES, type NotebookTemplate } from "./notebook-templates";

type EditorMode = "edit" | "split" | "preview";

type NotebookEditorProps = {
  date: string;
  className?: string;
};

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

/** Remark plugin to stamp line numbers onto all MDAST nodes so they carry over to HTML */
function remarkLineNumbers() {
  return (tree: any) => {
    function walk(node: any) {
      if (node && node.position && node.position.start && typeof node.position.start.line === "number") {
        node.data = node.data || {};
        node.data.hProperties = node.data.hProperties || {};
        node.data.hProperties["data-line"] = node.position.start.line;
      }
      if (node && Array.isArray(node.children)) {
        node.children.forEach(walk);
      }
    }
    walk(tree);
  };
}

/* Safe Mermaid Renderer that completely suppresses external DOM error injections */
const MermaidBlock = memo(({ code }: { code: string }) => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isDark = typeof window !== "undefined" && document.documentElement.classList.contains("dark");

  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      mermaid.initialize({
        startOnLoad: false,
        suppressErrorRendering: true,
        theme: isDark ? "dark" : "default",
        securityLevel: "loose",
        fontFamily: "inherit",
      });
    } catch {
      /* ignore */
    }

    let isMounted = true;
    const renderDiagram = async () => {
      const trimmed = code.trim();
      if (!trimmed) {
        if (isMounted) {
          setSvg("");
          setError(null);
        }
        return;
      }

      try {
        const parseResult = await mermaid.parse(trimmed, { suppressErrors: true }).catch(() => false);
        if (parseResult === false) {
          throw new Error("Syntax error");
        }

        const uniqueId = `mermaid-block-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const { svg: renderedSvg } = await mermaid.render(uniqueId, trimmed);

        if (isMounted) {
          setSvg(renderedSvg);
          setError(null);
        }
      } catch (err) {
        const dmermaid = document.getElementById("dmermaid");
        if (dmermaid) dmermaid.remove();
        document.querySelectorAll("[id^='dmermaid']").forEach((el) => el.remove());

        if (isMounted) {
          setSvg("");
          setError(isVi ? "Cú pháp Mermaid đang nhập hoặc có lỗi..." : "Mermaid syntax incomplete or invalid...");
        }
      }
    };

    renderDiagram();

    return () => {
      isMounted = false;
      const dmermaid = document.getElementById("dmermaid");
      if (dmermaid) dmermaid.remove();
      document.querySelectorAll("[id^='dmermaid']").forEach((el) => el.remove());
    };
  }, [code, isDark, isVi]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [code]);

  return (
    <div className="group relative my-4 overflow-hidden rounded-2xl border border-emerald-500/30 bg-card/80 dark:bg-card/60 shadow-xs backdrop-blur-md">
      <div className="flex items-center justify-between border-b glass-hairline bg-muted/40 px-3.5 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
          <SparklesIcon className="size-3.5" />
          Mermaid Diagram
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-md glass-chip px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
        >
          {copied ? (
            <>
              <CheckIcon className="size-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{isVi ? "Đã chép" : "Copied"}</span>
            </>
          ) : (
            <>
              <CopyIcon className="size-3" />
              <span>{isVi ? "Sao chép code" : "Copy code"}</span>
            </>
          )}
        </button>
      </div>

      <div className="p-4 overflow-x-auto flex items-center justify-center min-h-[100px]">
        {error ? (
          <div className="flex flex-col items-center gap-2 text-center py-3 w-full">
            <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold italic">{error}</span>
            <pre className="text-xs font-mono glass-inset p-3 rounded-lg text-foreground max-w-full overflow-x-auto text-left w-full select-text">
              {code}
            </pre>
          </div>
        ) : svg ? (
          <div
            ref={containerRef}
            className="mermaid-svg-container w-full flex justify-center [&_svg]:max-w-full [&_svg]:h-auto text-foreground select-text"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground animate-pulse">
            {isVi ? "Đang tải sơ đồ Mermaid..." : "Loading Mermaid diagram..."}
          </div>
        )}
      </div>
    </div>
  );
});
MermaidBlock.displayName = "MermaidBlock";

const PreBlock = memo(({ children }: any) => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [copied, setCopied] = useState(false);

  const codeElement = Array.isArray(children) ? children[0] : children;
  const rawCode = codeElement?.props?.children;
  const className = codeElement?.props?.className || "";
  const match = /language-(\w+)/.exec(className);
  const language = match ? match[1] : "";

  const codeString = useMemo(() => {
    if (typeof rawCode === "string") return rawCode.replace(/\n$/, "");
    if (Array.isArray(rawCode)) return rawCode.join("").replace(/\n$/, "");
    return String(rawCode || children || "").replace(/\n$/, "");
  }, [rawCode, children]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [codeString]);

  if (language.toLowerCase() === "mermaid") {
    return <MermaidBlock code={codeString} />;
  }

  let highlightedHtml = "";
  try {
    if (codeString && language !== "text" && language !== "txt") {
      highlightedHtml = highlight(codeString);
    }
  } catch {
    highlightedHtml = "";
  }

  const langLabel = LANG_DISPLAY[language.toLowerCase()] || language || "code";

  return (
    <div className="group relative my-3.5 overflow-hidden rounded-2xl border border-border/50 bg-muted/40 dark:bg-zinc-950/80 shadow-xs">
      <div className="flex items-center justify-between border-b glass-hairline bg-muted/70 dark:bg-zinc-900/90 px-3.5 py-1.5 text-xs text-muted-foreground">
        <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
          {langLabel}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-md glass-chip px-2 py-1 text-[11px] font-medium text-foreground/80 hover:text-foreground cursor-pointer"
        >
          {copied ? (
            <>
              <CheckIcon className="size-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{isVi ? "Đã chép" : "Copied"}</span>
            </>
          ) : (
            <>
              <CopyIcon className="size-3" />
              <span>{isVi ? "Sao chép" : "Copy"}</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground scrollbar-thin select-text">
        {highlightedHtml ? (
          <code dangerouslySetInnerHTML={{ __html: highlightedHtml }} className="font-mono text-xs" />
        ) : (
          children
        )}
      </pre>
    </div>
  );
});
PreBlock.displayName = "PreBlock";

/* Markdown components tagging every block element with exact source data-line */
const markdownComponents = {
  h1: ({ node, children, "data-line": dl, ...props }: any) => (
    <h1
      data-line={dl || node?.position?.start?.line}
      className="mb-4 mt-6 first:mt-0 border-b glass-hairline pb-2 text-xl md:text-2xl font-extrabold tracking-tight text-foreground bg-gradient-to-r from-foreground via-foreground to-emerald-500/80 bg-clip-text"
      {...props}
    >
      {children}
    </h1>
  ),
  h2: ({ node, children, "data-line": dl, ...props }: any) => (
    <h2
      data-line={dl || node?.position?.start?.line}
      className="mb-3 mt-5 first:mt-0 border-b glass-hairline pb-1.5 text-lg font-bold tracking-tight text-foreground flex items-center gap-2"
      {...props}
    >
      {children}
    </h2>
  ),
  h3: ({ node, children, "data-line": dl, ...props }: any) => (
    <h3
      data-line={dl || node?.position?.start?.line}
      className="mb-2 mt-4 first:mt-0 text-base font-bold tracking-tight text-foreground"
      {...props}
    >
      {children}
    </h3>
  ),
  h4: ({ node, children, "data-line": dl, ...props }: any) => (
    <h4
      data-line={dl || node?.position?.start?.line}
      className="mb-2 mt-3 first:mt-0 text-sm font-semibold text-foreground"
      {...props}
    >
      {children}
    </h4>
  ),
  p: ({ node, children, "data-line": dl, ...props }: any) => (
    <p
      data-line={dl || node?.position?.start?.line}
      className="mb-3 first:mt-0 text-sm leading-relaxed text-foreground/90"
      {...props}
    >
      {children}
    </p>
  ),
  ul: ({ node, children, "data-line": dl, ...props }: any) => (
    <ul
      data-line={dl || node?.position?.start?.line}
      className="mb-3 first:mt-0 list-disc space-y-1 pl-5 text-sm leading-relaxed text-foreground/90"
      {...props}
    >
      {children}
    </ul>
  ),
  ol: ({ node, children, "data-line": dl, ...props }: any) => (
    <ol
      data-line={dl || node?.position?.start?.line}
      className="mb-3 first:mt-0 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-foreground/90"
      {...props}
    >
      {children}
    </ol>
  ),
  li: ({ node, children, "data-line": dl, ...props }: any) => (
    <li data-line={dl || node?.position?.start?.line} className="leading-relaxed" {...props}>
      {children}
    </li>
  ),
  blockquote: ({ node, children, "data-line": dl, ...props }: any) => (
    <blockquote
      data-line={dl || node?.position?.start?.line}
      className="mb-3 first:mt-0 border-l-3 border-emerald-500 bg-emerald-500/5 px-3.5 py-2.5 italic text-sm text-foreground/85 rounded-r-xl shadow-xs"
      {...props}
    >
      {children}
    </blockquote>
  ),
  code: ({ className, children, ...props }: any) => (
    <code
      className={cn(
        "rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
        className,
      )}
      {...props}
    >
      {children}
    </code>
  ),
  pre: ({ node, "data-line": dl, ...props }: any) => (
    <div data-line={dl || node?.position?.start?.line} className="first:mt-0">
      <PreBlock {...props} />
    </div>
  ),
  table: ({ node, children, "data-line": dl, ...props }: any) => (
    <div
      data-line={dl || node?.position?.start?.line}
      className="mb-4 first:mt-0 overflow-hidden rounded-xl border glass-hairline shadow-xs"
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-foreground" {...props}>
          {children}
        </table>
      </div>
    </div>
  ),
  th: ({ children, ...props }: any) => (
    <th className="border-b glass-hairline bg-muted/60 px-3.5 py-2 font-bold text-xs uppercase tracking-wider text-muted-foreground" {...props}>
      {children}
    </th>
  ),
  td: ({ children, ...props }: any) => (
    <td className="border-b glass-hairline px-3.5 py-2 text-sm" {...props}>
      {children}
    </td>
  ),
  img: ({ node, src, alt, title, "data-line": dl, ...props }: any) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-line={dl || node?.position?.start?.line}
      src={src}
      alt={alt || "image"}
      title={title || alt}
      loading="lazy"
      className="inline-block max-h-56 max-w-full rounded-xl object-contain align-middle mr-3 my-2 shadow-xs transition-transform hover:scale-[1.02]"
      {...props}
    />
  ),
  a: ({ node, children, href, ...props }: any) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline text-emerald-600 dark:text-emerald-400 hover:underline underline-offset-2 font-medium transition-colors cursor-pointer"
      {...props}
    >
      {children}
    </a>
  ),
  hr: ({ node, "data-line": dl, ...props }: any) => <hr data-line={dl || node?.position?.start?.line} className="my-5 first:mt-0 border-border/40" {...props} />,
};

export const NotebookEditor: FC<NotebookEditorProps> = memo(({ date, className }) => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const entries = useNotebookStore((s) => s.entries);
  const setEntry = useNotebookStore((s) => s.setEntry);

  const entryContent = useMemo(() => entries[date]?.content ?? "", [entries, date]);

  const [localContent, setLocalContent] = useState(entryContent);
  const [debouncedContent, setDebouncedContent] = useState(entryContent);
  const [mode, setMode] = useState<EditorMode>("split");
  const [syncScroll, setSyncScroll] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showTemplatesDropdown, setShowTemplatesDropdown] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  // Bi-directional Sync Scroll Controller Refs
  const isScrollingSourceRef = useRef<"editor" | "preview" | null>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLocalContent(entryContent);
  }, [date, entryContent]);

  useEffect(() => {
    if (mode === "edit") {
      setDebouncedContent(localContent);
      return;
    }
    const t = setTimeout(() => setDebouncedContent(localContent), 80);
    return () => clearTimeout(t);
  }, [localContent, mode]);

  const handleChange = useCallback(
    (val: string) => {
      setLocalContent(val);
      setIsSaving(true);
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        setEntry(date, val);
        setIsSaving(false);
      }, 700);
    },
    [date, setEntry],
  );

  // Markdown Formatting Helper
  const insertFormatting = useCallback((prefix: string, suffix = "", defaultText = "") => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const currentText = ta.value;
    const selectedText = currentText.substring(start, end) || defaultText;

    const replacement = `${prefix}${selectedText}${suffix}`;
    const newContent = currentText.substring(0, start) + replacement + currentText.substring(end);

    handleChange(newContent);

    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + prefix.length, start + prefix.length + selectedText.length);
    }, 0);
  }, [handleChange]);

  const insertTimestamp = useCallback(() => {
    const now = new Date();
    const timeStr = `\n**[${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}]** `;
    insertFormatting(timeStr, "");
  }, [insertFormatting]);

  const handleApplyTemplate = useCallback((template: NotebookTemplate) => {
    const rawTemplate = isVi ? template.contentVi : template.contentEn;
    const formatted = rawTemplate.replace("{DATE}", formatDateDisplay(date));
    handleChange(formatted);
    setShowTemplatesDropdown(false);
  }, [date, isVi, handleChange]);

  const handleCopyAll = useCallback(() => {
    navigator.clipboard.writeText(localContent);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  }, [localContent]);

  // ── Precise AST Line-Matching Bi-Directional Synchronized Scrolling ──
  const isProgrammaticScrollRef = useRef<{ editor: boolean; preview: boolean }>({
    editor: false,
    preview: false,
  });

  const getLineMap = useCallback(() => {
    const preview = previewRef.current;
    if (!preview) return [];

    const elements = Array.from(preview.querySelectorAll<HTMLElement>("[data-line]"));
    const containerRect = preview.getBoundingClientRect();
    const currentScroll = preview.scrollTop;

    const map: { line: number; top: number; height: number }[] = [];
    const seenLines = new Set<number>();

    for (const el of elements) {
      const lineAttr = el.getAttribute("data-line");
      const line = lineAttr ? parseInt(lineAttr, 10) : 0;
      if (line > 0 && !seenLines.has(line)) {
        seenLines.add(line);
        const rect = el.getBoundingClientRect();
        // Top relative to scrollable content origin
        const top = rect.top - containerRect.top + currentScroll;
        map.push({ line, top, height: rect.height });
      }
    }

    map.sort((a, b) => a.line - b.line);
    return map;
  }, []);

  const LINE_HEIGHT = 24; // Strict font-mono line-height matching leading-[24px]
  const PADDING_TOP = 16;  // p-4 = 16px

  const handleEditorScroll = useCallback(() => {
    if (!syncScroll || mode !== "split") return;
    if (isProgrammaticScrollRef.current.editor) return;

    const textarea = textareaRef.current;
    const preview = previewRef.current;
    if (!textarea || !preview) return;

    const maxTextarea = textarea.scrollHeight - textarea.clientHeight;
    const maxPreview = preview.scrollHeight - preview.clientHeight;

    if (maxTextarea <= 0 || maxPreview <= 0) return;

    let targetScroll = 0;
    if (textarea.scrollTop <= 2) {
      targetScroll = 0;
    } else if (textarea.scrollTop >= maxTextarea - 4) {
      targetScroll = maxPreview;
    } else {
      const currentScrollTop = textarea.scrollTop;
      const targetLine = Math.max(1, (currentScrollTop / LINE_HEIGHT) + 1);

      const lineMap = getLineMap();
      if (lineMap.length > 0) {
        let prev = lineMap[0];
        let next = lineMap[lineMap.length - 1];

        if (targetLine <= prev.line) {
          const ratio = prev.line > 1 ? (targetLine - 1) / (prev.line - 1) : 0;
          targetScroll = Math.max(0, ratio * (prev.top - PADDING_TOP));
        } else if (targetLine >= next.line) {
          const lineOver = targetLine - next.line;
          targetScroll = Math.min(maxPreview, (next.top - PADDING_TOP) + lineOver * LINE_HEIGHT);
        } else {
          for (let i = 0; i < lineMap.length - 1; i++) {
            if (lineMap[i].line <= targetLine && lineMap[i + 1].line >= targetLine) {
              prev = lineMap[i];
              next = lineMap[i + 1];
              break;
            }
          }
          const lineSpan = next.line - prev.line;
          const progress = lineSpan > 0 ? (targetLine - prev.line) / lineSpan : 0;
          const topA = prev.top - PADDING_TOP;
          const topB = next.top - PADDING_TOP;
          targetScroll = Math.max(0, topA + progress * (topB - topA));
        }
      } else {
        const ratio = textarea.scrollTop / maxTextarea;
        targetScroll = ratio * maxPreview;
      }
    }

    isProgrammaticScrollRef.current.preview = true;
    preview.scrollTop = targetScroll;

    requestAnimationFrame(() => {
      isProgrammaticScrollRef.current.preview = false;
    });
  }, [syncScroll, mode, getLineMap]);

  const handlePreviewScroll = useCallback(() => {
    if (!syncScroll || mode !== "split") return;
    if (isProgrammaticScrollRef.current.preview) return;

    const textarea = textareaRef.current;
    const preview = previewRef.current;
    if (!textarea || !preview) return;

    const maxTextarea = textarea.scrollHeight - textarea.clientHeight;
    const maxPreview = preview.scrollHeight - preview.clientHeight;

    if (maxTextarea <= 0 || maxPreview <= 0) return;

    let targetScroll = 0;
    if (preview.scrollTop <= 2) {
      targetScroll = 0;
    } else if (preview.scrollTop >= maxPreview - 4) {
      targetScroll = maxTextarea;
    } else {
      const currentPreviewTop = preview.scrollTop + PADDING_TOP;
      const lineMap = getLineMap();

      if (lineMap.length > 0) {
        let prev = lineMap[0];
        let next = lineMap[lineMap.length - 1];

        if (currentPreviewTop <= prev.top) {
          const ratio = prev.top > PADDING_TOP ? (currentPreviewTop - PADDING_TOP) / (prev.top - PADDING_TOP) : 0;
          const targetLine = 1 + ratio * (prev.line - 1);
          targetScroll = Math.max(0, (targetLine - 1) * LINE_HEIGHT);
        } else if (currentPreviewTop >= next.top) {
          const overTop = currentPreviewTop - next.top;
          const targetLine = next.line + overTop / LINE_HEIGHT;
          targetScroll = Math.min(maxTextarea, (targetLine - 1) * LINE_HEIGHT);
        } else {
          for (let i = 0; i < lineMap.length - 1; i++) {
            if (lineMap[i].top <= currentPreviewTop && lineMap[i + 1].top >= currentPreviewTop) {
              prev = lineMap[i];
              next = lineMap[i + 1];
              break;
            }
          }
          const topSpan = next.top - prev.top;
          const progress = topSpan > 0 ? (currentPreviewTop - prev.top) / topSpan : 0;
          const targetLine = prev.line + progress * (next.line - prev.line);
          targetScroll = Math.max(0, (targetLine - 1) * LINE_HEIGHT);
        }
      } else {
        const ratio = preview.scrollTop / maxPreview;
        targetScroll = ratio * maxTextarea;
      }
    }

    isProgrammaticScrollRef.current.editor = true;
    textarea.scrollTop = targetScroll;

    requestAnimationFrame(() => {
      isProgrammaticScrollRef.current.editor = false;
    });
  }, [syncScroll, mode, getLineMap]);

  // Attach passive scroll listeners
  useEffect(() => {
    if (mode !== "split" || !syncScroll) return;
    const textarea = textareaRef.current;
    const preview = previewRef.current;

    if (textarea) textarea.addEventListener("scroll", handleEditorScroll, { passive: true });
    if (preview) preview.addEventListener("scroll", handlePreviewScroll, { passive: true });

    return () => {
      if (textarea) textarea.removeEventListener("scroll", handleEditorScroll);
      if (preview) preview.removeEventListener("scroll", handlePreviewScroll);
    };
  }, [mode, syncScroll, handleEditorScroll, handlePreviewScroll]);

  const wordCount = useMemo(() => {
    return localContent.trim() ? localContent.trim().split(/\s+/).length : 0;
  }, [localContent]);
  const charCount = localContent.length;
  const readTimeMin = Math.max(1, Math.ceil(wordCount / 200));

  const modeTabs = [
    { mode: "edit", icon: PenIcon, label: isVi ? "Chỉnh sửa" : "Edit" },
    { mode: "split", icon: Columns2Icon, label: isVi ? "Chia đôi" : "Split" },
    { mode: "preview", icon: EyeIcon, label: isVi ? "Xem trước" : "Preview" },
  ] as const;

  return (
    <div className={cn("glass-surface flex h-full w-full flex-col rounded-2xl md:rounded-3xl shadow-xs overflow-hidden select-none", className)}>
      {/* 1. Master Top Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b glass-hairline px-4 py-2.5 glass-nav">
        {/* Left Date & Status Info */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="glass-chip px-2 py-0.5 rounded-lg text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {formatDateWeekday(date)}
            </span>
            <h2 className="text-sm font-extrabold tracking-tight text-foreground font-mono">
              {formatDateDisplay(date)}
            </h2>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
            <span className="glass-chip px-2 py-0.5 rounded-full text-[10px]">
              {wordCount} {isVi ? "từ" : "words"}
            </span>
            <span className="glass-chip px-2 py-0.5 rounded-full text-[10px]">
              ~{readTimeMin} {isVi ? "phút đọc" : "min read"}
            </span>
          </div>

          {/* Auto-save Status Indicator */}
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <span
              className={cn(
                "size-1.5 rounded-full",
                isSaving ? "bg-amber-500 animate-ping" : "bg-emerald-500"
              )}
            />
            <span className="text-[10px] hidden md:inline">
              {isSaving ? (isVi ? "Đang lưu..." : "Saving...") : (isVi ? "Đã lưu" : "Saved")}
            </span>
          </div>
        </div>

        {/* Center/Right Toolbar Action Buttons */}
        <div className="flex items-center gap-1.5">
          {/* Template Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowTemplatesDropdown(!showTemplatesDropdown)}
              className="glass-chip flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-foreground hover:glass-accent-ring transition-all cursor-pointer shadow-2xs"
              title={isVi ? "Chèn mẫu ghi chú dựng sẵn" : "Insert Template"}
            >
              <LayoutTemplateIcon className="size-3.5 text-emerald-500" />
              <span className="text-[11px] font-bold hidden sm:inline">{isVi ? "Mẫu Sẵn" : "Templates"}</span>
              <ChevronDownIcon className="size-3 text-muted-foreground" />
            </button>

            {showTemplatesDropdown && (
              <div className="glass-elevated absolute right-0 top-full mt-1.5 z-50 w-72 rounded-2xl p-2 shadow-2xl space-y-1 animate-in fade-in zoom-in-95">
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b glass-hairline mb-1">
                  {isVi ? "Chọn mẫu ghi chú chuyên nghiệp" : "Select Starter Template"}
                </div>
                {NOTEBOOK_TEMPLATES.map((tmpl) => (
                  <button
                    key={tmpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tmpl)}
                    className="w-full text-left p-2 rounded-xl hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 transition-all group cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                        {isVi ? tmpl.nameVi : tmpl.nameEn}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">
                      {isVi ? tmpl.descVi : tmpl.descEn}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Copy Markdown */}
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={!localContent.trim()}
            className="glass-chip flex size-7.5 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-30"
            title={isVi ? "Sao chép toàn bộ Markdown" : "Copy full markdown"}
          >
            {copiedAll ? <CheckIcon className="size-3.5 text-emerald-500" /> : <CopyIcon className="size-3.5" />}
          </button>

          {/* Mode Switcher Pill */}
          <div className="glass-chip relative flex items-center rounded-xl p-0.5 shadow-inner">
            {modeTabs.map(({ mode: m, icon: Icon, label }) => {
              const isActive = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  title={label}
                  className={cn(
                    "relative z-10 flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    isActive
                      ? "text-emerald-600 dark:text-emerald-400 font-bold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="notebook-mode-pill"
                      className="absolute inset-0 rounded-lg bg-emerald-500/15 border border-emerald-500/30 shadow-xs z-[-1]"
                      transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    />
                  )}
                  <Icon className="size-3.5" />
                  <span className="hidden md:inline text-[11px]">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Fast Markdown Formatting Ribbon (Active in Edit/Split) */}
      {(mode === "edit" || mode === "split") && (
        <div className="flex shrink-0 items-center justify-between gap-1 border-b glass-hairline px-4 py-1.5 bg-card/10 text-xs overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => insertFormatting("**", "**", "in đậm")}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title={isVi ? "In đậm (Ctrl+B)" : "Bold (Ctrl+B)"}
            >
              <BoldIcon className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertFormatting("*", "*", "in nghiêng")}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title={isVi ? "In nghiêng (Ctrl+I)" : "Italic (Ctrl+I)"}
            >
              <ItalicIcon className="size-3.5" />
            </button>

            <div className="h-4 w-px bg-border/40 mx-1" />

            <button
              type="button"
              onClick={() => insertFormatting("# ", "", "Tiêu đề 1")}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title="Heading 1 (#)"
            >
              <Heading1Icon className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertFormatting("## ", "", "Tiêu đề 2")}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title="Heading 2 (##)"
            >
              <Heading2Icon className="size-3.5" />
            </button>

            <div className="h-4 w-px bg-border/40 mx-1" />

            <button
              type="button"
              onClick={() => insertFormatting("- [ ] ", "", "Nhiệm vụ cần làm")}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title={isVi ? "Danh sách checklist" : "Checklist (- [ ])"}
            >
              <ListTodoIcon className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertFormatting("- ", "", "Mục danh sách")}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title={isVi ? "Gạch đầu dòng" : "Bullet list (-)"}
            >
              <ListIcon className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertFormatting("> ", "", "Trích dẫn")}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title={isVi ? "Trích dẫn" : "Quote (>)"}
            >
              <QuoteIcon className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertFormatting("```ts\n", "\n```", "// Code")}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title={isVi ? "Khối mã nguồn" : "Code block (```)"}
            >
              <CodeIcon className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertFormatting("```mermaid\ngraph TD;\n  A[Start] --> B(Setup);\n```\n", "")}
              className="glass-chip px-1.5 h-7 flex items-center gap-1 rounded-lg text-[10px] font-bold text-muted-foreground hover:text-foreground cursor-pointer"
              title={isVi ? "Sơ đồ Mermaid" : "Mermaid Diagram"}
            >
              <SparklesIcon className="size-3 text-emerald-500" />
              <span>Mermaid</span>
            </button>

            <button
              type="button"
              onClick={insertTimestamp}
              className="glass-chip size-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              title={isVi ? "Chèn mốc giờ hiện tại" : "Insert timestamp"}
            >
              <ClockIcon className="size-3.5 text-sky-500" />
            </button>
          </div>

          {mode === "split" && (
            <button
              type="button"
              onClick={() => setSyncScroll(!syncScroll)}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer shrink-0",
                syncScroll
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                  : "glass-chip text-muted-foreground hover:text-foreground"
              )}
              title={isVi ? "Bật/Tắt cuộn đồng bộ" : "Toggle Sync Scroll"}
            >
              {syncScroll ? <Link2Icon className="size-3" /> : <Link2OffIcon className="size-3" />}
              <span className="text-[10px] hidden sm:inline">{syncScroll ? (isVi ? "Cuộn đồng bộ" : "Synced") : (isVi ? "Cuộn riêng" : "Free")}</span>
            </button>
          )}
        </div>
      )}

      {/* 3. Main Workspace Canvas */}
      <div className="flex-1 overflow-hidden p-3 bg-card/5">
        <AnimatePresence mode="wait">
          {/* EMPTY CONTENT ONBOARDING */}
          {!localContent.trim() ? (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="glass-inset h-full w-full rounded-2xl flex flex-col items-center justify-center p-6 text-center overflow-y-auto"
            >
              <div className="max-w-xl mx-auto space-y-5">
                <div className="glass-chip mx-auto flex size-14 items-center justify-center rounded-3xl text-emerald-500 shadow-md">
                  <BookOpenIcon className="size-7" />
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-lg font-extrabold text-foreground tracking-tight">
                    {isVi ? "Bắt đầu Nhật Ký Ngày " + formatDateDisplay(date) : "Start Journaling for " + formatDateDisplay(date)}
                  </h3>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                    {isVi
                      ? "Chọn một mẫu cấu trúc sẵn bên dưới để khởi tạo nhanh kế hoạch giao dịch hoặc bắt đầu viết tự do."
                      : "Choose a quick starter blueprint below to log your trading setups, market outlook, or write freely."}
                  </p>
                </div>

                {/* 3 Starter Blueprint Action Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left pt-2">
                  {NOTEBOOK_TEMPLATES.map((tmpl) => (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tmpl)}
                      className="glass-surface p-3.5 rounded-2xl flex flex-col justify-between space-y-2 hover:glass-accent-ring transition-all group cursor-pointer shadow-xs text-left"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                            {isVi ? tmpl.nameVi : tmpl.nameEn}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-tight line-clamp-2">
                          {isVi ? tmpl.descVi : tmpl.descEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        <span>{isVi ? "Sử dụng mẫu →" : "Use template →"}</span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Or Freeform writing button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleChange(`# 📝 Ghi chú ngày ${formatDateDisplay(date)}\n\n`)}
                    className="text-xs text-muted-foreground hover:text-foreground font-semibold underline underline-offset-4 cursor-pointer"
                  >
                    {isVi ? "Hoặc bắt đầu với trang trắng trống →" : "Or start with a blank page →"}
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <>
              {/* EDIT MODE ONLY */}
              {mode === "edit" && (
                <motion.div
                  key="edit-mode"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="glass-inset flex h-full w-full flex-col overflow-hidden rounded-2xl shadow-inner"
                >
                  <textarea
                    ref={textareaRef}
                    value={localContent}
                    onChange={(e) => handleChange(e.target.value)}
                    placeholder={isVi ? "Bắt đầu viết nội dung..." : "Start writing..."}
                    className="h-full w-full resize-none bg-transparent p-4 font-mono text-xs leading-[24px] text-foreground outline-none placeholder:text-muted-foreground/40 scrollbar-thin select-text"
                    spellCheck={false}
                  />
                </motion.div>
              )}

              {/* SPLIT MODE (Editor Left + Preview Right with Precise Line-Based Sync Scroll) */}
              {mode === "split" && (
                <motion.div
                  key="split-mode"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="glass-inset grid h-full w-full grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x glass-hairline overflow-hidden rounded-2xl shadow-inner"
                >
                  {/* Left Editor */}
                  <div className="flex flex-col overflow-hidden bg-background/30">
                    <div className="flex shrink-0 items-center justify-between border-b glass-hairline px-4 py-2 glass-nav">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <PenIcon className="size-3 text-emerald-500" />
                        {isVi ? "Trình Soạn Thảo (Markdown)" : "Editor (Markdown)"}
                      </span>
                    </div>
                    <textarea
                      ref={textareaRef}
                      value={localContent}
                      onChange={(e) => handleChange(e.target.value)}
                      placeholder={isVi ? "Bắt đầu viết nội dung..." : "Start writing..."}
                      className="h-full w-full resize-none bg-transparent p-4 font-mono text-xs leading-[24px] text-foreground outline-none placeholder:text-muted-foreground/40 scrollbar-thin select-text"
                      spellCheck={false}
                    />
                  </div>

                  {/* Right Live Preview */}
                  <div className="flex flex-col overflow-hidden bg-card/10 relative">
                    <div className="flex shrink-0 items-center justify-between border-b glass-hairline px-4 py-2 glass-nav">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <EyeIcon className="size-3 text-emerald-500" />
                        {isVi ? "Xem Trước Trực Tiếp (Live Preview)" : "Live Preview"}
                      </span>
                    </div>
                    <div
                      ref={previewRef}
                      className="flex-1 overflow-y-auto p-4 md:p-6 scrollbar-thin [&>:first-child]:mt-0 [&>div:first-child]:mt-0 select-text relative"
                    >
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkLineNumbers]}
                        rehypePlugins={[rehypeRaw]}
                        components={markdownComponents}
                      >
                        {debouncedContent}
                      </ReactMarkdown>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* PREVIEW MODE ONLY */}
              {mode === "preview" && (
                <motion.div
                  key="preview-mode"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="glass-inset flex h-full w-full flex-col overflow-y-auto rounded-2xl p-6 md:p-10 scrollbar-thin shadow-inner [&>:first-child]:mt-0 select-text"
                >
                  <div className="mx-auto w-full max-w-4xl [&>:first-child]:mt-0">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm, remarkLineNumbers]}
                      rehypePlugins={[rehypeRaw]}
                      components={markdownComponents}
                    >
                      {debouncedContent}
                    </ReactMarkdown>
                  </div>
                </motion.div>
              )}
            </>
          )}
        </AnimatePresence>
      </div>

      {/* 4. Bottom Status & Progress Footer */}
      <div className="flex shrink-0 items-center justify-between border-t glass-hairline px-4 py-2 glass-nav text-[11px] text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="font-mono">{charCount} {isVi ? "ký tự" : "characters"}</span>
          <span>·</span>
          <span className="font-mono">{wordCount} {isVi ? "từ" : "words"}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] hidden sm:inline">
            {isVi ? "Mẹo: Bấm 'Mẫu Sẵn' để chèn nhanh kế hoạch giao dịch chuẩn SMC" : "Tip: Use 'Templates' to insert SMC plans"}
          </span>
        </div>
      </div>
    </div>
  );
});

NotebookEditor.displayName = "NotebookEditor";
