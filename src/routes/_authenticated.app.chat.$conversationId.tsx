import { createFileRoute, useParams } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  getConversation,
  saveMessage,
  updateConversationMeta,
} from "@/lib/chat.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Send, Loader2, Square } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/chat/$conversationId")({
  component: ChatPage,
});

const CLAUDE_MODELS = [
  "claude-sonnet-4-5-20250929",
  "claude-sonnet-4-20250514",
  "claude-opus-4-1-20250805",
  "claude-3-5-haiku-20241022",
];

type Msg = { id: string; role: "user" | "assistant"; content: string; created_at?: string };

function ChatPage() {
  const { conversationId } = useParams({ from: "/_authenticated/app/chat/$conversationId" });
  const queryClient = useQueryClient();
  const get = useServerFn(getConversation);
  const save = useServerFn(saveMessage);
  const updateMeta = useServerFn(updateConversationMeta);

  const { data, isLoading } = useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: () => get({ data: { id: conversationId } }),
  });

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [provider, setProvider] = useState<"anthropic" | "ollama">("anthropic");
  const [model, setModel] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (data) {
      setMessages(data.messages as Msg[]);
      setProvider((data.conversation.provider as "anthropic" | "ollama") ?? "anthropic");
      setModel(data.conversation.model ?? "");
    }
  }, [data]);

  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streamingText]);

  const send = async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput("");

    const userMsg: Msg = { id: crypto.randomUUID(), role: "user", content: text };
    setMessages((m) => [...m, userMsg]);
    setStreaming(true);
    setStreamingText("");

    try {
      await save({ data: { conversationId, role: "user", content: text } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    }

    // Update conversation provider/model
    try {
      await updateMeta({
        data: {
          id: conversationId,
          provider,
          model: model || undefined,
          title: data?.conversation.title ? undefined : text.slice(0, 80),
        },
      });
    } catch {}

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;

      const res = await fetch("/api/public/chat-stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token ?? ""}`,
        },
        body: JSON.stringify({
          provider,
          model: model || undefined,
          messages: [...messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
        }),
        signal: ctrl.signal,
      });

      if (!res.ok || !res.body) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let full = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (payload === "[DONE]") continue;
          try {
            const evt = JSON.parse(payload);
            if (evt.delta) {
              full += evt.delta;
              setStreamingText(full);
            } else if (evt.error) {
              throw new Error(evt.error);
            }
          } catch {
            // ignore parse errors
          }
        }
      }

      if (full) {
        const saved = await save({
          data: { conversationId, role: "assistant", content: full },
        });
        setMessages((m) => [...m, { id: saved.id, role: "assistant", content: full }]);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        toast.error(e instanceof Error ? e.message : "Erro no streaming");
      }
    } finally {
      setStreaming(false);
      setStreamingText("");
      abortRef.current = null;
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground gap-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="border-b px-4 py-2 flex items-center gap-2 shrink-0">
        <div className="font-medium text-sm truncate flex-1">
          {data?.conversation.title || "Nova conversa"}
        </div>
        <Select value={provider} onValueChange={(v: "anthropic" | "ollama") => setProvider(v)}>
          <SelectTrigger className="w-40 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="anthropic">Anthropic</SelectItem>
            <SelectItem value="ollama">IA Local</SelectItem>
          </SelectContent>
        </Select>
        {provider === "anthropic" ? (
          <Select value={model || ""} onValueChange={setModel}>
            <SelectTrigger className="w-56 h-8 text-xs"><SelectValue placeholder="Modelo padrão" /></SelectTrigger>
            <SelectContent>
              {CLAUDE_MODELS.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <input
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="modelo Ollama"
            className="h-8 text-xs rounded-md border bg-background px-2 w-40"
          />
        )}
      </div>

      <div ref={scrollerRef} className="flex-1 overflow-auto">
        <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-6">
          {messages.length === 0 && !streaming && (
            <div className="text-center text-muted-foreground py-12">
              Diga algo para começar.
            </div>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} role={m.role} content={m.content} />
          ))}
          {streaming && (
            <MessageBubble role="assistant" content={streamingText} streaming />
          )}
        </div>
      </div>

      <div className="border-t p-3 shrink-0">
        <div className="max-w-3xl mx-auto flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pergunte algo… (Shift+Enter para nova linha)"
            rows={1}
            className="resize-none min-h-[44px] max-h-48"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          {streaming ? (
            <Button size="icon" variant="outline" onClick={stop}>
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button size="icon" onClick={send} disabled={!input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function MessageBubble({
  role,
  content,
  streaming,
}: {
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}) {
  const isUser = role === "user";
  return (
    <div className={isUser ? "flex justify-end" : ""}>
      <div
        className={
          isUser
            ? "max-w-[80%] rounded-2xl bg-primary text-primary-foreground px-4 py-2.5 whitespace-pre-wrap"
            : "max-w-full w-full prose-chat"
        }
      >
        {isUser ? (
          content
        ) : (
          <>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {content || (streaming ? "…" : "")}
            </ReactMarkdown>
            {streaming && (
              <span className="inline-block h-3 w-2 ml-0.5 bg-primary/70 animate-pulse rounded-sm align-middle" />
            )}
          </>
        )}
      </div>
    </div>
  );
}