import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

type ChatMessage = { role: "user" | "assistant" | "system"; content: string };
type Body = {
  provider: "anthropic" | "ollama";
  model?: string;
  messages: ChatMessage[];
  system?: string;
};

export const Route = createFileRoute("/api/public/chat-stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization");
        const token = authHeader?.replace(/^Bearer\s+/i, "");
        if (!token) return new Response("Unauthorized", { status: 401 });

        const supabaseUrl = process.env.SUPABASE_URL!;
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
        const admin = createClient(supabaseUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });

        const { data: userData, error: uErr } = await admin.auth.getUser(token);
        if (uErr || !userData.user) return new Response("Unauthorized", { status: 401 });
        const userId = userData.user.id;

        let body: Body;
        try {
          body = (await request.json()) as Body;
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }

        if (!body.messages?.length) return new Response("Missing messages", { status: 400 });

        const { data: settings } = await admin
          .from("user_settings")
          .select("anthropic_api_key_encrypted, local_ai_base_url, local_ai_model, default_model")
          .eq("user_id", userId)
          .maybeSingle();

        const provider = body.provider;

        try {
          if (provider === "anthropic") {
            const key = settings?.anthropic_api_key_encrypted;
            if (!key) return sseError("Configure sua chave Anthropic em Configurações.");
            const model = body.model || settings?.default_model || "claude-sonnet-4-20250514";

            const resp = await fetch("https://api.anthropic.com/v1/messages", {
              method: "POST",
              headers: {
                "content-type": "application/json",
                "x-api-key": key,
                "anthropic-version": "2023-06-01",
              },
              body: JSON.stringify({
                model,
                max_tokens: 4096,
                stream: true,
                system: body.system || undefined,
                messages: body.messages
                  .filter((m) => m.role !== "system")
                  .map((m) => ({ role: m.role, content: m.content })),
              }),
            });

            if (!resp.ok || !resp.body) {
              const t = await resp.text();
              return sseError(`Anthropic ${resp.status}: ${t.slice(0, 300)}`);
            }

            return new Response(translateAnthropicStream(resp.body), sseHeaders());
          } else {
            const baseUrl = (settings?.local_ai_base_url || "https://ia.guilhermezaialaw.com").replace(/\/$/, "");
            const model = body.model || settings?.local_ai_model;
            if (!model) return sseError("Defina o modelo Ollama em Configurações.");

            const resp = await fetch(`${baseUrl}/api/chat`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                model,
                stream: true,
                messages: body.messages,
              }),
            });

            if (!resp.ok || !resp.body) {
              const t = await resp.text();
              return sseError(`Ollama ${resp.status}: ${t.slice(0, 300)}`);
            }

            return new Response(translateOllamaStream(resp.body), sseHeaders());
          }
        } catch (e) {
          return sseError(e instanceof Error ? e.message : "Erro desconhecido");
        }
      },
    },
  },
});

function sseHeaders() {
  return {
    status: 200,
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  };
}

function sseError(message: string) {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(enc.encode(`data: ${JSON.stringify({ error: message })}\n\n`));
      controller.enqueue(enc.encode(`data: [DONE]\n\n`));
      controller.close();
    },
  });
  return new Response(stream, sseHeaders());
}

function translateAnthropicStream(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  let buffer = "";
  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += dec.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";
          for (const block of events) {
            for (const line of block.split("\n")) {
              if (!line.startsWith("data: ")) continue;
              const payload = line.slice(6).trim();
              if (!payload) continue;
              try {
                const evt = JSON.parse(payload);
                if (evt.type === "content_block_delta" && evt.delta?.type === "text_delta") {
                  controller.enqueue(
                    enc.encode(`data: ${JSON.stringify({ delta: evt.delta.text })}\n\n`)
                  );
                } else if (evt.type === "message_stop") {
                  controller.enqueue(enc.encode(`data: [DONE]\n\n`));
                } else if (evt.type === "error") {
                  controller.enqueue(
                    enc.encode(`data: ${JSON.stringify({ error: evt.error?.message ?? "stream error" })}\n\n`)
                  );
                }
              } catch {}
            }
          }
        }
        controller.enqueue(enc.encode(`data: [DONE]\n\n`));
      } catch (e) {
        controller.enqueue(
          enc.encode(`data: ${JSON.stringify({ error: (e as Error).message })}\n\n`)
        );
      } finally {
        controller.close();
      }
    },
  });
}

function translateOllamaStream(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  let buffer = "";
  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += dec.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const evt = JSON.parse(trimmed);
              const delta = evt.message?.content;
              if (typeof delta === "string" && delta.length > 0) {
                controller.enqueue(
                  enc.encode(`data: ${JSON.stringify({ delta })}\n\n`)
                );
              }
              if (evt.done) {
                controller.enqueue(enc.encode(`data: [DONE]\n\n`));
              }
            } catch {}
          }
        }
        controller.enqueue(enc.encode(`data: [DONE]\n\n`));
      } catch (e) {
        controller.enqueue(
          enc.encode(`data: ${JSON.stringify({ error: (e as Error).message })}\n\n`)
        );
      } finally {
        controller.close();
      }
    },
  });
}