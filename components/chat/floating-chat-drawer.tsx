"use client";

import { useEffect, useState } from "react";
import { Bot, Sparkles, X, Send, Brain, ChevronDown } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { DEFAULT_LAB_SETTINGS, loadLabSettings, type LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

type MessageItem = {
  id: string;
  role: "user" | "assistant";
  text: string;
  reasoning?: string;
};

const markdownComponents = {
  h1: ({ children }: any) => <h1 className="text-sm font-bold text-foreground mt-3 mb-1.5 border-b border-border/20 pb-1">{children}</h1>,
  h2: ({ children }: any) => <h2 className="text-xs font-bold text-emerald-400 mt-2.5 mb-1">{children}</h2>,
  h3: ({ children }: any) => <h3 className="text-xs font-semibold text-emerald-400/90 mt-2 mb-1">{children}</h3>,
  p: ({ children }: any) => <p className="mb-2 last:mb-0 leading-relaxed text-xs">{children}</p>,
  ul: ({ children }: any) => <ul className="list-disc pl-4 space-y-1 my-1.5 text-xs">{children}</ul>,
  ol: ({ children }: any) => <ol className="list-decimal pl-4 space-y-1 my-1.5 text-xs">{children}</ol>,
  li: ({ children }: any) => <li className="leading-normal">{children}</li>,
  strong: ({ children }: any) => <strong className="font-semibold text-foreground">{children}</strong>,
  code: ({ children, inline }: any) =>
    inline ? (
      <code className="bg-zinc-800/80 text-emerald-300 px-1 py-0.5 rounded text-[10px] font-mono">{children}</code>
    ) : (
      <code className="block bg-zinc-900/90 text-emerald-300 p-2 rounded-lg text-[10px] font-mono overflow-x-auto my-2">{children}</code>
    ),
  hr: () => <hr className="border-border/20 my-2.5" />,
  table: ({ children }: any) => <div className="overflow-x-auto my-2"><table className="w-full border-collapse border border-border/20 text-[11px]">{children}</table></div>,
  th: ({ children }: any) => <th className="border border-border/20 bg-muted/30 px-2 py-1 font-semibold text-left">{children}</th>,
  td: ({ children }: any) => <td className="border border-border/20 px-2 py-1">{children}</td>,
};

function cleanMarkdownAndExtractReasoning(rawText: string, streamReasoning: string) {
  let reasoning = streamReasoning;
  let text = rawText;

  // Extract explicit <think>...</think>
  if (text.includes("<think>")) {
    const thinkStart = text.indexOf("<think>");
    const thinkEnd = text.indexOf("</think>");
    if (thinkEnd !== -1) {
      const thinkContent = text.slice(thinkStart + 7, thinkEnd).trim();
      reasoning = reasoning ? `${reasoning}\n${thinkContent}` : thinkContent;
      text = text.slice(thinkEnd + 8).trim();
    } else {
      const thinkContent = text.slice(thinkStart + 7).trim();
      reasoning = reasoning ? `${reasoning}\n${thinkContent}` : thinkContent;
      text = "";
    }
  }

  // Extract implicit reasoning preceding Markdown headers (###, ##, #)
  if (text && !reasoning) {
    const match = text.match(/(?:^|[^\n])(#+\s)/);
    if (match && match.index !== undefined && match.index > 0) {
      const splitIdx = match.index + (match[0].startsWith("\n") ? 1 : match[0].search(/#+/));
      const potentialReasoning = text.slice(0, splitIdx).trim();
      const potentialResponse = text.slice(splitIdx).trim();

      if (potentialReasoning.length > 10) {
        reasoning = potentialReasoning;
        text = potentialResponse;
      }
    }
  }

  // Ensure Markdown headers start on a new line with preceding space
  text = text.replace(/([^\n])(#+\s)/g, (_m, p1, p2) => `${p1}\n\n${p2}`);

  return {
    reasoning: reasoning.trim(),
    text: text.trim(),
  };
}

export function FloatingChatDrawer() {
  const { locale } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Array<MessageItem>>([
    {
      id: "welcome",
      role: "assistant",
      text:
        locale === "vi"
          ? "Xin chào! Tôi là Trợ lý FX Research Desk. Bạn cần hỗ trợ phân tích hay thông tin cặp tiền nào?"
          : "Hello! I am your FX Research Desk assistant. How can I help you analyze currency pairs or market data today?",
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [showThinking, setShowThinking] = useState<Record<string, boolean>>({});
  const [labSettings, setLabSettings] = useState<LabSettings>(DEFAULT_LAB_SETTINGS);

  useEffect(() => {
    setLabSettings(loadLabSettings());
  }, [isOpen]);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === "welcome"
          ? {
              ...m,
              text:
                locale === "vi"
                  ? "Xin chào! Tôi là Trợ lý FX Research Desk. Bạn cần hỗ trợ phân tích hay thông tin cặp tiền nào?"
                  : "Hello! I am your FX Research Desk assistant. How can I help you analyze currency pairs or market data today?",
            }
          : m,
      ),
    );
  }, [locale]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    const userMsg: MessageItem = { id: String(Date.now()), role: "user", text: userText };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    const settings = loadLabSettings();
    const apiKey = settings.apiKeys[settings.provider] ?? "";

    // Build message history for AI context
    const apiMessages = messages
      .filter((m) => m.id !== "welcome")
      .map((m) => ({
        id: m.id,
        role: m.role,
        content: m.text,
        parts: [{ type: "text" as const, text: m.text }],
      }));
    apiMessages.push({
      id: userMsg.id,
      role: userMsg.role,
      content: userText,
      parts: [{ type: "text" as const, text: userText }],
    });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          provider: settings.provider,
          modelId: settings.modelId,
          thinking: settings.thinking,
          apiKey,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        const errMsg =
          errJson.error ||
          (locale === "vi"
            ? "Không thể kết nối đến máy chủ AI. Vui lòng kiểm tra API key trong Settings."
            : "Could not connect to AI server. Please check API key in Settings.");
        setMessages((prev) => [
          ...prev,
          { id: String(Date.now() + 1), role: "assistant", text: errMsg },
        ]);
        setIsLoading(false);
        return;
      }

      // Stream AI response text
      const reader = res.body?.getReader();
      if (!reader) {
        setIsLoading(false);
        return;
      }

      const decoder = new TextDecoder();
      const assistantId = String(Date.now() + 1);

      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: "assistant", text: "" },
      ]);

      let accumulatedRawText = "";
      let accumulatedReasoning = "";
      let buffer = "";

      const parseStreamLine = (
        line: string,
      ): { type: "text" | "reasoning" | null; content: string } => {
        const trimmed = line.trim();
        if (!trimmed) return { type: null, content: "" };

        if (trimmed.startsWith("data:")) {
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]") return { type: null, content: "" };
          try {
            const parsed = JSON.parse(payload);
            if (typeof parsed === "string") return { type: "text", content: parsed };
            if (parsed && typeof parsed === "object") {
              const isReasoning =
                parsed.type === "reasoning-delta" || parsed.type === "reasoning";
              const text = parsed.textDelta || parsed.text || parsed.delta || "";
              if (text) return { type: isReasoning ? "reasoning" : "text", content: text };
            }
          } catch {
            if (payload && !payload.startsWith("{")) return { type: "text", content: payload };
          }
          return { type: null, content: "" };
        }

        const colonIdx = trimmed.indexOf(":");
        if (colonIdx !== -1) {
          const prefix = trimmed.slice(0, colonIdx);
          const payload = trimmed.slice(colonIdx + 1);

          if (prefix === "0" || prefix === "t" || prefix === "g" || prefix === "r") {
            const isReasoning = prefix === "g" || prefix === "r";
            try {
              const parsed = JSON.parse(payload);
              if (typeof parsed === "string")
                return { type: isReasoning ? "reasoning" : "text", content: parsed };
              if (parsed && typeof parsed === "object") {
                const text = parsed.textDelta || parsed.text || parsed.delta || "";
                if (text) return { type: isReasoning ? "reasoning" : "text", content: text };
              }
            } catch {
              if (payload && !payload.startsWith("{")) {
                return { type: isReasoning ? "reasoning" : "text", content: payload };
              }
            }
          }
        } else {
          try {
            const parsed = JSON.parse(trimmed);
            if (typeof parsed === "string") return { type: "text", content: parsed };
          } catch {
            return { type: "text", content: trimmed };
          }
        }
        return { type: null, content: "" };
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const { type, content } = parseStreamLine(line);
          if (content) {
            if (type === "reasoning") {
              accumulatedReasoning += content;
            } else {
              accumulatedRawText += content;
            }

            const processed = cleanMarkdownAndExtractReasoning(
              accumulatedRawText,
              accumulatedReasoning,
            );

            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId
                  ? {
                      ...msg,
                      text: processed.text,
                      reasoning: processed.reasoning,
                    }
                  : msg,
              ),
            );
          }
        }
      }

      // Final residual buffer check
      if (buffer.trim()) {
        const { type, content } = parseStreamLine(buffer);
        if (content) {
          if (type === "reasoning") {
            accumulatedReasoning += content;
          } else {
            accumulatedRawText += content;
          }
        }
      }

      const finalProcessed = cleanMarkdownAndExtractReasoning(
        accumulatedRawText,
        accumulatedReasoning,
      );

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId
            ? {
                ...msg,
                text:
                  finalProcessed.text ||
                  (locale === "vi" ? "Đã xong." : "Done."),
                reasoning: finalProcessed.reasoning,
              }
            : msg,
        ),
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : locale === "vi"
            ? "Đã xảy ra lỗi kết nối."
            : "Connection error occurred.";
      setMessages((prev) => [
        ...prev,
        { id: String(Date.now() + 1), role: "assistant", text: message },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <div className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-50 md:right-6 md:bottom-6">
        <Button
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "h-12 w-12 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-900/20 transition-all duration-300 flex items-center justify-center transform-gpu",
            isOpen && "rotate-90 bg-zinc-800 hover:bg-zinc-700",
          )}
          title={locale === "vi" ? "Mở AI Desk Assistant" : "Open AI Desk Assistant"}
        >
          {isOpen ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5 animate-pulse" />}
        </Button>
      </div>

      {/* Slide-over Drawer */}
      <div
        className={cn(
          "fixed right-2 left-2 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-50 flex h-[460px] max-h-[calc(100dvh-5.5rem)] w-auto flex-col rounded-2xl border border-border/30 glass-surface p-3.5 shadow-xl transform-gpu transition-all duration-200 ease-out origin-bottom-right md:left-auto md:right-5 md:bottom-20 md:w-96 md:max-h-[calc(100dvh-7rem)]",
          isOpen
            ? "translate-y-0 scale-100 opacity-100 pointer-events-auto"
            : "translate-y-3 scale-95 opacity-0 pointer-events-none",
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/15 pb-2.5 mb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Bot className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-foreground">AI Desk Assistant</h3>
              <p className="text-[9.5px] text-muted-foreground/70 font-mono">
                {labSettings.provider.toUpperCase()} · {labSettings.modelId}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-foreground rounded-md"
            onClick={() => setIsOpen(false)}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Messages Container */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs scrollbar-thin">
          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "p-2.5 rounded-xl max-w-[90%] leading-relaxed text-xs",
                m.role === "user"
                  ? "ml-auto bg-primary text-primary-foreground rounded-br-xs shadow-2xs font-medium"
                  : "glass-inset text-foreground rounded-bl-xs border border-border/20",
              )}
            >
              {m.role === "assistant" && m.reasoning && (
                <div className="mb-1.5 rounded-lg bg-zinc-900/50 border border-emerald-500/20 p-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setShowThinking((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                    }
                    className="flex items-center justify-between w-full text-muted-foreground hover:text-emerald-400 font-medium text-[10.5px] transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <Brain className="h-3 w-3 text-emerald-400 animate-pulse" />
                      <span>
                        {locale === "vi" ? "Suy nghĩ / Reasoning" : "Thinking process"}
                      </span>
                    </div>
                    <ChevronDown
                      className={cn(
                        "h-3 w-3 transition-transform duration-150",
                        showThinking[m.id] && "rotate-180",
                      )}
                    />
                  </button>
                  {showThinking[m.id] && (
                    <div className="mt-1.5 text-[10.5px] text-muted-foreground/80 font-mono whitespace-pre-wrap border-t border-border/10 pt-1.5 leading-relaxed max-h-40 overflow-y-auto">
                      {m.reasoning}
                    </div>
                  )}
                </div>
              )}

              {m.role === "user" ? (
                <div className="whitespace-pre-wrap">{m.text}</div>
              ) : (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents as any}
                >
                  {m.text}
                </ReactMarkdown>
              )}
            </div>
          ))}
          {isLoading && (
            <div className="glass-inset text-emerald-400 p-2 rounded-xl rounded-bl-xs max-w-[88%] text-xs flex items-center gap-1.5 border border-emerald-500/20">
              <Sparkles className="h-3 w-3 animate-spin" />
              <span className="text-[11px]">{locale === "vi" ? "Đang suy nghĩ..." : "Thinking..."}</span>
            </div>
          )}
        </div>

        {/* Input Footer */}
        <div className="pt-2.5 mt-1.5 border-t glass-hairline flex items-center gap-1.5">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={
              locale === "vi"
                ? "Hỏi AI về XAUUSD, BTCUSD, tin tức..."
                : "Ask AI about XAUUSD, BTCUSD, news..."
            }
            className="h-8 text-xs glass-inset text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-primary/40 rounded-lg"
          />
          <Button
            size="icon"
            className="h-8 w-8 bg-primary hover:bg-primary/90 text-primary-foreground shrink-0 rounded-lg shadow-2xs"
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
          >
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </>
  );
}
