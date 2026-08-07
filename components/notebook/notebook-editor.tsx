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
import { motion, AnimatePresence } from "motion/react";
import {
  CheckIcon,
  Columns2Icon,
  CopyIcon,
  EyeIcon,
  PenIcon,
  SparklesIcon,
} from "lucide-react";
import { highlight } from "sugar-high";
import mermaid from "mermaid";
import { cn } from "@/lib/utils";
import { useNotebookStore, formatDateDisplay } from "./notebook-store";

import { useTheme } from "next-themes";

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

let mermaidInitialized = false;

const MermaidBlock = memo(({ code }: { code: string }) => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme ? resolvedTheme === "dark" : true;

  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(`mermaid-${Math.random().toString(36).slice(2, 9)}`);

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: isDark ? "dark" : "default",
      securityLevel: "loose",
      fontFamily: "inherit",
    });
    mermaidInitialized = true;

    let isMounted = true;
    const renderDiagram = async () => {
      if (!code.trim()) return;
      try {
        setError(null);
        const { svg: renderedSvg } = await mermaid.render(idRef.current, code.trim());
        if (isMounted) {
          setSvg(renderedSvg);
        }
      } catch (err) {
        if (isMounted) {
          setError("Cú pháp Mermaid chưa hoàn chỉnh hoặc đang chỉnh sửa...");
        }
      }
    };

    renderDiagram();

    return () => {
      isMounted = false;
    };
  }, [code, isDark]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [code]);

  return (
    <div className="group relative my-5 overflow-hidden rounded-2xl border border-emerald-500/30 bg-card/80 dark:bg-card/60 shadow-sm backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-border/30 bg-muted/40 px-4 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
          <SparklesIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
          Mermaid Diagram
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-md bg-muted/60 px-2 py-1 text-[11px] font-medium text-muted-foreground transition-all hover:bg-muted hover:text-foreground"
        >
          {copied ? (
            <>
              <CheckIcon className="size-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Đã chép</span>
            </>
          ) : (
            <>
              <CopyIcon className="size-3" />
              <span>Sao chép code</span>
            </>
          )}
        </button>
      </div>

      <div className="p-4 overflow-x-auto flex items-center justify-center min-h-[120px]">
        {error ? (
          <div className="flex flex-col items-center gap-2 text-center py-4 w-full">
            <span className="text-xs text-amber-600 dark:text-amber-500/90 italic">{error}</span>
            <pre className="text-xs font-mono bg-muted/60 dark:bg-zinc-950 p-3 rounded-lg text-foreground dark:text-zinc-300 max-w-full overflow-x-auto text-left w-full border border-border/40">
              {code}
            </pre>
          </div>
        ) : svg ? (
          <div
            ref={containerRef}
            className="mermaid-svg-container w-full flex justify-center [&_svg]:max-w-full [&_svg]:h-auto text-foreground"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground animate-pulse">
            Đang tải sơ đồ Mermaid...
          </div>
        )}
      </div>
    </div>
  );
});
MermaidBlock.displayName = "MermaidBlock";

