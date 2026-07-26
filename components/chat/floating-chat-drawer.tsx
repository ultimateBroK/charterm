"use client";

import { useEffect, useState } from "react";
import { Bot, Sparkles, X, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadLabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

export function FloatingChatDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<
    Array<{ id: string; role: "user" | "assistant"; text: string }>
  >([
    {
      id: "welcome",
      role: "assistant",
      text: "Xin chào! Tôi là Trợ lý FX Research Desk. Bạn cần hỗ trợ phân tích hay thông tin cặp tiền nào?",
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);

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
          thinking: settings.thinking,
          apiKey,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        const errMsg =
          errJson.error ||
          "Không thể kết nối đến máy chủ AI. Vui lòng kiểm tra API key trong Settings.";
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
            msg.id === assistantId ? { ...msg, text: accumulatedText || "Đã xong." } : msg,
          ),
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Đã xảy ra lỗi kết nối.";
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
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "h-12 w-12 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/40 transition-all duration-300 flex items-center justify-center",
            isOpen && "rotate-90 bg-zinc-800 hover:bg-zinc-700",
          )}
          title="Mở AI Desk Assistant"
        >
          {isOpen ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5 animate-pulse" />}
        </Button>
      </div>

      {/* Slide-over Drawer */}
      {isOpen && (
        <div className="fixed bottom-22 right-6 z-50 w-96 max-w-[calc(100vw-3rem)] rounded-2xl border border-emerald-500/20 bg-zinc-950/95 p-4 shadow-2xl backdrop-blur-xl transition-all duration-300 flex flex-col h-[480px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">AI Desk Assistant</h3>
                <p className="text-[10px] text-zinc-400 font-mono">
                  {loadLabSettings().provider.toUpperCase()} · {loadLabSettings().modelId}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-zinc-400 hover:text-zinc-100"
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
                  "p-2.5 rounded-xl max-w-[88%] whitespace-pre-wrap leading-relaxed",
                  m.role === "user"
                    ? "ml-auto bg-emerald-600/90 text-white rounded-br-none"
                    : "bg-zinc-900/90 text-zinc-200 border border-zinc-800/80 rounded-bl-none",
                )}
              >
                {m.text}
              </div>
            ))}
            {isLoading && (
              <div className="bg-zinc-900/90 text-emerald-400 border border-zinc-800/80 p-2.5 rounded-xl rounded-bl-none max-w-[88%] text-xs flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 animate-spin" />
                <span>Đang suy nghĩ...</span>
              </div>
            )}
          </div>

          {/* Input Footer */}
          <div className="pt-3 mt-2 border-t border-zinc-800/80 flex items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Hỏi AI về XAUUSD, BTCUSD, tin tức..."
              className="h-9 text-xs bg-zinc-900/80 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-emerald-500/50"
            />
            <Button
              size="icon"
              className="h-9 w-9 bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
