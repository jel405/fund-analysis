"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, MessageSquare, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type ChatPanelProps = {
  symbol: string;
  context: string;
};

export function ChatPanel({ symbol, context }: ChatPanelProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMessages([]);
    setInput("");
    setStreaming(false);
  }, [symbol]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming) return;

    const userMsg: Message = { role: "user", content: text };
    const history = [...messages];
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setStreaming(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          symbol,
          context,
          history,
        }),
      });

      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        throw new Error(err.error ?? "Chat request failed");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let assistantContent = "";

      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        assistantContent += decoder.decode(value, { stream: true });
        const snapshot = assistantContent;
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: "assistant", content: snapshot };
          return updated;
        });
      }
    } catch (err) {
      const errorText = err instanceof Error ? err.message : "Something went wrong";
      setMessages((prev) => [
        ...prev,
        ...(prev[prev.length - 1]?.role === "assistant" ? [] : []),
        { role: "assistant" as const, content: `Error: ${errorText}` },
      ]);
    } finally {
      setStreaming(false);
    }
  }, [input, streaming, messages, symbol, context]);

  if (!open) {
    return (
      <div className="flex justify-center pt-2">
        <Button
          variant="outline"
          onClick={() => setOpen(true)}
          className="gap-2 rounded-full border-white/10 bg-white/[0.03] px-5 py-2.5 text-sm text-slate-300 hover:border-[#4a8c72]/40 hover:text-slate-100"
        >
          <MessageSquare className="h-4 w-4" />
          Chat about {symbol}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/8 bg-black/30 backdrop-blur">
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#7fb299]" />
          <span className="text-xs uppercase tracking-[0.18em] text-[#7fb299]">
            Chat — {symbol}
          </span>
        </div>
        <button
          onClick={() => setOpen(false)}
          className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div ref={scrollRef} className="max-h-80 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <p className="text-center text-sm text-slate-500">
            Ask anything about the {symbol} analysis.
          </p>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={
              msg.role === "user"
                ? "ml-8 rounded-2xl rounded-tr-sm bg-[#4a8c72]/20 px-4 py-2.5 text-sm text-slate-200"
                : "mr-8 rounded-2xl rounded-tl-sm border border-white/6 bg-white/[0.03] px-4 py-2.5 text-sm text-slate-300"
            }
          >
            <p className="whitespace-pre-wrap">{msg.content}</p>
          </div>
        ))}
        {streaming && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="mr-8 rounded-2xl rounded-tl-sm border border-white/6 bg-white/[0.03] px-4 py-2.5">
            <LoaderCircle className="h-4 w-4 animate-spin text-slate-400" />
          </div>
        )}
      </div>

      <div className="border-t border-white/8 px-4 py-3">
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder={`Ask about ${symbol}...`}
            disabled={streaming}
            className="flex-1"
          />
          <Button
            onClick={() => void send()}
            disabled={streaming || !input.trim()}
            size="default"
            className="shrink-0"
          >
            {streaming ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