const PreBlock = memo(({ children }: any) => {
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
    <div className="group relative my-4 overflow-hidden rounded-2xl border border-border/60 bg-muted/40 dark:bg-zinc-950/90 shadow-sm">
      <div className="flex items-center justify-between border-b border-border/40 bg-muted/70 dark:bg-zinc-900/90 px-3.5 py-1.5 text-xs text-muted-foreground dark:text-zinc-400">
        <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
          {langLabel}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-md bg-muted/60 dark:bg-zinc-800/60 px-2 py-1 text-[11px] font-medium text-foreground/80 dark:text-zinc-300 transition-all hover:bg-muted dark:hover:bg-zinc-700 hover:text-foreground dark:hover:text-white"
        >
          {copied ? (
            <>
              <CheckIcon className="size-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Đã chép</span>
            </>
          ) : (
            <>
              <CopyIcon className="size-3" />
              <span>Sao chép</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground dark:text-zinc-100 scrollbar-thin">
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

const markdownComponents = {
  h1: ({ children }: any) => (
    <h1 className="mb-4 mt-6 border-b border-border/40 pb-2 text-2xl font-extrabold tracking-tight text-foreground bg-gradient-to-r from-foreground via-foreground to-emerald-500/80 bg-clip-text">
      {children}
    </h1>
  ),
  h2: ({ children }: any) => (
    <h2 className="mb-3 mt-5 border-b border-border/30 pb-1.5 text-xl font-bold tracking-tight text-foreground">
      {children}
    </h2>
  ),
  h3: ({ children }: any) => (
    <h3 className="mb-2 mt-4 text-lg font-semibold tracking-tight text-foreground">
      {children}
    </h3>
  ),
  h4: ({ children }: any) => (
    <h4 className="mb-2 mt-3 text-base font-semibold text-foreground">
      {children}
    </h4>
  ),
  p: ({ children }: any) => (
    <p className="mb-3 text-sm leading-relaxed text-foreground/90">
      {children}
    </p>
  ),
  ul: ({ children }: any) => (
    <ul className="mb-3 list-disc space-y-1 pl-6 text-sm leading-relaxed text-foreground/90">
      {children}
    </ul>
  ),
  ol: ({ children }: any) => (
    <ol className="mb-3 list-decimal space-y-1 pl-6 text-sm leading-relaxed text-foreground/90">
      {children}
    </ol>
  ),
  li: ({ children }: any) => (
    <li className="leading-relaxed">
      {children}
    </li>
  ),
  blockquote: ({ children }: any) => (
    <blockquote className="mb-3 border-l-4 border-emerald-500 bg-emerald-500/5 px-4 py-3 italic text-sm text-foreground/85 rounded-r-xl shadow-xs">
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
  pre: PreBlock,
  img: ({ src, alt, ...props }: any) => {
    if (!src) return null;
    return (
      <img
        src={src}
        alt={alt || ""}
        className="my-4 max-w-full rounded-2xl border border-border/40 shadow-sm"
        {...props}
      />
    );
  },
  a: ({ href, children }: any) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-emerald-600 underline underline-offset-4 hover:text-emerald-500 dark:text-emerald-400 transition-colors"
    >
      {children}
    </a>
  ),
  table: ({ children }: any) => (
    <div className="mb-4 overflow-hidden rounded-xl border border-border/50 shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-foreground">
          {children}
        </table>
      </div>
    </div>
  ),
  th: ({ children }: any) => (
    <th className="border-b border-border/40 bg-muted/70 px-4 py-2.5 font-bold text-xs uppercase tracking-wider text-muted-foreground">
      {children}
    </th>
  ),
  td: ({ children }: any) => (
    <td className="border-b border-border/20 px-4 py-2.5 text-sm">
      {children}
    </td>
  ),
  hr: () => <hr className="my-6 border-border/40" />,
};

export const NotebookEditor: FC<NotebookEditorProps> = memo(({ date, className }) => {
  const entries = useNotebookStore((s) => s.entries);
  const setEntry = useNotebookStore((s) => s.setEntry);

  const entryContent = useMemo(() => entries[date]?.content ?? "", [entries, date]);

  const [localContent, setLocalContent] = useState(entryContent);
  const [mode, setMode] = useState<EditorMode>("split");
  const [isSaving, setIsSaving] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const isSyncingRef = useRef(false);

  useEffect(() => {
    setLocalContent(entryContent);
  }, [date, entryContent]);

  const handleChange = useCallback(
    (val: string) => {
      setLocalContent(val);
      setIsSaving(true);
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        setEntry(date, val);
        setIsSaving(false);
      }, 800);
    },
    [date, setEntry],
  );

  useEffect(() => {
    return () => clearTimeout(debounceRef.current);
  }, []);

  const handleTextareaScroll = useCallback(() => {
    if (isSyncingRef.current || mode !== "split") return;
    const textarea = textareaRef.current;
    const preview = previewRef.current;
    if (!textarea || !preview) return;

    isSyncingRef.current = true;
    const textareaMax = textarea.scrollHeight - textarea.clientHeight;
    const previewMax = preview.scrollHeight - preview.clientHeight;

    if (textareaMax > 0 && previewMax > 0) {
      const percentage = textarea.scrollTop / textareaMax;
      preview.scrollTop = percentage * previewMax;
    }

    requestAnimationFrame(() => {
      isSyncingRef.current = false;
    });
  }, [mode]);

  const handlePreviewScroll = useCallback(() => {
    if (isSyncingRef.current || mode !== "split") return;
    const textarea = textareaRef.current;
    const preview = previewRef.current;
    if (!textarea || !preview) return;

    isSyncingRef.current = true;
    const textareaMax = textarea.scrollHeight - textarea.clientHeight;
    const previewMax = preview.scrollHeight - preview.clientHeight;

    if (textareaMax > 0 && previewMax > 0) {
      const percentage = preview.scrollTop / previewMax;
      textarea.scrollTop = percentage * textareaMax;
    }

    requestAnimationFrame(() => {
      isSyncingRef.current = false;
    });
  }, [mode]);

  const isEmpty = !localContent.trim();
  const wordCount = useMemo(() => {
    return localContent.trim() ? localContent.trim().split(/\s+/).length : 0;
  }, [localContent]);
  const charCount = localContent.length;

  const modeTabs = [
    { mode: "edit", icon: PenIcon, label: "Edit" },
    { mode: "split", icon: Columns2Icon, label: "Split" },
    { mode: "preview", icon: EyeIcon, label: "Preview" },
  ] as const;

  return (
    <div className={cn("flex h-full w-full flex-col rounded-2xl md:rounded-3xl border border-border/40 bg-card/40 backdrop-blur-xl shadow-xs overflow-hidden", className)}>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/20 px-5 py-3.5 bg-card/60">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <SparklesIcon className="size-4 text-emerald-500" />
            <h2 className="text-base font-extrabold tracking-tight text-foreground">
              {formatDateDisplay(date)}
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground bg-muted/40 rounded-full px-3 py-1 border border-border/30">
            <span>{wordCount} từ</span>
            <span>·</span>
            <span>{charCount} ký tự</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground/80">
            <span
              className={cn(
                "size-2 rounded-full transition-colors",
                isSaving
                  ? "bg-amber-500 animate-pulse"
                  : "bg-emerald-500"
              )}
            />
            <span className="text-[11px] font-medium">
              {isSaving ? "Đang lưu..." : "Đã lưu"}
            </span>
          </div>
        </div>

        <div className="relative flex items-center rounded-xl border border-border/40 bg-muted/40 p-1 shadow-inner backdrop-blur-md">
          {modeTabs.map(({ mode: m, icon: Icon, label }) => {
            const isActive = mode === m;
            return (
              <motion.button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                title={label}
                className={cn(
                  "relative z-10 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  isActive
                    ? "text-emerald-600 dark:text-emerald-400 font-bold"
                    : "text-muted-foreground hover:text-foreground",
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
                <span className="hidden sm:inline">{label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-hidden p-3 bg-card/20">
        <AnimatePresence mode="wait">
          {mode === "edit" && (
            <motion.div
              key="edit-mode"
              initial={{ opacity: 0, y: 8, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.995 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border/40 bg-background/80 shadow-inner"
            >
              <textarea
                ref={textareaRef}
                value={localContent}
                onChange={(e) => handleChange(e.target.value)}
                placeholder="Bắt đầu viết nhật ký hôm nay... (hỗ trợ Markdown: # H1, ## H2, - danh sách, ```code```, ```mermaid```)"
                className="h-full w-full resize-none bg-transparent p-5 font-sans text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/40 scrollbar-thin"
                spellCheck={false}
              />
            </motion.div>
          )}

          {mode === "split" && (
            <motion.div
              key="split-mode"
              initial={{ opacity: 0, y: 8, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.995 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid h-full w-full grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border/30 overflow-hidden rounded-2xl border border-border/40 bg-background/50 shadow-inner"
            >
              <div className="flex flex-col overflow-hidden bg-background/80">
                <div className="flex shrink-0 items-center justify-between border-b border-border/20 px-4 py-2 bg-muted/20">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                    <PenIcon className="size-3 text-emerald-500" />
                    Chỉnh sửa
                  </span>
                </div>
                <textarea
                  ref={textareaRef}
                  value={localContent}
                  onChange={(e) => handleChange(e.target.value)}
                  onScroll={handleTextareaScroll}
                  placeholder="Bắt đầu viết nhật ký hôm nay..."
                  className="h-full w-full resize-none bg-transparent p-4 font-sans text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/40 scrollbar-thin"
                  spellCheck={false}
                />
              </div>

              <div className="flex flex-col overflow-hidden bg-card/30">
                <div className="flex shrink-0 items-center justify-between border-b border-border/20 px-4 py-2 bg-muted/20">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                    <EyeIcon className="size-3 text-emerald-500" />
                    Xem trước
                  </span>
                </div>
                <div
                  ref={previewRef}
                  onScroll={handlePreviewScroll}
                  className="flex-1 overflow-y-auto p-5 scrollbar-thin"
                >
                  {isEmpty ? (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground/50 italic">
                      Chưa có nội dung xem trước...
                    </div>
                  ) : (
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                      {localContent}
                    </ReactMarkdown>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {mode === "preview" && (
            <motion.div
              key="preview-mode"
              initial={{ opacity: 0, y: 8, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.995 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-border/40 bg-card/40 p-6 md:p-8 backdrop-blur-sm scrollbar-thin shadow-inner"
            >
              {isEmpty ? (
                <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-muted-foreground/50 italic">
                  Chưa có nội dung xem trước...
                </div>
              ) : (
                <div className="mx-auto w-full max-w-4xl">
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                    {localContent}
                  </ReactMarkdown>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});
NotebookEditor.displayName = "NotebookEditor";


