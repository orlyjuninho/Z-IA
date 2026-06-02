import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function maskKey(key: string | null | undefined): string | null {
  if (!key) return null;
  if (key.length < 10) return "•••";
  return `${key.slice(0, 7)}…${key.slice(-4)}`;
}

export const getSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("user_settings")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return {
      has_anthropic_key: !!data?.anthropic_api_key_encrypted,
      anthropic_key_mask: maskKey(data?.anthropic_api_key_encrypted ?? null),
      local_ai_base_url: data?.local_ai_base_url ?? "https://ia.guilhermezaialaw.com",
      local_ai_model: data?.local_ai_model ?? "",
      default_provider: data?.default_provider ?? "anthropic",
      default_model: data?.default_model ?? "claude-sonnet-4-20250514",
    };
  });

export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      anthropic_api_key: z.string().max(500).optional(),
      local_ai_base_url: z.string().url().max(500).optional(),
      local_ai_model: z.string().max(200).optional(),
      default_provider: z.enum(["anthropic", "ollama"]).optional(),
      default_model: z.string().max(200).optional(),
    }).parse(input)
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const patch: {
      user_id: string;
      anthropic_api_key_encrypted?: string;
      local_ai_base_url?: string;
      local_ai_model?: string;
      default_provider?: string;
      default_model?: string;
      updated_at?: string;
    } = { user_id: userId };
    if (data.anthropic_api_key) patch.anthropic_api_key_encrypted = data.anthropic_api_key;
    if (data.local_ai_base_url !== undefined) patch.local_ai_base_url = data.local_ai_base_url;
    if (data.local_ai_model !== undefined) patch.local_ai_model = data.local_ai_model;
    if (data.default_provider !== undefined) patch.default_provider = data.default_provider;
    if (data.default_model !== undefined) patch.default_model = data.default_model;
    patch.updated_at = new Date().toISOString();
    const { error } = await supabase
      .from("user_settings")
      .upsert(patch, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listOllamaModels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ base_url: z.string().url() }).parse(input))
  .handler(async ({ data }) => {
    try {
      const url = data.base_url.replace(/\/$/, "") + "/api/tags";
      const res = await fetch(url, { method: "GET" });
      if (!res.ok) return { models: [] as string[], error: `HTTP ${res.status}` };
      const json = (await res.json()) as { models?: { name: string }[] };
      return { models: (json.models ?? []).map((m) => m.name), error: null };
    } catch (e) {
      return { models: [], error: e instanceof Error ? e.message : "Erro desconhecido" };
    }
  });

export const testAnthropicKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("user_settings")
      .select("anthropic_api_key_encrypted")
      .eq("user_id", userId)
      .maybeSingle();
    const key = data?.anthropic_api_key_encrypted;
    if (!key) return { ok: false, error: "Nenhuma chave salva" };
    try {
      const res = await fetch("https://api.anthropic.com/v1/models", {
        headers: {
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        },
      });
      if (!res.ok) {
        const txt = await res.text();
        return { ok: false, error: `HTTP ${res.status}: ${txt.slice(0, 200)}` };
      }
      return { ok: true, error: null };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Erro" };
    }
  });

export const testOllamaConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ base_url: z.string().url() }).parse(input))
  .handler(async ({ data }) => {
    const base = data.base_url.replace(/\/$/, "");
    const paths = ["/api/tags", "/api/version", "/v1/models", "/health", "/"];
    const results: { path: string; status: number | string; body: string }[] = [];
    for (const p of paths) {
      try {
        const res = await fetch(base + p, { method: "GET" });
        const txt = await res.text();
        results.push({ path: p, status: res.status, body: txt.slice(0, 200) });
      } catch (e) {
        results.push({ path: p, status: "ERR", body: e instanceof Error ? e.message : "erro" });
      }
    }
    const ollamaOk = results.find((r) => r.path === "/api/tags" && r.status === 200);
    return { ok: !!ollamaOk, results };
  });