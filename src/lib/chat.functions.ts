import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("conversations")
      .select("id, title, provider, model, updated_at")
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      title: z.string().max(200).optional(),
      provider: z.enum(["anthropic", "ollama"]).optional(),
      model: z.string().max(100).optional(),
    }).parse(input ?? {})
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { data: settings } = await supabase
      .from("user_settings")
      .select("default_provider, default_model")
      .maybeSingle();
    const { data: row, error } = await supabase
      .from("conversations")
      .insert({
        user_id: userId,
        title: data.title ?? null,
        provider: data.provider ?? settings?.default_provider ?? "anthropic",
        model: data.model ?? settings?.default_model ?? null,
      })
      .select("id, title, provider, model")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const getConversation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: conv, error } = await supabase
      .from("conversations")
      .select("id, title, provider, model, project_id")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!conv) throw new Error("Conversa não encontrada");
    const { data: messages, error: mErr } = await supabase
      .from("messages")
      .select("id, role, content, attachments, created_at")
      .eq("conversation_id", data.id)
      .order("created_at", { ascending: true });
    if (mErr) throw new Error(mErr.message);
    return { conversation: conv, messages: messages ?? [] };
  });

export const saveMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      conversationId: z.string().uuid(),
      role: z.enum(["user", "assistant"]),
      content: z.string().max(500_000),
    }).parse(input)
  )
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: data.conversationId,
        role: data.role,
        content: data.content,
      })
      .select("id, role, content, created_at")
      .single();
    if (error) throw new Error(error.message);
    await supabase
      .from("conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", data.conversationId);
    return row;
  });

export const updateConversationMeta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      title: z.string().max(200).optional(),
      provider: z.enum(["anthropic", "ollama"]).optional(),
      model: z.string().max(100).optional(),
    }).parse(input)
  )
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const patch: { title?: string | null; provider?: string; model?: string | null } = {};
    if (data.title !== undefined) patch.title = data.title;
    if (data.provider !== undefined) patch.provider = data.provider;
    if (data.model !== undefined) patch.model = data.model;
    const { error } = await supabase.from("conversations").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { supabase } = context;
    const { error } = await supabase.from("conversations").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });