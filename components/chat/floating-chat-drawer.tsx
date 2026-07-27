"use client";

import { useEffect, useState } from "react";
import { Bot, Sparkles, X, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { DEFAULT_LAB_SETTINGS, loadLabSettings, type LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

export function FloatingChatDrawer() {
  const { locale } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<
    Array<{ id: string; role: "user" | "assistant"; text: string }>
  >([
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
    const userMsg = { id: String(Date.now()), role: "user" as const, text: userText };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    const settings = loadLabSettings();
    const apiKey = settings.apiKeys[settings.provider] ?? "";

    // Build message history for AI context
    const apiMessages = messages
      .filter((m) => m.id !== "welcome")
      .map((m) => ({ role: m.role, content: m.text }));
    apiMessages.push({ role: "user", content: userText });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          provider: settings.provider,
          modelId: settings.modelId,
          customEndpoint: settings.customEndpoint,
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

      let accumulatedText = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          // AI SDK UIMessageStream protocol line parsing
          const colonIdx = trimmed.indexOf(":");
          if (colonIdx !== -1) {
            const prefix = trimmed.slice(0, colonIdx);
            const payload = trimmed.slice(colonIdx + 1);

            if (prefix === "0" || prefix === "t") {
              try {
                const parsed = JSON.parse(payload);
                if (typeof parsed === "string") {
                  accumulatedText += parsed;
                } else if (parsed && typeof parsed === "object") {
                  if (
                    parsed.type === "text-delta" &&
                    typeof parsed.textDelta === "string"
                  ) {
                    accumulatedText += parsed.textDelta;
                  } else if (typeof parsed.text === "string") {
                    accumulatedText += parsed.text;
                  }
                }
              } catch {
                if (payload && !payload.startsWith("{")) {
                  accumulatedText += payload;
                }
              }
            }
          } else {
            accumulatedText += trimmed;
          }

          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantId ? { ...msg, text: accumulatedText } : msg,
            ),
          );
        }
      }

      // Final residual buffer check
      if (buffer.trim()) {
        try {
          const colonIdx = buffer.indexOf(":");
          const payload = colonIdx !== -1 ? buffer.slice(colonIdx + 1) : buffer;
          const parsed = JSON.parse(payload);
          if (typeof parsed === "string") accumulatedText += parsed;
        } catch {
          /* ignore */
        }
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId
              ? { ...msg, text: accumulatedText || (locale === "vi" ? "Đã xong." : "Done.") }
              : msg,
          ),
        );
      }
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
            "h-12 w-12 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/40 transition-all duration-300 flex items-center justify-center transform-gpu",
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
          "fixed right-2 left-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] z-50 flex h-[480px] max-h-[calc(100dvh-6rem)] w-auto flex-col rounded-2xl border border-border/20 glass-surface p-4 shadow-xl transform-gpu transition-all duration-300 ease-out origin-bottom-right md:left-auto md:right-6 md:bottom-22 md:w-96 md:max-h-[calc(100dvh-8rem)]",
          isOpen
            ? "translate-y-0 scale-100 opacity-100 pointer-events-auto"
            : "translate-y-4 scale-95 opacity-0 pointer-events-none",
        )}
      >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/15 pb-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">AI Desk Assistant</h3>
                <p className="text-[10px] text-muted-foreground font-mono">
                  {labSettings.provider.toUpperCase()} · {labSettings.modelId}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-foreground"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Messages Container */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "p-2.5 rounded-2xl max-w-[88%] whitespace-pre-wrap leading-relaxed",
                  m.role === "user"
                    ? "ml-auto bg-emerald-600/90 text-white rounded-br-xs shadow-xs"
                    : "glass-inset text-foreground rounded-bl-xs",
                )}
              >
                {m.text}
              </div>
            ))}
            {isLoading && (
              <div className="glass-inset text-emerald-400 p-2.5 rounded-2xl rounded-bl-xs max-w-[88%] text-xs flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 animate-spin" />
                <span>{locale === "vi" ? "Đang suy nghĩ..." : "Thinking..."}</span>
              </div>
            )}
          </div>

          {/* Input Footer */}
          <div className="pt-3 mt-2 border-t glass-hairline flex items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder={
                locale === "vi"
                  ? "Hỏi AI về XAUUSD, BTCUSD, tin tức..."
                  : "Ask AI about XAUUSD, BTCUSD, news..."
              }
              className="h-9 text-xs glass-inset text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-emerald-500/50 rounded-xl"
            />
            <Button
              size="icon"
              className="h-9 w-9 bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 rounded-xl"
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
            >
              <Send className="h-4 w-4" />
            </Button>
        </div>
      </div>
    </>
  );
}
